import { redirect } from "next/navigation";
import { Building2, CircleUserRound, Compass, Flame, FolderOpen, Gavel, IdCard, Receipt, Scale, Settings, TrendingUp, UserCheck, UserPlus, Users } from "lucide-react";
import { getSessionFromCookies } from "@/lib/auth";
import { tryConnectDB } from "@/lib/mongoose";
import Case from "@/models/Case";
import User from "@/models/User";
import EodReport from "@/models/EodReport";
import SosAlert from "@/models/SosAlert";
import NoDBBanner from "@/components/shared/NoDBBanner";
import TodoWidget from "@/components/activities/TodoWidget";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import Button from "@/components/ui/Button";
import Badge, { StatusBadge } from "@/components/ui/Badge";
import StatGrid from "@/components/dashboard/StatGrid";
import DashboardGrid from "@/components/dashboard/DashboardGrid";
import QueueCard, { QueueRow } from "@/components/dashboard/QueueCard";
import QuickActions from "@/components/dashboard/QuickActions";
import ChartCard from "@/components/charts/ChartCard";
import DonutChart from "@/components/charts/DonutChart";
import BarList from "@/components/charts/BarList";
import LineChart from "@/components/charts/LineChart";
import { SERIES_COLORS, TONE_MARK } from "@/components/charts/scale";
import { labelFor, toneFor, type Tone } from "@/lib/status-tones";
import { ROLE_LABELS } from "@/lib/roles";
import { getServerT } from "@/lib/i18n-server";

const IST = "Asia/Kolkata";
const IST_OFFSET_MS = 5.5 * 3600000;
/** Superadmin-visible cases — the same privacy filter every Case query on this page uses. */
const PRIV = { isPrivate: { $ne: true } } as const;
/** SOS alerts have no status-tone domain; lifecycle order with the queue's colours. */
const SOS_STATUS: { key: string; label: string; tone: Tone }[] = [
  { key: "open", label: "Open", tone: "warning" },
  { key: "escalated", label: "Escalated", tone: "error" },
  { key: "resolved", label: "Resolved", tone: "success" },
];

