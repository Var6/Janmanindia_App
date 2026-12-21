import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongoose";
import { requireSession } from "@/lib/auth";
import { archiveDoc, canManage as canManageRecord, diffChanges, recordAudit } from "@/lib/audit";

const RESOURCE_FIELDS = ["title", "description", "category", "eligibility", "benefit", "howToApply", "link", "contactPhone", "isActive"] as const;
import Resource from "@/models/Resource";

// Who may add / edit / remove resource entries.
const MANAGE_ROLES = ["director", "superadmin", "administrator", "socialworker"];

function canManage(role: string) {
  return MANAGE_ROLES.includes(role);
}

/** GET /api/resources?kind=scheme|livelihood — list resources. Everyone signed
 *  in sees active entries; managers also see inactive ones. */
export async function GET(request: NextRequest) {
  try {
    const session = await requireSession();
    await connectDB();
    const kind = request.nextUrl.searchParams.get("kind");
    const filter: Record<string, unknown> = {};
    if (kind === "scheme" || kind === "livelihood") filter.kind = kind;
    if (!canManage(session.role)) filter.isActive = true;

    const resources = await Resource.find(filter).sort({ createdAt: -1 }).lean();
    // `canDelete` per row: the creator, or a director / superadmin.
    const rows = resources.map((r) => ({ ...r, canDelete: canManageRecord(session, r) }));
    return NextResponse.json({ resources: rows, canManage: canManage(session.role) });
  } catch (e) {
    if (e instanceof Response) return e;
    console.error("GET /api/resources", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession();
    if (!canManage(session.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    await connectDB();

    const b = await request.json();
    if (!["scheme", "livelihood"].includes(b.kind)) return NextResponse.json({ error: "Invalid kind" }, { status: 400 });
    if (!b.title?.trim() || !b.description?.trim()) return NextResponse.json({ error: "title and description are required" }, { status: 400 });

    const resource = await Resource.create({
      kind: b.kind,
      title: String(b.title).trim(),
      description: String(b.description).trim(),
      category: b.category?.trim(),
      eligibility: b.eligibility?.trim(),
      benefit: b.benefit?.trim(),
      howToApply: b.howToApply?.trim(),
      link: b.link?.trim(),
      contactPhone: b.contactPhone?.trim(),
      createdBy: session.id,
    });
    await recordAudit({
      actor: session, entityType: "resource", entityId: String(resource._id), entityLabel: resource.title, action: "create",
      summary: `Created ${resource.kind} "${resource.title}"`,
    });
    return NextResponse.json({ resource }, { status: 201 });
  } catch (e) {
    if (e instanceof Response) return e;
    console.error("POST /api/resources", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireSession();
    if (!canManage(session.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    await connectDB();

    const b = await request.json();
    if (!b.id || !mongoose.Types.ObjectId.isValid(b.id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    const resource = await Resource.findById(b.id);
    if (!resource) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const before = resource.toObject();

    for (const f of ["title", "description", "category", "eligibility", "benefit", "howToApply", "link", "contactPhone"] as const) {
      if (typeof b[f] === "string") resource[f] = b[f].trim();
    }
    if (typeof b.isActive === "boolean") resource.isActive = b.isActive;
    await resource.save();
    const changes = diffChanges(before, resource.toObject(), RESOURCE_FIELDS);
    if (changes.length > 0) {
      await recordAudit({ actor: session, entityType: "resource", entityId: String(resource._id), entityLabel: resource.title, action: "update", changes });
    }
    return NextResponse.json({ resource });
  } catch (e) {
    if (e instanceof Response) return e;
    console.error("PATCH /api/resources", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await requireSession();
    await connectDB();
    const id = request.nextUrl.searchParams.get("id");
    if (!id || !mongoose.Types.ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    const resource = await Resource.findById(id);
    if (!resource) return NextResponse.json({ error: "Not found" }, { status: 404 });
    // The creator, or a director / superadmin — the same people who may add entries.
    if (!canManageRecord(session, resource)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    await archiveDoc(Resource, id, session);
    await recordAudit({
      actor: session, entityType: "resource", entityId: id, entityLabel: resource.title, action: "delete",
      summary: `Archived ${resource.kind} "${resource.title}" (restorable by a director or superadmin)`,
    });
    return NextResponse.json({ ok: true, archived: true });
  } catch (e) {
    if (e instanceof Response) return e;
    console.error("DELETE /api/resources", e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
