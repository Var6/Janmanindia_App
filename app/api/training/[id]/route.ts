import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongoose";
import { requireSession } from "@/lib/auth";
import TrainingMaterial from "@/models/TrainingMaterial";
import { archiveDoc, canManage, recordAudit } from "@/lib/audit";

/**
 * DELETE /api/training/[id] — archive (restorable). The uploader, or a
 * director / superadmin, may archive a material.
 */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSession();
    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    await connectDB();
    const material = await TrainingMaterial.findById(id);
    if (!material) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (!canManage(session, material, "uploadedBy")) {
      return NextResponse.json({ error: "Only the person who uploaded this material, or a director, can archive it." }, { status: 403 });
    }

    const archived = await archiveDoc(TrainingMaterial, id, session);
    if (!archived) return NextResponse.json({ error: "Not found" }, { status: 404 });

    await recordAudit({
      actor: session,
      entityType: "trainingMaterial",
      entityId: String(material._id),
      entityLabel: material.title,
      action: "delete",
      summary: `Archived ${material.title} (restorable by a director or superadmin)`,
      meta: { fileType: material.fileType, status: material.status },
    });

    return NextResponse.json({ ok: true, archived: true });
  } catch (err) {
    if (err instanceof Response) return err;
    console.error("training archive error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
