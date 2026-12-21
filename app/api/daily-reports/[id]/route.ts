import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongoose";
import { requireSession } from "@/lib/auth";
import DailyReport from "@/models/DailyReport";
import "@/models/User";
import "@/models/Case";
import mongoose from "mongoose";
import { diffChanges, recordAudit } from "@/lib/audit";
import { dailyReportLabel } from "../_lib/audit";

const SUPERVISOR_ROLES = ["hr", "director", "superadmin"];

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    await connectDB();
    const report = await DailyReport.findById(id)
      .populate("preparedBy", "name email employeeId socialWorkerProfile")
      .populate("supervisor", "name role")
      .lean();
    if (!report) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const ownerId = String((report.preparedBy as { _id?: unknown })?._id ?? report.preparedBy);
    const allowed = ownerId === session.id || SUPERVISOR_ROLES.includes(session.role);
    if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    return NextResponse.json({ report });
  } catch (e) {
    if (e instanceof Response) return e;
    console.error("GET /api/daily-reports/[id]", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * PATCH /api/daily-reports/[id]
 *  - Owner SW can edit while status=draft (or re-open after submission for now).
 *  - Supervisors (HR / Director / Superadmin) can attach review remarks and
 *    flip status to "reviewed".
 */
export async function PATCH(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    await connectDB();
    const report = await DailyReport.findById(id);
    if (!report) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const body = await request.json();
    const action = body.action as string | undefined;

    // Supervisor review flow
    if (action === "review") {
      if (!SUPERVISOR_ROLES.includes(session.role)) {
        return NextResponse.json({ error: "Only supervisors can mark a report reviewed" }, { status: 403 });
      }
      if (report.status === "draft") {
        return NextResponse.json({ error: "Report has not been submitted yet" }, { status: 400 });
      }
      const fromStatus = report.status;
      report.status = "reviewed";
      report.supervisor = new mongoose.Types.ObjectId(session.id);
      report.reviewedAt = new Date();
      if (typeof body.supervisorRemarks === "string") report.supervisorRemarks = body.supervisorRemarks.trim();
      await report.save();
      await recordAudit({
        actor: session,
        entityType: "dailyReport",
        entityId: report._id,
        entityLabel: dailyReportLabel(report),
        action: "update",
        summary: "Marked the daily report reviewed",
        changes: [{ field: "status", from: fromStatus, to: "reviewed" }],
      });
      return NextResponse.json({ report });
    }

    // Owner edit / submit
    if (String(report.preparedBy) !== session.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Strip server-controlled keys
    delete body._id; delete body.preparedBy; delete body.supervisor;
    delete body.reviewedAt; delete body.supervisorRemarks; delete body.action;
    delete body.createdAt; delete body.updatedAt; delete body.__v;

    if (body.status === "submitted" && !body.submittedAt) body.submittedAt = new Date();

    const before = report.toObject();
    Object.assign(report, body);
    await report.save();
    await recordAudit({
      actor: session,
      entityType: "dailyReport",
      entityId: report._id,
      entityLabel: dailyReportLabel(report),
      action: "update",
      changes: diffChanges(before, body, Object.keys(body)),
    });
    return NextResponse.json({ report });
  } catch (e) {
    if (e instanceof Response) return e;
    console.error("PATCH /api/daily-reports/[id]", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    await connectDB();
    const report = await DailyReport.findById(id);
    if (!report) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (String(report.preparedBy) !== session.id && !SUPERVISOR_ROLES.includes(session.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (report.status !== "draft") {
      return NextResponse.json({ error: "Only draft reports can be deleted" }, { status: 400 });
    }
    // Drafts are removed for good: the (worker, day) slot must free up so the
    // day's report can be written again. The log keeps a "deleted permanently" row.
    const label = dailyReportLabel(report);
    await report.deleteOne();
    await recordAudit({
      actor: session,
      entityType: "dailyReport",
      entityId: id,
      entityLabel: label,
      action: "purge",
      summary: `Deleted the draft ${label}`,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof Response) return e;
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
