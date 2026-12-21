import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongoose";
import { requireSession } from "@/lib/auth";
import TrainingSession from "@/models/TrainingSession";
import mongoose from "mongoose";
import { syncTrainingUpdate, syncTrainingDelete } from "@/lib/training-calendar-sync";
import { archiveDoc, canManage, diffChanges, recordAudit } from "@/lib/audit";
import { SESSION_FIELDS, sessionLabel } from "../_lib/audit";

const SW_ROLES = ["socialworker", "director", "superadmin", "hr"];

export async function PATCH(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }
    await connectDB();

    const body = await request.json();
    const { action, status, highlights, attended } = body as {
      action?: "enroll" | "unenroll" | "update";
      status?: "scheduled" | "ongoing" | "completed" | "cancelled";
      highlights?: string;
      attended?: { userId: string; attended: boolean };
    };

    const trainingSession = await TrainingSession.findById(id);
    if (!trainingSession) return NextResponse.json({ error: "Not found" }, { status: 404 });

    // Enroll / unenroll — anyone signed in (community + staff)
    if (action === "enroll") {
      const already = trainingSession.enrollments.find(e => String(e.user) === session.id);
      if (!already) {
        if (trainingSession.enrollments.length >= trainingSession.capacity) {
          return NextResponse.json({ error: "Session is full" }, { status: 400 });
        }
        trainingSession.enrollments.push({
          user: new mongoose.Types.ObjectId(session.id),
          enrolledAt: new Date(),
        });
      }
      await trainingSession.save();
      // Roll the new attendee into the synced Google Calendar invite.
      void syncTrainingUpdate(String(trainingSession._id));
      return NextResponse.json({ ok: true, enrolled: true, count: trainingSession.enrollments.length });
    }
    if (action === "unenroll") {
      trainingSession.enrollments = trainingSession.enrollments.filter(e => String(e.user) !== session.id);
      await trainingSession.save();
      void syncTrainingUpdate(String(trainingSession._id));
      return NextResponse.json({ ok: true, enrolled: false, count: trainingSession.enrollments.length });
    }

    // SW-only mutations
    if (!SW_ROLES.includes(session.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const before = trainingSession.toObject();
    let attendanceChanged = false;
    if (status) trainingSession.status = status;
    if (typeof highlights === "string") trainingSession.highlights = highlights.trim();
    if (attended) {
      const enr = trainingSession.enrollments.find(e => String(e.user) === attended.userId);
      if (enr && enr.attended !== attended.attended) {
        enr.attended = attended.attended;
        attendanceChanged = true;
      }
    }
    await trainingSession.save();
    // Status / details changed — patch the calendar event in place. If the
    // session was cancelled, drop the event entirely so attendees see it
    // disappear from their calendars.
    if (trainingSession.status === "cancelled") {
      void syncTrainingDelete(String(trainingSession._id));
    } else {
      void syncTrainingUpdate(String(trainingSession._id));
    }

    const changes = diffChanges(before, trainingSession.toObject(), SESSION_FIELDS);
    if (changes.length || attendanceChanged) {
      await recordAudit({
        actor: session,
        entityType: "trainingSession",
        entityId: String(trainingSession._id),
        entityLabel: sessionLabel(trainingSession),
        action: "update",
        changes,
        summary: changes.length ? undefined : "Marked attendance",
        meta: attendanceChanged ? { attendance: attended } : undefined,
      });
    }
    return NextResponse.json({ session: trainingSession });
  } catch (e) {
    if (e instanceof Response) return e;
    console.error("PATCH /api/training-sessions/[id]", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/training-sessions/[id] — archive (restorable). The conductor
 * who scheduled the session, or a director / superadmin, may archive it.
 */
export async function DELETE(_request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }
    await connectDB();

    const trainingSession = await TrainingSession.findById(id);
    if (!trainingSession) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (!canManage(session, trainingSession, "conductedBy")) {
      return NextResponse.json({ error: "Only the person who scheduled this session, or a director, can archive it." }, { status: 403 });
    }

    // Remove the calendar event while the record is still visible to the
    // sync helper (archived rows are hidden from its lookups).
    await syncTrainingDelete(String(trainingSession._id));

    const archived = await archiveDoc(TrainingSession, id, session);
    if (!archived) return NextResponse.json({ error: "Not found" }, { status: 404 });

    await recordAudit({
      actor: session,
      entityType: "trainingSession",
      entityId: String(trainingSession._id),
      entityLabel: sessionLabel(trainingSession),
      action: "delete",
      summary: `Archived ${sessionLabel(trainingSession)} (restorable by a director or superadmin)`,
      meta: { enrolled: trainingSession.enrollments.length },
    });

    return NextResponse.json({ ok: true, archived: true });
  } catch (e) {
    if (e instanceof Response) return e;
    console.error("DELETE /api/training-sessions/[id]", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
