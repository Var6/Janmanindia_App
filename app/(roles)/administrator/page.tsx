import { redirect } from "next/navigation";
import { Briefcase, Building2, Calendar, CreditCard, FileText, Inbox, MapPin, RefreshCw, Target, Ticket } from "lucide-react";
import { getSessionFromCookies } from "@/lib/auth";
import { tryConnectDB } from "@/lib/mongoose";
import LogisticsTicket from "@/models/LogisticsTicket";
import NoDBBanner from "@/components/shared/NoDBBanner";
import TodoWidget from "@/components/activities/TodoWidget";
import QueriesBox from "@/components/shared/QueriesBox";
import ActivityAssignmentBanner from "@/components/shared/ActivityAssignmentBanner";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import StatGrid from "@/components/dashboard/StatGrid";
import DashboardGrid from "@/components/dashboard/DashboardGrid";
import QueueCard, { QueueRow } from "@/components/dashboard/QueueCard";
import QuickActions from "@/components/dashboard/QuickActions";
import ChartCard from "@/components/charts/ChartCard";
import DonutChart from "@/components/charts/DonutChart";
import BarList from "@/components/charts/BarList";
import ColumnChart from "@/components/charts/ColumnChart";
import { TONE_MARK } from "@/components/charts/scale";
import { labelFor, toneFor } from "@/lib/status-tones";
import { getServerT } from "@/lib/i18n-server";

