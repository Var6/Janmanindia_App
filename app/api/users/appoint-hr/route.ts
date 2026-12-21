import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongoose";
import { requireRole } from "@/lib/auth";
import User from "@/models/User";
import { recordAudit } from "@/lib/audit";

/** POST /api/users/appoint-hr?id=<userId> — change a user's role to "hr". */
export async function POST(req: NextRequest) {
  try {
    const session = await requireRole("director", "superadmin");
    await connectDB();

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

    const before = await User.findById(id).select("name role").lean();
    if (!before) return NextResponse.json({ error: "User not found" }, { status: 404 });
    const user = await User.findByIdAndUpdate(
      id,
      { $set: { role: "hr" } },
      { new: true }
    );
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
    if (before.role !== "hr") {
      await recordAudit({
        actor: session,
        entityType: "user",
        entityId: id,
        entityLabel: `${before.name} (hr)`,
        action: "update",
        summary: `Appointed ${before.name} to HR (was ${before.role})`,
        changes: [{ field: "role", from: before.role, to: "hr" }],
      });
    }

    const referer = req.headers.get("referer") ?? "/director/users";
    return NextResponse.redirect(referer, { status: 303 });
  } catch (err) {
    if (err instanceof Response) return err;
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
