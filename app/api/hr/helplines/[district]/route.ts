import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongoose";
import { requireRole } from "@/lib/auth";
import DistrictHelpline from "@/models/DistrictHelpline";
import { recordAudit } from "@/lib/audit";

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ district: string }> }) {
  try {
    const session = await requireRole("hr", "director", "superadmin");
    const { district } = await params;
    const name = decodeURIComponent(district);
    await connectDB();
    const helpline = await DistrictHelpline.findOne({ district: name }).lean();
    if (!helpline) return NextResponse.json({ ok: true });
    // One helpline per district, so the slot is freed for good; the log keeps it.
    await DistrictHelpline.deleteOne({ district: name });
    await recordAudit({
      actor: session,
      entityType: "helpline",
      entityId: helpline._id,
      entityLabel: `${helpline.district} · ${helpline.primaryName}`,
      action: "purge",
      summary: `Removed the ${helpline.district} helpline (${helpline.primaryName}, ${helpline.primaryPhone})`,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