export default async function SuperAdminDashboard() {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "superadmin") redirect("/login");
  const t = await getServerT();

  const dbOk = await tryConnectDB();
  const now = new Date();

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

  const [
    totalCases, openCases, totalUsers, activeUsers,
    pendingInvoices, openSos, unverifiedUsers, pendingRoles, roleBreakdown,
    recentCases, recentUsers,
    caseByStatus, signupsByMonth, sosByStatus,
  ] = dbOk
    ? await Promise.all([
        Case.countDocuments(PRIV),
        Case.countDocuments({ status: "Open", ...PRIV }),
        User.countDocuments({}),
        User.countDocuments({ isActive: true }),
        EodReport.countDocuments({ invoiceStatus: "pending" }),
        SosAlert.countDocuments({ status: "open" }),
        User.countDocuments({ "communityProfile.verificationStatus": "pending" }),
        User.countDocuments({ role: "pending" }),   // sign-ups still waiting for a role
        User.aggregate<{ _id: string; count: number }>([
          { $group: { _id: "$role", count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
        ]),
        Case.find(PRIV).sort({ createdAt: -1 }).limit(5)
          .populate("community", "name").populate("litigationMember", "name").lean(),
        User.find({}).sort({ createdAt: -1 }).limit(5)
          .select("name email role isActive createdAt").lean(),
        // ── Trends (read-only aggregations over the same sets the tiles count) ──
        Case.aggregate<{ _id: string; n: number }>([
          { $match: PRIV }, { $group: { _id: "$status", n: { $sum: 1 } } },
        ]),
        User.aggregate<{ _id: { y: number; m: number }; n: number }>([
          { $match: { createdAt: { $gte: monthsStart } } },
          { $group: { _id: { y: { $year: { date: "$createdAt", timezone: IST } }, m: { $month: { date: "$createdAt", timezone: IST } } }, n: { $sum: 1 } } },
        ]),
        SosAlert.aggregate<{ _id: string; n: number }>([
          { $group: { _id: "$status", n: { $sum: 1 } } },
        ]),
      ])
    : [0, 0, 0, 0, 0, 0, 0, 0, [] as { _id: string; count: number }[], [], [], [], [], []] as const;

  // ── Trends data ──
  // Users by role: the aggregate is sorted by count; at most six slices, the tail folded into "Other".
  const roleLabel = (r: string) => t(ROLE_LABELS[r] ?? (r === "pending" ? "Pending" : r));
  const roleHead = roleBreakdown.length > 6 ? roleBreakdown.slice(0, 5) : roleBreakdown;
  const roleTail = roleBreakdown.slice(roleHead.length);
  const roleSlices = [
    ...roleHead.map((rb, i) => ({ key: rb._id, label: roleLabel(rb._id), value: rb.count, color: SERIES_COLORS[i], href: `/director/users?role=${encodeURIComponent(rb._id)}` })),
    ...(roleTail.length ? [{ key: "other", label: t("Other"), value: roleTail.reduce((a, b) => a + b.count, 0), color: SERIES_COLORS[5] }] : []),
  ];
  const roleTotal = roleBreakdown.reduce((a, b) => a + b.count, 0);
  const caseItems = [...caseByStatus].sort((a, b) => b.n - a.n).map((b) => ({
    key: b._id, label: t(labelFor("case", b._id)), value: b.n,
    color: TONE_MARK[toneFor("case", b._id)], href: `/director/cases?status=${encodeURIComponent(b._id)}`,
  }));
  const caseChartTotal = caseByStatus.reduce((a, b) => a + b.n, 0);
  const signupData = months.map((mo) => ({
    key: `${mo.y}-${mo.m}`, label: mo.label, name: mo.name,
    value: signupsByMonth.find((b) => b._id.y === mo.y && b._id.m === mo.m)?.n ?? 0,
  }));
  const signupTotal = signupData.reduce((a, d) => a + d.value, 0);
  const sosSlices = [
    ...SOS_STATUS.map((s) => ({ key: s.key, label: t(s.label), value: sosByStatus.find((b) => b._id === s.key)?.n ?? 0, color: TONE_MARK[s.tone] })),
    ...sosByStatus.filter((b) => !SOS_STATUS.some((s) => s.key === b._id)).map((b) => ({ key: String(b._id), label: String(b._id), value: b.n, color: TONE_MARK.neutral })),
  ].filter((s) => s.value > 0);
  const sosTotal = sosByStatus.reduce((a, b) => a + b.n, 0);

  return (
    <div className="space-y-6">
      {!dbOk && <NoDBBanner />}

      <PageHeader icon={<Compass size={24} />} title={t("Platform Overview")} subtitle={t("Full system visibility and control")}>
        <Button variant="outline" href="/superadmin/projects" leftIcon={<FolderOpen size={16} />}>{t("Projects")}</Button>
        <Button href="/director/users" leftIcon={<Users size={16} />}>{t("Users")}</Button>
      </PageHeader>

      <section aria-labelledby="system">
        <h2 id="system" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("Awaiting you")}</h2>
        <StatGrid cols={4}>
          <StatCard label={t("Pending role assignments")} value={pendingRoles} icon={<UserPlus size={18} />} tone="warning" highlight={pendingRoles > 0} href="/director/users" />
          <StatCard label={t("Pending Invoices")} value={pendingInvoices} icon={<Receipt size={18} />} tone="warning" highlight={pendingInvoices > 0} href="/hr/invoices" />
          <StatCard label={t("Open SOS Alerts")} value={openSos} icon={<Flame size={18} />} tone="error" highlight={openSos > 0} href="/socialworker/escalate" />
          <StatCard label={t("Unverified Community")} value={unverifiedUsers} icon={<IdCard size={18} />} tone="warning" highlight={unverifiedUsers > 0} href="/socialworker#verifications" />
          <StatCard label={t("Total Cases")} value={totalCases} icon={<Scale size={18} />} tone="accent" href="/director/cases" />
          <StatCard label={t("Open Cases")} value={openCases} icon={<Scale size={18} />} tone="success" highlight href="/director/cases" />
          <StatCard label={t("Total Users")} value={totalUsers} icon={<Users size={18} />} tone="info" href="/director/users" />
          <StatCard label={t("Active Users")} value={activeUsers} icon={<UserCheck size={18} />} tone="success" href="/director/users" />
        </StatGrid>
      </section>

      <section aria-labelledby="trends">
        <h2 id="trends" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("Trends")}</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ChartCard title={t("Users by role")} description={t("All accounts, by role")}
            empty={!dbOk || roleTotal === 0} emptyTitle={dbOk ? t("No users yet.") : t("Connect database to see users.")}>
            <DonutChart slices={roleSlices} centerLabel={t("users")} unit={t("users")}
              ariaLabel={`${t("Users by role")}: ${roleSlices.map((s) => `${s.label} ${s.value}`).join(", ")}`} />
          </ChartCard>

          <ChartCard title={t("Cases by status")} description={t("Share of all cases, by current status")}
            empty={!dbOk || caseChartTotal === 0} emptyTitle={dbOk ? t("No cases yet.") : t("Connect database to see cases.")}>
            <BarList items={caseItems} ariaLabel={t("Cases by status")} unit={t("cases")} showSwatch />
          </ChartCard>

          <ChartCard title={t("Sign-ups per month")} description={t("New accounts, last 12 months")}
            empty={!dbOk || signupTotal === 0} emptyTitle={dbOk ? t("No sign-ups in the last 12 months.") : t("Connect database to see users.")}>
            <LineChart data={signupData} unit={t("users")} title={t("Sign-ups per month")}
              ariaLabel={`${t("Sign-ups per month")}: ${signupTotal.toLocaleString("en-IN")} ${t("users")} · ${t("New accounts, last 12 months")}`} />
          </ChartCard>

          <ChartCard title={t("SOS alerts by status")} description={t("All alerts raised so far")}
            empty={!dbOk || sosTotal === 0} emptyTitle={dbOk ? t("No SOS alerts yet.") : t("Connect database to see alerts.")}>
            <DonutChart slices={sosSlices} centerLabel={t("alerts")} unit={t("alerts")}
              ariaLabel={`${t("SOS alerts by status")}: ${sosSlices.map((s) => `${s.label} ${s.value}`).join(", ")}`} />
          </ChartCard>
        </div>
      </section>

      <DashboardGrid
        main={
          <>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <QueueCard title="Recent Cases" count={totalCases} href="/director/cases" hrefLabel="All cases"
                empty={{ title: dbOk ? "No cases yet." : "Connect database to see cases.", icon: <Scale size={18} /> }}>
                {recentCases.map((c) => {
                  const community = c.community as unknown as { name: string } | null;
                  const lm = c.litigationMember as unknown as { name: string } | null;
                  return (
                    <QueueRow key={String(c._id)} title={c.caseTitle} meta={`${community?.name ?? "—"} · ${lm ? lm.name : t("Unassigned")}`}
                      trailing={<StatusBadge domain="case" value={c.status} />} />
                  );
                })}
              </QueueCard>

              <QueueCard title="Recent Registrations" count={totalUsers} href="/director/users" hrefLabel="All users"
                empty={{ title: dbOk ? "No users yet." : "Connect database to see users.", icon: <Users size={18} /> }}>
                {recentUsers.map((u) => (
                  <QueueRow key={String(u._id)} title={u.name} meta={u.email}
                    trailing={<Badge tone={u.role === "pending" ? "warning" : "accent"}>{t(ROLE_LABELS[u.role] ?? u.role)}</Badge>} />
                ))}
              </QueueCard>
            </div>

            <QuickActions title="Workspaces" items={[
              { href: "/director",      label: "Director",      icon: <Settings size={18} /> },
              { href: "/hr",            label: "HR",            icon: <UserPlus size={18} /> },
              { href: "/litigation",    label: "Litigation",    icon: <Gavel size={18} /> },
              { href: "/socialworker",  label: "Social Worker", icon: <CircleUserRound size={18} /> },
              { href: "/finance",       label: "Finance",       icon: <TrendingUp size={18} /> },
              { href: "/administrator", label: "Administrator", icon: <Building2 size={18} /> },
            ]} />
          </>
        }
        rail={<TodoWidget userId={session.id} compact />}
      />
    </div>
  );
}
