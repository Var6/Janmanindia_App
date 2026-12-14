import { redirect } from "next/navigation";
import { Briefcase, Calendar, CircleAlert, FileText, Inbox, IndianRupee, Receipt, RefreshCw, Scale, UserPlus, Users } from "lucide-react";
import { getSessionFromCookies } from "@/lib/auth";
import { tryConnectDB } from "@/lib/mongoose";
import Case from "@/models/Case";
import User from "@/models/User";
import Expense from "@/models/Expense";
import EodReport from "@/models/EodReport";
import Grievance from "@/models/Grievance";
import HeadLawyer from "@/models/HeadLawyer";
import NoDBBanner from "@/components/shared/NoDBBanner";
import TodoWidget from "@/components/activities/TodoWidget";
import QueriesBox from "@/components/shared/QueriesBox";
import ActivityAssignmentBanner from "@/components/shared/ActivityAssignmentBanner";
import FundsOverview from "@/components/finance/FundsOverview";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import Button from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/Badge";
import StatGrid from "@/components/dashboard/StatGrid";
import DashboardGrid from "@/components/dashboard/DashboardGrid";
import QueueCard, { QueueRow } from "@/components/dashboard/QueueCard";
import QuickActions from "@/components/dashboard/QuickActions";
import { getServerT } from "@/lib/i18n-server";

