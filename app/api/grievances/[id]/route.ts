import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongoose";
import { requireSession } from "@/lib/auth";
import Grievance, { type GrievanceCategory, type GrievanceStatus } from "@/models/Grievance";
import { archiveDoc, canManage, diffChanges, isPrivileged, recordAudit } from "@/lib/audit";
import { GRIEVANCE_FIELDS, SUBMITTER_FIELDS, grievanceActor, grievanceLabel } from "../_lib/audit";

const VALID_STATUSES: GrievanceStatus[] = ["open", "in_review", "responded", "closed"];
const VALID_CATEGORIES: GrievanceCategory[] = [
  "harassment", "discrimination", "workload", "compensation",
  "facilities", "interpersonal", "policy", "other",
];
const HR_ROLES = ["hr", "director", "superadmin"];

/**
 * PATCH /api/grievances/[id]
 *  - HR / director / superadmin respond and/or update status (as before).
 *  - The submitter may correct the subject, description, category and
 *    incident details while the grievance is still "open"; a director or
 *    superadmin may do so at any time.
 * Every change is written to the organisation audit log.
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const body = (await req.json()) as {
      hrResponse?: string; status?: GrievanceStatus;
      category?: GrievanceCategory; subject?: string; description?: string;
      incidentDate?: string | null; incidentLocation?: string; involvedPersons?: string;
    };
    const { hrResponse, status } = body;

    if (status && !VALID_STATUSES.includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    await connectDB();
    const grievance = await Grievance.findById(id);
    if (!grievance) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const before = grievance.toObject();

    const isOwner = String(grievance.submittedBy) === session.id;
    const isHrStaff = HR_ROLES.includes(session.role);
    const touchesContent = SUBMITTER_FIELDS.some((f) => body[f] !== undefined);
    const touchesHandling = hrResponse !== undefined || status !== undefined;

    if (touchesContent) {
      const mayEdit = isPrivileged(session.role) || (isOwner && grievance.status === "open");
      if (!mayEdit) {
        return NextResponse.json({
          error: isOwner
            ? "This grievance is already being handled and can no longer be edited."
            : "Only the person who submitted this grievance can edit it.",
        }, { status: 403 });
      }
      if (body.category !== undefined) {
        if (!VALID_CATEGORIES.includes(body.category)) {
          return NextResponse.json({ error: "Valid category required" }, { status: 400 });
        }
        grievance.category = body.category;
      }
      if (body.subject !== undefined) {
        const s = body.subject.trim();
        if (!s) return NextResponse.json({ error: "Subject is required" }, { status: 400 });
        grievance.subject = s;
      }
      if (body.description !== undefined) {
        const d = body.description.trim();
        if (!d) return NextResponse.json({ error: "Description is required" }, { status: 400 });
        grievance.description = d;
      }
      if (body.incidentDate !== undefined) {
        grievance.incidentDate = body.incidentDate ? new Date(body.incidentDate) : undefined;
      }
      if (body.incidentLocation !== undefined) grievance.incidentLocation = body.incidentLocation.trim() || undefined;
      if (body.involvedPersons !== undefined) grievance.involvedPersons = body.involvedPersons.trim() || undefined;
    }

    if (touchesHandling) {
      if (!isHrStaff) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      if (hrResponse?.trim()) {
        grievance.hrResponse = hrResponse.trim();
        grievance.respondedBy = new mongoose.Types.ObjectId(session.id);
        grievance.respondedAt = new Date();
        if (!status) grievance.status = "responded";
      }
      if (status) {
        grievance.status = status;
        if (status === "closed") grievance.closedAt = new Date();
      }
    }

    await grievance.save();

    const changes = diffChanges(before, grievance.toObject(), GRIEVANCE_FIELDS);
    if (changes.length) {
      await recordAudit({
        actor: grievanceActor(session, grievance),
        entityType: "grievance",
        entityId: String(grievance._id),
        entityLabel: grievanceLabel(grievance),
        action: "update",
        changes,
      });
    }

    return NextResponse.json({ grievance });
  } catch (err) {
    if (err instanceof Response) return err;
    console.error("grievance update error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/grievances/[id] — archive (restorable). The submitter may
 * archive their own grievance; a director or superadmin may archive any.
 */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    await connectDB();
    const grievance = await Grievance.findById(id);
    if (!grievance) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (!canManage(session, grievance, "submittedBy")) {
      return NextResponse.json({ error: "Only the person who submitted this grievance, or a director, can archive it." }, { status: 403 });
    }

    const actor = grievanceActor(session, grievance);
    const archived = await archiveDoc(Grievance, id, actor);
    if (!archived) return NextResponse.json({ error: "Not found" }, { status: 404 });

    await recordAudit({
      actor,
      entityType: "grievance",
      entityId: String(grievance._id),
      entityLabel: grievanceLabel(grievance),
      action: "delete",
      summary: `Archived ${grievanceLabel(grievance)} (restorable by a director or superadmin)`,
    });

    return NextResponse.json({ ok: true, archived: true });
  } catch (err) {
    if (err instanceof Response) return err;
    console.error("grievance archive error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
