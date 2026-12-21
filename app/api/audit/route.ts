import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongoose";
import { requireSession } from "@/lib/auth";
import { isPrivileged } from "@/lib/audit";
import { AUDIT_ACTIONS, ENTITY_TYPES, isAuditAction, isEntityType } from "@/lib/audit-types";
import AuditLog from "@/models/AuditLog";

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const csvCell = (v: unknown) => {
  const s = v == null ? "" : typeof v === "string" ? v : JSON.stringify(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * GET /api/audit — the organisation change log.
 *
 *  - Full log (any filter combination): director / superadmin only.
 *  - Per-record history (`type` + `id`): any staff role, so detail pages can
 *    show "who changed this" to the people who can already open the record.
 *
 * Filters: type, action, actor (user id), q (label / summary / actor name),
 * from, to (ISO dates), page, limit. `format=csv` streams the filtered rows
 * (newest first, capped at 5 000) as a spreadsheet.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await requireSession();
    const sp = new URL(request.url).searchParams;
    const type = sp.get("type");
    const id = sp.get("id");
    const perRecord = Boolean(type && id);

    if (!perRecord && !isPrivileged(session.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (perRecord && (session.role === "community" || session.role === "pending")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await connectDB();

    const filter: Record<string, unknown> = {};
    if (type) {
      if (!isEntityType(type)) return NextResponse.json({ error: "Unknown type" }, { status: 400 });
      filter.entityType = type;
    }
    if (id) {
      if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
      filter.entityId = new mongoose.Types.ObjectId(id);
    }
    const action = sp.get("action");
    if (action && isAuditAction(action)) filter.action = action;
    const actor = sp.get("actor");
    if (actor && mongoose.Types.ObjectId.isValid(actor)) filter["actor.id"] = new mongoose.Types.ObjectId(actor);
    const q = (sp.get("q") ?? "").trim().slice(0, 100);
    if (q) {
      const re = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ entityLabel: re }, { summary: re }, { "actor.name": re }];
    }
    const from = sp.get("from"); const to = sp.get("to");
    if (from || to) {
      const at: Record<string, Date> = {};
      if (from && !isNaN(Date.parse(from))) at.$gte = new Date(from);
      if (to && !isNaN(Date.parse(to))) { const d = new Date(to); d.setHours(23, 59, 59, 999); at.$lte = d; }
      if (Object.keys(at).length) filter.at = at;
    }

    if (sp.get("format") === "csv") {
      const rows = await AuditLog.find(filter).sort({ at: -1 }).limit(5000).lean();
      const header = ["When", "Type", "Record", "Action", "Summary", "Changes", "By", "Role"];
      const lines = rows.map((r) => [
        new Date(r.at).toISOString(),
        ENTITY_TYPES[r.entityType as keyof typeof ENTITY_TYPES] ?? r.entityType,
        r.entityLabel,
        AUDIT_ACTIONS[r.action],
        r.summary,
        (r.changes ?? []).map((c) => `${c.field}: ${c.from ?? "—"} → ${c.to ?? "—"}`).join(" | "),
        r.actor?.name ?? "",
        r.actor?.role ?? "",
      ].map(csvCell).join(","));
      const csv = "\uFEFF" + [header.join(","), ...lines].join("\r\n");
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="janman-audit-log-${new Date().toISOString().slice(0, 10)}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const limit = Math.min(Math.max(parseInt(sp.get("limit") ?? "50", 10) || 50, 1), 200);
    const page = Math.max(parseInt(sp.get("page") ?? "1", 10) || 1, 1);
    const [entries, total] = await Promise.all([
      AuditLog.find(filter).sort({ at: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      AuditLog.countDocuments(filter),
    ]);
    return NextResponse.json({ entries, total, page, pages: Math.max(1, Math.ceil(total / limit)) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("GET /api/audit", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
