import { Suspense } from "react";
import { redirect } from "next/navigation";
import mongoose from "mongoose";
import { Gavel } from "lucide-react";
import { getSessionFromCookies } from "@/lib/auth";
import { tryConnectDB } from "@/lib/mongoose";
import Case from "@/models/Case";
import NoDBBanner from "@/components/shared/NoDBBanner";
import CreateLitigationCaseForm from "@/components/shared/CreateLitigationCaseForm";
import CreateClientButton from "@/components/shared/CreateClientButton";
import PageHeader from "@/components/ui/PageHeader";
import { SkeletonTable } from "@/components/ui/Skeleton";
import LitigationCasesList, { type LitCaseRow } from "@/components/litigation/LitigationCasesList";
import { getServerT, getServerLang } from "@/lib/i18n-server";
import { translateTitles } from "@/lib/translate-batch-server";

export default async function LitigationCasesPage() {
  const session = await getSessionFromCookies();
  if (!session || (session.role !== "litigation" && session.role !== "superadmin")) redirect("/login");

  const t = await getServerT();
  const dbOk = await tryConnectDB();
  // Litigation sees cases where they are the lead OR a shared member —
  // supports the multi-lawyer flow. Director / administrator / superadmin
  // see every case via /director/cases.
  const cases = dbOk && mongoose.Types.ObjectId.isValid(session.id)
    ? await Case.find({
        $or: [
          { litigationMember:  new mongoose.Types.ObjectId(session.id) },
          { litigationMembers: new mongoose.Types.ObjectId(session.id) },
          { createdBy:         new mongoose.Types.ObjectId(session.id) },
        ],
      })
        .populate("community", "name phone")
        .populate("socialWorker", "name")
        .sort({ nextHearingDate: 1, updatedAt: -1 })
        .lean()
    : [];

  // "Closed" group covers any final state — legacy Closed/Dismissed plus the
  // new vocabulary (Disposal, Withdrawn). Everything else is treated as open.
  const FINAL_STATES = new Set(["Closed", "Dismissed", "Disposal", "Withdrawn"]);
  const open   = cases.filter((c) => !FINAL_STATES.has(c.status));
  const closed = cases.filter((c) =>  FINAL_STATES.has(c.status));

  // Batch-translate case titles once (server-side, cached) so list rows show
  // in the active language without per-row API calls.
  const tt = await translateTitles(cases.map((c) => c.caseTitle), await getServerLang());

  // Court label shown on each row (mirrors the previous inline logic).
  const courtLabel = (c: (typeof cases)[number]) =>
    c.courtType === "district" ? (c.courtName ?? t("Civil / District Court"))
    : c.courtType === "supreme" ? t("Supreme Court")
    : c.courtType === "other"   ? (c.courtName ?? t("Tribunal / Forum"))
    : c.path === "criminal"     ? t("Criminal")
    : (c.courtName ?? t("High Court"));

  // Serialize for the interactive (filter / sort / export) client list. The
  // same shape serves both the Active and Closed tabs.
  const toRow = (c: (typeof cases)[number]): LitCaseRow => ({
    id: String(c._id),
    caseNumber: c.caseNumber ?? "",
    courtNumber: c.courtCaseNumber ?? "",
    title: tt(c.caseTitle),
    status: c.status,
    courtLabel: courtLabel(c),
    community: (c.community as unknown as { name?: string } | null)?.name ?? "",
    sw: (c.socialWorker as unknown as { name?: string } | null)?.name ?? "",
    place: c.district || c.courtName || c.state || "—",
    hearingISO: c.nextHearingDate ? new Date(c.nextHearingDate).toISOString() : undefined,
    docs: c.documents?.length ?? 0,
    diary: c.caseDiary?.length ?? 0,
    isPrivate: !!c.isPrivate,
  });
  const activeRows = open.map(toRow);
  const closedRows = closed.map(toRow);

  return (
    <div className="space-y-6">
      {!dbOk && <NoDBBanner />}

      <PageHeader icon={<Gavel size={24} />} title={t("My Cases")}
        subtitle={`${open.length} ${t("active")} · ${closed.length} ${t("closed")} · ${t("sorted by next hearing date")}`}>
        <CreateClientButton />
        <CreateLitigationCaseForm />
      </PageHeader>

      {!dbOk ? (
        <p className="text-sm text-(--muted)">{t("Connect database.")}</p>
      ) : (
        <Suspense fallback={<SkeletonTable rows={6} />}>
          <LitigationCasesList active={activeRows} closed={closedRows} />
        </Suspense>
      )}
    </div>
  );
}
