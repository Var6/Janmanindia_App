import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongoose";
import { requireRole } from "@/lib/auth";
import { ARCHIVABLE, isArchivable } from "@/lib/entity-registry";
import { recordAudit, restoreDoc } from "@/lib/audit";

/**
 * POST /api/audit/restore  { type, id }
 * Brings an archived record back (director / superadmin) and logs the restore.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await requireRole("director", "superadmin");
    const body = await request.json().catch(() => ({}));
    const type = String(body?.type ?? "");
    const id = String(body?.id ?? "");
    if (!isArchivable(type)) return NextResponse.json({ error: "Unknown type" }, { status: 400 });
    if (!mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

    await connectDB();
    const entry = ARCHIVABLE[type]!;
    const Model = await entry.load();
    const doc = await Model.findOne({ _id: id, deletedAt: { $ne: null } }).setOptions({ withDeleted: true }).lean();
    if (!doc) return NextResponse.json({ error: "Nothing archived under that id" }, { status: 404 });

    const ok = await restoreDoc(Model, id);
    if (!ok) return NextResponse.json({ error: "Restore failed" }, { status: 409 });

    const label = entry.label(doc as Record<string, unknown>) || id;
    await recordAudit({ actor: session, entityType: type, entityId: id, entityLabel: label, action: "restore" });
    return NextResponse.json({ ok: true, href: entry.href?.(doc as Record<string, unknown>) });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("POST /api/audit/restore", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
