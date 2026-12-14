import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CheckCircle2, CircleAlert, Clock, FolderOpen, Scale, XCircle } from "lucide-react";
import { getSessionFromCookies } from "@/lib/auth";
import { tryConnectDB } from "@/lib/mongoose";
import Case from "@/models/Case";
import User from "@/models/User";
import NoDBBanner from "@/components/shared/NoDBBanner";
import CreateCaseForm from "@/components/shared/CreateCaseForm";
import CreateClientButton from "@/components/shared/CreateClientButton";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import StatGrid from "@/components/dashboard/StatGrid";
import EmptyState from "@/components/ui/EmptyState";
import { SkeletonTable } from "@/components/ui/Skeleton";
import DirectorCasesTable, { type CaseRow } from "@/components/director/DirectorCasesTable";
import { toneFor } from "@/lib/status-tones";
import { getServerT, getServerLang } from "@/lib/i18n-server";
import { translateTitles } from "@/lib/translate-batch-server";

const STATUS_TILES = [
  { status: "Open",      icon: <FolderOpen size={18} /> },
  { status: "Pending",   icon: <Clock size={18} /> },
  { status: "Escalated", icon: <CircleAlert size={18} /> },
  { status: "Closed",    icon: <CheckCircle2 size={18} /> },
  { status: "Dismissed", icon: <XCircle size={18} /> },
] as const;

export default async function AdminCasesPage() {
  const session = await getSessionFromCookies();
  if (!session || (session.role !== "director" && session.role !== "superadmin")) redirect("/login");

  const t = await getServerT();
  const dbOk  = await tryConnectDB();
  const cases = dbOk
    ? await Case.find({ isPrivate: { $ne: true } })
        .populate("community", "name")
        .populate("litigationMember", "name")
        .populate("litigationMembers", "name")
        .populate("socialWorker", "name")
        .sort({ updatedAt: -1 })
        .lean()
    : [];

  // Active advocates (litigation members) for inline assignment in the table.
  const advocateDocs = dbOk
    ? await User.find({ role: "litigation", isActive: true }).select("name").sort({ name: 1 }).lean()
    : [];
  const advocates = advocateDocs.map((a) => ({ id: String(a._id), name: a.name }));

  const byStatus = cases.reduce<Record<string, number>>((acc, c) => {
    acc[c.status] = (acc[c.status] ?? 0) + 1;
    return acc;
  }, {});

  // Batch-translate titles + the "current step" note once (server-side, cached).
  const tt = await translateTitles(
    cases.flatMap((c) => [c.caseTitle, c.currentStep]),
    await getServerLang(),
  );

  // Serialize to plain rows for the interactive client table (filters / sort /
  // export). "Place filed" = the district (fall back to state / court).
  const rows: CaseRow[] = cases.map((c) => ({
    id: String(c._id),
    caseNumber: c.caseNumber ?? "",
    courtNumber: c.courtCaseNumber ?? "",
    title: tt(c.caseTitle),
    currentStep: c.currentStep ? tt(c.currentStep) : undefined,
    path: c.path,
    status: c.status,
    // Place filed = the Janman district, falling back to the state. Do NOT fall
    // back to courtName — that leaked High Court names ("Patna High Court") into
    // the District filter. The court has its own filter (`court`, below).
    district: c.district || c.state || "—",
    court: c.courtName || "",
    community: (c.community as unknown as { name?: string } | null)?.name ?? "",
    lawyer: (c.litigationMember as unknown as { name?: string } | null)?.name ?? "",
    // Full advocate set (lead + shared), de-duplicated — powers the multi-select
    // checkbox picker and the advocate filter.
    ...(() => {
      const members = (c.litigationMembers as unknown as { _id?: unknown; name?: string }[] | undefined) ?? [];
      const lead = c.litigationMember as unknown as { _id?: unknown; name?: string } | null;
      const byId = new Map<string, string>();
      if (lead?._id) byId.set(String(lead._id), lead.name ?? "");
      for (const m of members) if (m?._id) byId.set(String(m._id), m.name ?? "");
      return { lawyerIds: [...byId.keys()], lawyers: [...byId.values()].filter(Boolean) };
    })(),
    isExisting: !!c.isExistingCase,
    nextHearingISO: c.nextHearingDate ? new Date(c.nextHearingDate).toISOString() : undefined,
    lastHearingISO: (() => {
      const ts = (c.courtAppearances ?? [])
        .map((a) => (a?.date ? new Date(a.date).getTime() : 0))
        .filter((n) => n > 0);
      return ts.length ? new Date(Math.max(...ts)).toISOString() : undefined;
    })(),
  }));

  return (
    <div className="space-y-6">
      {!dbOk && <NoDBBanner />}

      <PageHeader icon={<Scale size={24} />} title={t("All Cases")}
        subtitle={`${cases.length} ${t("total cases across all litigation members.")}`}>
        <CreateClientButton />
        <CreateCaseForm detailHrefBase="/director/cases" />
      </PageHeader>

      {/* Status summary — each tile deep-links the table's status filter. */}
      <StatGrid cols={5}>
        {STATUS_TILES.map(({ status, icon }) => (
          <StatCard key={status} label={t(status)} value={byStatus[status] ?? 0} icon={icon}
            tone={toneFor("case", status)} href={`/director/cases?status=${status}`} />
        ))}
      </StatGrid>

      {cases.length === 0 ? (
        <EmptyState icon={<Scale size={20} />}
          title={dbOk ? t("No cases in the system yet.") : t("Connect database.")} />
      ) : (
        <Suspense fallback={<SkeletonTable rows={8} />}>
          <DirectorCasesTable cases={rows} advocates={advocates} />
        </Suspense>
      )}
    </div>
  );
}
