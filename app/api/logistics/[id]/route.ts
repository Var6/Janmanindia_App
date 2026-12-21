import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongoose";
import { requireSession } from "@/lib/auth";
import LogisticsTicket, {
  type LogisticsCategory, type LogisticsStatus, type LogisticsUrgency,
} from "@/models/LogisticsTicket";
import { archiveDoc, canManage, diffChanges, isPrivileged, recordAudit } from "@/lib/audit";
import { RAISER_FIELDS, TICKET_FIELDS, ticketLabel } from "../_lib/audit";

const ADMIN_ROLES = ["administrator", "director", "superadmin"];
const VALID_STATUSES: LogisticsStatus[] = ["open", "in_progress", "fulfilled", "rejected", "closed"];
const VALID_CATEGORIES: LogisticsCategory[] = ["equipment", "transport", "supplies", "maintenance", "office", "other"];
const VALID_URGENCY: LogisticsUrgency[] = ["normal", "high", "critical"];

/**
 * PATCH /api/logistics/[id]
 *  - Administrator / director / superadmin update status and respond (as before).
 *  - The person who raised the ticket may correct its title, description,
 *    category, urgency and where/for whom while it is still "open"; a
 *    director or superadmin may do so at any time.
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
      status?: LogisticsStatus; response?: string; rejectedReason?: string;
      category?: LogisticsCategory; urgency?: LogisticsUrgency;
      title?: string; description?: string; beneficiary?: string; district?: string; location?: string;
    };
    const { status, response, rejectedReason } = body;

    if (status && !VALID_STATUSES.includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    await connectDB();
    const ticket = await LogisticsTicket.findById(id);
    if (!ticket) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const before = ticket.toObject();

    const isOwner = String(ticket.raisedBy) === session.id;
    const isAdmin = ADMIN_ROLES.includes(session.role);
    const touchesContent = RAISER_FIELDS.some((f) => body[f] !== undefined);
    const touchesHandling = status !== undefined || response !== undefined || rejectedReason !== undefined;

    if (touchesContent) {
      const mayEdit = isPrivileged(session.role) || (isOwner && ticket.status === "open");
      if (!mayEdit) {
        return NextResponse.json({
          error: isOwner
            ? "This request is already being handled and can no longer be edited."
            : "Only the person who raised this request can edit it.",
        }, { status: 403 });
      }
      if (body.category !== undefined) {
        if (!VALID_CATEGORIES.includes(body.category)) {
          return NextResponse.json({ error: "Valid category required" }, { status: 400 });
        }
        ticket.category = body.category;
      }
      if (body.urgency !== undefined) {
        if (!VALID_URGENCY.includes(body.urgency)) {
          return NextResponse.json({ error: "Invalid urgency" }, { status: 400 });
        }
        ticket.urgency = body.urgency;
      }
      if (body.title !== undefined) {
        const s = body.title.trim();
        if (!s) return NextResponse.json({ error: "Title required" }, { status: 400 });
        ticket.title = s;
      }
      if (body.description !== undefined) {
        const d = body.description.trim();
        if (!d) return NextResponse.json({ error: "Description required" }, { status: 400 });
        ticket.description = d;
      }
      if (body.beneficiary !== undefined) ticket.beneficiary = body.beneficiary.trim() || undefined;
      if (body.district !== undefined) ticket.district = body.district.trim() || undefined;
      if (body.location !== undefined) ticket.location = body.location.trim() || undefined;
    }

    if (touchesHandling) {
      if (!isAdmin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      if (response !== undefined) ticket.response = response.trim();
      if (rejectedReason !== undefined) ticket.rejectedReason = rejectedReason.trim();
      if (status) {
        ticket.status = status;
        if (status === "in_progress" && !ticket.assignedTo) {
          ticket.assignedTo = new mongoose.Types.ObjectId(session.id);
        }
        if (status === "fulfilled") ticket.fulfilledAt = new Date();
        if (status === "closed")    ticket.closedAt = new Date();
      }
    }

    await ticket.save();

    const changes = diffChanges(before, ticket.toObject(), TICKET_FIELDS);
    if (changes.length) {
      await recordAudit({
        actor: session,
        entityType: "ticket",
        entityId: String(ticket._id),
        entityLabel: ticketLabel(ticket),
        action: "update",
        changes,
      });
    }

    return NextResponse.json({ ticket });
  } catch (err) {
    if (err instanceof Response) return err;
    console.error("logistics update error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

/**
 * DELETE /api/logistics/[id] — archive (restorable). The person who raised
 * the ticket may archive it; a director or superadmin may archive any.
 */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    await connectDB();
    const ticket = await LogisticsTicket.findById(id);
    if (!ticket) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (!canManage(session, ticket, "raisedBy")) {
      return NextResponse.json({ error: "Only the person who raised this request, or a director, can archive it." }, { status: 403 });
    }

    const archived = await archiveDoc(LogisticsTicket, id, session);
    if (!archived) return NextResponse.json({ error: "Not found" }, { status: 404 });

    await recordAudit({
      actor: session,
      entityType: "ticket",
      entityId: String(ticket._id),
      entityLabel: ticketLabel(ticket),
      action: "delete",
      summary: `Archived ${ticketLabel(ticket)} (restorable by a director or superadmin)`,
    });

    return NextResponse.json({ ok: true, archived: true });
  } catch (err) {
    if (err instanceof Response) return err;
    console.error("logistics archive error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