const IST = "Asia/Kolkata";
const WEEK_MS = 7 * 86400000;
const WEEKS = 8;
/** Tickets still being worked — the same filter the inbox and the category/district views use. */
const ACTIVE = { status: { $in: ["open", "in_progress"] } };
/** Lifecycle order for the status ring (schema enum order). */
const STATUS_ORDER = ["open", "in_progress", "fulfilled", "rejected", "closed"];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default async function AdministratorDashboard() {
  const session = await getSessionFromCookies();
  if (!session || (session.role !== "administrator" && session.role !== "superadmin")) redirect("/login");
  const t = await getServerT();

  const dbOk = await tryConnectDB();
  const now = new Date();
  // Eight weeks ending now; the last column is the current (partial) week.
  const weeksStart = new Date(now.getTime() - WEEKS * WEEK_MS);

  const [open, inProgress, fulfilled, byCategory, byDistrict, recent, byStatus, byWeek] = dbOk ? await Promise.all([
    LogisticsTicket.countDocuments({ status: "open" }),
    LogisticsTicket.countDocuments({ status: "in_progress" }),
    LogisticsTicket.countDocuments({ status: "fulfilled" }),
    LogisticsTicket.aggregate<{ _id: string; count: number }>([
      { $match: ACTIVE },
      { $group: { _id: "$category", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    // Every district with active tickets — the "Districts active" tile counts
    // this list, so it must not be capped; the chart shows the top 8.
    LogisticsTicket.aggregate<{ _id: string; count: number }>([
      { $match: { ...ACTIVE, district: { $nin: [null, ""] } } },
      { $group: { _id: "$district", count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
    ]),
    LogisticsTicket.find(ACTIVE)
      .sort({ urgency: -1, createdAt: -1 }).limit(5)
      .populate("raisedBy", "name role employeeId")
      .lean(),
    // ── Trends (read-only aggregations) ──
    LogisticsTicket.aggregate<{ _id: string; count: number }>([
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    LogisticsTicket.aggregate<{ _id: number; count: number }>([
      { $match: { createdAt: { $gte: weeksStart } } },
      { $project: { wk: { $floor: { $divide: [{ $subtract: ["$createdAt", weeksStart] }, WEEK_MS] } } } },
      { $group: { _id: "$wk", count: { $sum: 1 } } },
    ]),
  ]) : [0, 0, 0, [], [], [], [], []];

  const urgencyTone = (u: string) => (u === "critical" ? "error" : u === "high" ? "warning" : "neutral") as "error" | "warning" | "neutral";

  // ── Trends data ──
  const ticketTotal = byStatus.reduce((a, b) => a + b.count, 0);
  const statusKeys = [...STATUS_ORDER.filter((s) => byStatus.some((b) => b._id === s)), ...byStatus.map((b) => b._id).filter((s) => !STATUS_ORDER.includes(s))];
  const statusSlices = statusKeys.map((s) => ({
    key: s, label: t(labelFor("ticket", s)), value: byStatus.find((b) => b._id === s)?.count ?? 0,
    color: TONE_MARK[toneFor("ticket", s)], href: `/administrator/tickets?status=${encodeURIComponent(s)}`,
  }));
  const fmtDay = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: IST });
  const weekCounts = new Map<number, number>();
  for (const w of byWeek) { const i = Math.min(WEEKS - 1, Math.max(0, w._id)); weekCounts.set(i, (weekCounts.get(i) ?? 0) + w.count); }
  const weekData = Array.from({ length: WEEKS }, (_, i) => {
    const from = new Date(weeksStart.getTime() + i * WEEK_MS), to = new Date(weeksStart.getTime() + (i + 1) * WEEK_MS - 86400000);
    return { key: `w${i}`, label: fmtDay(from), name: `${fmtDay(from)} – ${fmtDay(to)}`, value: weekCounts.get(i) ?? 0 };
  });
  const weekTotal = weekData.reduce((a, d) => a + d.value, 0);
  const categoryItems = byCategory.map((c) => ({ key: c._id, label: t(cap(c._id)), value: c.count }));
  const districtItems = byDistrict.slice(0, 8).map((d) => ({ key: d._id, label: d._id, value: d.count }));

  return (
    <div className="space-y-6">
      {!dbOk && <NoDBBanner />}

      <PageHeader icon={<Building2 size={24} />} title={t("Administrator — Operations")} subtitle={t("Office logistics, supplies, transport, and district operations.")}>
        <Button variant="outline" href="/administrator/calendar" leftIcon={<Calendar size={16} />}>{t("Team Calendar")}</Button>
        <Button href="/administrator/tickets" leftIcon={<Inbox size={16} />}>{t("Ticket Inbox")}</Button>
      </PageHeader>

      <ActivityAssignmentBanner currentUserId={session.id} />

      <section aria-labelledby="awaiting-you">
        <h2 id="awaiting-you" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("Awaiting you")}</h2>
        <StatGrid cols={4}>
          <StatCard label={t("Open tickets")} value={open} icon={<Ticket size={18} />} tone="warning" highlight={open > 0} href="/administrator/tickets?status=open" />
          <StatCard label={t("In progress")} value={inProgress} icon={<RefreshCw size={18} />} tone="info" href="/administrator/tickets?status=in_progress" />
          <StatCard label={t("Fulfilled (total)")} value={fulfilled} icon={<Inbox size={18} />} tone="success" href="/administrator/tickets?status=fulfilled" />
          <StatCard label={t("Districts active")} value={byDistrict.length} icon={<MapPin size={18} />} tone="accent" href="/administrator/offices" />
        </StatGrid>
      </section>

      <section aria-labelledby="trends">
        <h2 id="trends" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("Trends")}</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ChartCard title={t("Tickets by status")} description={t("All tickets, by current status")}
            empty={!dbOk || ticketTotal === 0} emptyTitle={dbOk ? t("No tickets yet.") : t("Connect database to see tickets.")}>
            <DonutChart slices={statusSlices} centerLabel={t("tickets")} unit={t("tickets")}
              ariaLabel={`${t("Tickets by status")}: ${statusSlices.map((s) => `${s.label} ${s.value}`).join(", ")}`} />
          </ChartCard>

          <ChartCard title={t("Tickets opened per week")} description={t("Last 8 weeks")}
            empty={!dbOk || weekTotal === 0} emptyTitle={dbOk ? t("No tickets opened in the last 8 weeks.") : t("Connect database to see tickets.")}>
            <ColumnChart data={weekData} unit={t("tickets")} title={t("Tickets opened per week")}
              ariaLabel={`${t("Tickets opened per week")}: ${weekTotal.toLocaleString("en-IN")} ${t("tickets")} · ${t("Last 8 weeks")}`} />
          </ChartCard>

          <ChartCard title={t("Active tickets by category")} description={t("Open and in-progress tickets")}
            empty={!dbOk || categoryItems.length === 0} emptyTitle={dbOk ? t("No active tickets.") : t("Connect database to see tickets.")}>
            <BarList items={categoryItems} ariaLabel={t("Active tickets by category")} unit={t("tickets")} />
          </ChartCard>

          <ChartCard title={t("Active tickets by district")} description={t("Top 8 districts")}
            empty={!dbOk || districtItems.length === 0} emptyTitle={dbOk ? t("No district data yet.") : t("Connect database to see tickets.")}>
            <BarList items={districtItems} ariaLabel={t("Active tickets by district")} unit={t("tickets")} />
          </ChartCard>
        </div>
      </section>

      <DashboardGrid
        main={
          <QueueCard title="Most urgent open tickets" count={recent.length} tone="warning" href="/administrator/tickets" hrefLabel="Inbox"
            empty={{ title: dbOk ? "Inbox clear — no open tickets." : "Connect DB to view.", icon: <Ticket size={18} /> }}>
            {recent.map((tk) => {
              const rb = tk.raisedBy as unknown as { name: string; role: string; employeeId?: string } | null;
              return (
                <QueueRow key={String(tk._id)} href="/administrator/tickets" title={tk.title}
                  meta={`${rb?.name ?? "—"}${rb?.employeeId ? ` (${rb.employeeId})` : ""}${tk.district ? ` · ${tk.district}` : ""} · ${tk.category}`}
                  trailing={<Badge tone={urgencyTone(tk.urgency)}>{t(tk.urgency)}</Badge>} />
              );
            })}
          </QueueCard>
        }
        rail={
          <>
            <TodoWidget userId={session.id} compact />
            <QueriesBox currentUserId={session.id} currentUserRole={session.role} compact />
          </>
        }
      />

      <QuickActions items={[
        { href: "/administrator/assign",  label: "Assign Tasks",  icon: <RefreshCw size={18} /> },
        { href: "/administrator/offices", label: "Offices",       icon: <Building2 size={18} /> },
        { href: "/logistics",             label: "Logistics",     icon: <Briefcase size={18} /> },
        { href: "/expenditure",           label: "Expenditure",   icon: <CreditCard size={18} /> },
        { href: "/activities",            label: "Activities",    icon: <Target size={18} /> },
        { href: "/reports",               label: "Reports",       icon: <FileText size={18} /> },
      ]} />
    </div>
  );
}
