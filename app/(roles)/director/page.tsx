import { redirect } from "next/navigation";
import mongoose from "mongoose";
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
import ChartCard from "@/components/charts/ChartCard";
import BarList from "@/components/charts/BarList";
import ColumnChart from "@/components/charts/ColumnChart";
import DonutChart from "@/components/charts/DonutChart";
import LineChart from "@/components/charts/LineChart";
import { TONE_MARK } from "@/components/charts/scale";
import { labelFor, toneFor } from "@/lib/status-tones";
import { getServerT } from "@/lib/i18n-server";

const IST = "Asia/Kolkata";
const IST_OFFSET_MS = 5.5 * 3600000;
const WEEK_MS = 7 * 86400000;
/** Director-visible cases — the same privacy filter every query on this page uses. */
const PRIV = { isPrivate: { $ne: true } } as const;

export default async function DirectorDashboard() {
  const session = await getSessionFromCookies();
  if (!session || (session.role !== "director" && session.role !== "superadmin")) redirect("/login");
  const t = await getServerT();

  const dbOk = await tryConnectDB();
  const now = new Date();
  const weekOut = new Date(now.getTime() + WEEK_MS);
  const fourWeeksOut = new Date(now.getTime() + 4 * WEEK_MS);
  const ownerId = mongoose.Types.ObjectId.isValid(session.id) ? new mongoose.Types.ObjectId(session.id) : null;

  // Twelve calendar months ending this month, in IST (the team's clock).
  const istNow = new Date(now.getTime() + IST_OFFSET_MS);
  const curY = istNow.getUTCFullYear(), curM = istNow.getUTCMonth();
  const monthsStart = new Date(Date.UTC(curY, curM - 11, 1) - IST_OFFSET_MS);
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(curY, curM - 11 + i, 1));
    return {
      y: d.getUTCFullYear(), m: d.getUTCMonth() + 1,
      label: d.toLocaleString("en-IN", { month: "short", timeZone: "UTC" }),
      name: d.toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }),
    };
  });

  const [allCases, litigationMembers, totalUsers, unassignedCount, expenseApprovals, openGrievances, newSignups, hearingsThisWeek, heads,
    byStatus, byMonth, byDistrict, openByMemberAgg, hearingsByWeek] = dbOk
    ? await Promise.all([
        Case.find({ isPrivate: { $ne: true } }).sort({ updatedAt: -1 }).limit(15)
          .populate("litigationMember", "name")
          .populate("community", "name")
          .lean(),
        User.find({ role: "litigation", isActive: true })
          .select("name litigationProfile.location")
          .lean(),
        User.countDocuments({}),
        Case.countDocuments({ litigationMember: { $exists: false }, status: "Open", isPrivate: { $ne: true } }),
        // "Awaiting you" — the same filters the queue pages use, read-only.
        Expense.countDocuments({ status: "hr_verified" }),                                  // /director/expense-approvals
        Grievance.countDocuments({ status: { $in: ["open", "in_review"] } }),              // /director/grievances (director sees all)
        User.countDocuments({ role: "pending" }),                                           // /director/users — sign-ups awaiting a role
        Case.countDocuments({ nextHearingDate: { $gte: now, $lte: weekOut }, $or: [{ isPrivate: { $ne: true } }, { createdBy: session.id }] }), // /api/cases/hearings
        HeadLawyer.find({}).select("district").lean(),
        // ── Trends (read-only aggregations over the same director-visible set) ──
        Case.aggregate<{ _id: string; n: number }>([
          { $match: PRIV }, { $group: { _id: "$status", n: { $sum: 1 } } },
        ]),
        Case.aggregate<{ _id: { y: number; m: number }; n: number }>([
          { $match: PRIV },
          { $addFields: { _d: { $ifNull: ["$filedDate", "$createdAt"] } } },
          { $match: { _d: { $gte: monthsStart } } },
          { $group: { _id: { y: { $year: { date: "$_d", timezone: IST } }, m: { $month: { date: "$_d", timezone: IST } } }, n: { $sum: 1 } } },
        ]),
        Case.aggregate<{ _id: string; n: number }>([
          { $match: { ...PRIV, district: { $nin: [null, ""] } } },
          { $group: { _id: "$district", n: { $sum: 1 } } },
          { $sort: { n: -1, _id: 1 } }, { $limit: 8 },
        ]),
        // Open cases per advocate — counted from Case, not the never-maintained
        // litigationProfile.activeCaseCount. Prefers the litigationMembers array,
        // falls back to the legacy single litigationMember when the array is empty.
        Case.aggregate<{ _id: mongoose.Types.ObjectId; n: number }>([
          { $match: { ...PRIV, status: "Open" } },
          { $project: { m: { $cond: [
            { $gt: [{ $size: { $ifNull: ["$litigationMembers", []] } }, 0] },
            "$litigationMembers",
            { $cond: [{ $ne: [{ $ifNull: ["$litigationMember", null] }, null] }, ["$litigationMember"], []] },
          ] } } },
          { $unwind: "$m" },
          { $group: { _id: "$m", n: { $sum: 1 } } },
        ]),
        Case.aggregate<{ _id: number; n: number }>([
          { $match: { nextHearingDate: { $gte: now, $lt: fourWeeksOut }, $or: [PRIV, ...(ownerId ? [{ createdBy: ownerId }] : [])] } },
          { $project: { wk: { $floor: { $divide: [{ $subtract: ["$nextHearingDate", now] }, WEEK_MS] } } } },
          { $group: { _id: "$wk", n: { $sum: 1 } } },
        ]),
      ])
    : [[], [], 0, 0, 0, 0, 0, 0, [], [], [], [], [], []] as const;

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

  // ── Trends data ──
  // Total / Open come from the status aggregate over every director-visible case —
  // the recent list is capped at 15 rows, so counting it under-reports.
  const totalCases = byStatus.reduce((a, b) => a + b.n, 0);
  const openCases = byStatus.find((b) => b._id === "Open")?.n ?? 0;
  const statusItems = [...byStatus].sort((a, b) => b.n - a.n).map((b) => ({
    key: b._id, label: t(labelFor("case", b._id)), value: b.n,
    color: TONE_MARK[toneFor("case", b._id)], href: `/director/cases?status=${encodeURIComponent(b._id)}`,
  }));
  const monthData = months.map((mo) => ({
    key: `${mo.y}-${mo.m}`, label: mo.label, name: mo.name,
    value: byMonth.find((b) => b._id.y === mo.y && b._id.m === mo.m)?.n ?? 0,
  }));
  const monthTotal = monthData.reduce((a, d) => a + d.value, 0);
  const districtItems = byDistrict.map((d) => ({ key: d._id, label: d._id, value: d.n }));
  const districtTotal = districtItems.reduce((a, d) => a + d.value, 0);
  const fmtDay = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: IST });
  const weekData = Array.from({ length: 4 }, (_, i) => {
    const from = new Date(now.getTime() + i * WEEK_MS), to = new Date(now.getTime() + (i + 1) * WEEK_MS - 86400000);
    return { key: `w${i}`, label: `${t("Week")} ${i + 1}`, name: `${fmtDay(from)} – ${fmtDay(to)}`, value: hearingsByWeek.find((h) => h._id === i)?.n ?? 0 };
  });
  const hearingsTotal = weekData.reduce((a, d) => a + d.value, 0);
  const openByMember = new Map(openByMemberAgg.map((w) => [String(w._id), w.n]));
  const workload = [...litigationMembers]
    .map((lm) => ({ lm, count: openByMember.get(String(lm._id)) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.lm.name.localeCompare(b.lm.name));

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

      <section aria-labelledby="trends">
        <h2 id="trends" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("Trends")}</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ChartCard title={t("Cases by status")} description={t("Share of all cases, by current status")}
            empty={!dbOk || totalCases === 0} emptyTitle={dbOk ? t("No cases yet.") : t("Connect database to see cases.")}>
            <DonutChart slices={statusItems} centerLabel={t("cases")} unit={t("cases")}
              ariaLabel={`${t("Cases by status")}: ${statusItems.map((s) => `${s.label} ${s.value}`).join(", ")}`} />
          </ChartCard>

          <ChartCard title={t("New cases per month")} description={t("Last 12 months, by filing date")}
            empty={!dbOk || monthTotal === 0} emptyTitle={dbOk ? t("No cases filed in the last 12 months.") : t("Connect database to see cases.")}>
            <LineChart data={monthData} unit={t("cases")} title={t("New cases per month")}
              ariaLabel={`${t("New cases per month")}: ${monthTotal.toLocaleString("en-IN")} ${t("cases")} · ${t("Last 12 months, by filing date")}`} />
          </ChartCard>

          <ChartCard title={t("Cases by district")} description={t("Top 8 districts")}
            empty={!dbOk || districtTotal === 0} emptyTitle={dbOk ? t("No district recorded on any case yet.") : t("Connect database to see cases.")}>
            <BarList items={districtItems} ariaLabel={t("Cases by district")} unit={t("cases")} />
          </ChartCard>

          <ChartCard title={t("Upcoming hearings")} description={t("Next 4 weeks")}
            action={<Button variant="link" href="/director/hearings">{t("View all")}</Button>}
            empty={!dbOk || hearingsTotal === 0} emptyTitle={dbOk ? t("No hearings in the next 4 weeks.") : t("Connect database to see hearings.")}>
            <ColumnChart data={weekData} unit={t("hearings")} title={t("Upcoming hearings")}
              ariaLabel={`${t("Upcoming hearings")}: ${hearingsTotal.toLocaleString("en-IN")} ${t("hearings")} · ${t("Next 4 weeks")}`} />
          </ChartCard>
        </div>
      </section>

      <DashboardGrid
        main={
          <>
            <QueueCard title="Recent Cases" count={totalCases} href="/director/cases"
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

            <QueueCard title="Litigation Workload" count={workload.length} href="/director/assign" hrefLabel="Reassign"
              description="Open cases per advocate, counted from the case list."
              empty={{ title: dbOk ? "No litigation members found." : "Connect database to see workload.", icon: <Users size={18} /> }}>
              {workload.map(({ lm, count }) => {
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
                        {count} {count === 1 ? t("case") : t("cases")}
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
                <StatCard label={t("Total Cases")} value={totalCases} icon={<Scale size={18} />} tone="accent" href="/director/cases" />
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
