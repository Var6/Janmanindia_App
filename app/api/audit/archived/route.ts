import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongoose";
import { requireRole } from "@/lib/auth";
import { ARCHIVABLE, isArchivable } from "@/lib/entity-registry";
import { ARCHIVED_ONLY } from "@/lib/soft-delete";
import type { EntityType } from "@/lib/audit-types";
import "@/models/User";

export interface ArchivedRow {
  type: EntityType;
  id: string;
  label: string;
  href?: string;
  deletedAt: string | null;
  deletedBy: { _id: string; name: string; role?: string } | null;
}

/**
 * GET /api/audit/archived?type=case — archived (soft-deleted) records that a
 * director or superadmin can restore. Without `type`, every archivable type
 * is listed, newest archive first, 100 per type.
 */
export async function GET(request: NextRequest) {
  try {
    await requireRole("director", "superadmin");
    const sp = new URL(request.url).searchParams;
    const wanted = sp.get("type");
    if (wanted && !isArchivable(wanted)) return NextResponse.json({ error: "Unknown type" }, { status: 400 });
    await connectDB();

    const types = (wanted ? [wanted] : Object.keys(ARCHIVABLE)) as EntityType[];
    const rows: ArchivedRow[] = [];
    for (const type of types) {
      const entry = ARCHIVABLE[type]!;
      const Model = await entry.load();
      const docs = await Model.find(ARCHIVED_ONLY)
        .setOptions({ withDeleted: true })
        .sort({ deletedAt: -1 })
        .limit(100)
        .populate("deletedBy", "name role")
        .lean();
      for (const d of docs as Array<Record<string, unknown>>) {
        const by = d.deletedBy as { _id: unknown; name?: string; role?: string } | null;
        rows.push({
          type,
          id: String(d._id),
          label: entry.label(d) || String(d._id),
          href: entry.href?.(d),
          deletedAt: d.deletedAt ? new Date(d.deletedAt as Date).toISOString() : null,
          deletedBy: by && typeof by === "object" ? { _id: String(by._id), name: by.name ?? "", role: by.role } : null,
        });
      }
    }
    rows.sort((a, b) => (b.deletedAt ?? "").localeCompare(a.deletedAt ?? ""));
    return NextResponse.json({ rows, types: Object.keys(ARCHIVABLE) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("GET /api/audit/archived", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