export default async function DirectorDashboard() {
  const session = await getSessionFromCookies();
  if (!session || (session.role !== "director" && session.role !== "superadmin")) redirect("/login");
  const t = await getServerT();

  const dbOk = await tryConnectDB();
  const now = new Date();
  const weekOut = new Date(now.getTime() + 7 * 86400000);

  const [allCases, litigationMembers, totalUsers, unassignedCount, expenseApprovals, openGrievances, newSignups, hearingsThisWeek, heads] = dbOk
    ? await Promise.all([
        Case.find({ isPrivate: { $ne: true } }).sort({ updatedAt: -1 }).limit(15)
          .populate("litigationMember", "name")
          .populate("community", "name")
          .lean(),
        User.find({ role: "litigation", isActive: true })
          .select("name litigationProfile.activeCaseCount litigationProfile.location")
          .lean(),
        User.countDocuments({}),
        Case.countDocuments({ litigationMember: { $exists: false }, status: "Open", isPrivate: { $ne: true } }),
        // "Awaiting you" — the same filters the queue pages use, read-only.
        Expense.countDocuments({ status: "hr_verified" }),                                  // /director/expense-approvals
        Grievance.countDocuments({ status: { $in: ["open", "in_review"] } }),              // /director/grievances (director sees all)
        User.countDocuments({ role: "pending" }),                                           // /director/users — sign-ups awaiting a role
        Case.countDocuments({ nextHearingDate: { $gte: now, $lte: weekOut }, $or: [{ isPrivate: { $ne: true } }, { createdBy: session.id }] }), // /api/cases/hearings
        HeadLawyer.find({}).select("district").lean(),
      ])
    : [[], [], 0, 0, 0, 0, 0, 0, []] as const;

  // Invoices awaiting the director — same two-step literal as /director/invoices.
  let invoiceApprovals = 0;
  if (dbOk) {
    const covered = heads.map((h) => h.district);
    const fallback = await User.find({
      role: "litigation",
      $or: [
        { "litigationProfile.location.district": { $nin: covered } },
        { "litigationProfile.location.district": { $in: [null, ""] } },
        { "litigationProfile.location.district": { $exists: false } },
      ],
    }).select("_id").lean();
    invoiceApprovals = fallback.length
      ? await EodReport.countDocuments({ invoiceStatus: "hr_verified", submittedBy: { $in: fallback.map((u) => u._id) } })
      : 0;
  }

  const openCases = allCases.filter((c) => c.status === "Open").length;

  return (
    <div className="space-y-6">
      {!dbOk && <NoDBBanner />}

      <PageHeader icon={<Briefcase size={24} />} title={t("Director Dashboard")} subtitle={t("Platform overview and management")}>
        <Button variant="outline" href="/director/calendar" leftIcon={<Calendar size={16} />}>{t("Team Calendar")}</Button>
        <Button href="/director/assign" leftIcon={<RefreshCw size={16} />}>{t("Assign Lawyers")}</Button>
      </PageHeader>

      <ActivityAssignmentBanner currentUserId={session.id} />

      <section aria-labelledby="awaiting-you">
        <h2 id="awaiting-you" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("Awaiting you")}</h2>
        <StatGrid cols={6}>
          <StatCard label={t("Expense approvals")} value={expenseApprovals} icon={<IndianRupee size={18} />} tone="warning" highlight={expenseApprovals > 0} href="/director/expense-approvals" />
          <StatCard label={t("Invoice approvals")} value={invoiceApprovals} icon={<Receipt size={18} />} tone="warning" highlight={invoiceApprovals > 0} href="/director/invoices" />
          <StatCard label={t("Grievances")} value={openGrievances} icon={<Inbox size={18} />} tone="error" highlight={openGrievances > 0} href="/director/grievances" />
          <StatCard label={t("Unassigned cases")} value={unassignedCount} icon={<Scale size={18} />} tone="warning" highlight={unassignedCount > 0} href="/director/assign" />
          <StatCard label={t("New sign-ups")} value={newSignups} icon={<UserPlus size={18} />} tone="info" highlight={newSignups > 0} href="/director/users" />
          <StatCard label={t("Hearings this week")} value={hearingsThisWeek} icon={<Calendar size={18} />} tone="info" href="/director/hearings" />
        </StatGrid>
      </section>

      <DashboardGrid
        main={
          <>
            <QueueCard title="Recent Cases" count={allCases.length} href="/director/cases"
              empty={{ title: dbOk ? "No cases yet." : "Connect database to see cases.", icon: <Scale size={18} /> }}>
              {allCases.slice(0, 5).map((c) => {
                const lm = c.litigationMember as unknown as { name: string } | null;
                const community = c.community as unknown as { name: string } | null;
                return (
                  <QueueRow key={String(c._id)} title={c.caseTitle}
                    meta={<>{community?.name ?? "—"} · {lm ? lm.name : <span style={{ color: "var(--warning-text)" }}>{t("Unassigned")}</span>}</>}
                    trailing={<StatusBadge domain="case" value={c.status} />} />
                );
              })}
            </QueueCard>

            <QueueCard title="Litigation Workload" count={litigationMembers.length} href="/director/assign" hrefLabel="Reassign"
              empty={{ title: dbOk ? "No litigation members found." : "Connect database to see workload.", icon: <Users size={18} /> }}>
              {litigationMembers.map((lm) => {
                const count = lm.litigationProfile?.activeCaseCount ?? 0;
                const pct = Math.min(100, (count / 15) * 100);
                const heavy = count > 10;
                return (
                  <div key={String(lm._id)} className="px-4 sm:px-5 py-3">
                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-(--text) truncate">{lm.name}</p>
                        <p className="text-xs text-(--muted)">{lm.litigationProfile?.location?.district ?? "—"}</p>
                      </div>
                      <span className="text-sm font-bold tabular-nums shrink-0" style={{ color: heavy ? "var(--error-text)" : "var(--success-text)" }}>
                        {count} {t("cases")}
                      </span>
                    </div>
                    <div className="w-full rounded-full overflow-hidden h-1" style={{ background: "var(--border)" }}
                      role="progressbar" aria-valuenow={count} aria-valuemin={0} aria-valuemax={15} aria-label={`${lm.name}: ${count}`}>
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: heavy ? "var(--error)" : "var(--success)" }} />
                    </div>
                  </div>
                );
              })}
            </QueueCard>

            <section aria-labelledby="platform">
              <h2 id="platform" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("Platform")}</h2>
              <StatGrid cols={3}>
                <StatCard label={t("Total Users")} value={totalUsers} icon={<Users size={18} />} tone="info" href="/director/users" />
                <StatCard label={t("Total Cases")} value={allCases.length} icon={<Scale size={18} />} tone="accent" href="/director/cases" />
                <StatCard label={t("Open Cases")} value={openCases} icon={<CircleAlert size={18} />} tone="success" href="/director/cases" />
              </StatGrid>
            </section>
          </>
        }
        rail={
          <>
            <TodoWidget userId={session.id} compact />
            <QueriesBox currentUserId={session.id} currentUserRole={session.role} compact />
            <FundsOverview href="/director/projects" compact />
          </>
        }
      />

      <QuickActions items={[
        { href: "/director/users",             label: "Manage Users",      icon: <Users size={18} /> },
        { href: "/director/assign",            label: "Assign Lawyers",    icon: <RefreshCw size={18} /> },
        { href: "/director/cases",             label: "All Cases",         icon: <Scale size={18} /> },
        { href: "/director/expense-approvals", label: "Expense Approvals", icon: <IndianRupee size={18} /> },
        { href: "/director/grievances",        label: "Grievance Inbox",   icon: <Inbox size={18} /> },
        { href: "/reports",                    label: "Reports",           icon: <FileText size={18} /> },
      ]} />
    </div>
  );
}
