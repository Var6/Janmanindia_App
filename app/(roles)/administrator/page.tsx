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
import { getServerT } from "@/lib/i18n-server";

export default async function AdministratorDashboard() {
  const session = await getSessionFromCookies();
  if (!session || (session.role !== "administrator" && session.role !== "superadmin")) redirect("/login");
  const t = await getServerT();

  const dbOk = await tryConnectDB();

  const [open, inProgress, fulfilled, byCategory, byDistrict, recent] = dbOk ? await Promise.all([
    LogisticsTicket.countDocuments({ status: "open" }),
    LogisticsTicket.countDocuments({ status: "in_progress" }),
    LogisticsTicket.countDocuments({ status: "fulfilled" }),
    LogisticsTicket.aggregate<{ _id: string; count: number }>([
      { $match: { status: { $in: ["open", "in_progress"] } } },
      { $group: { _id: "$category", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    LogisticsTicket.aggregate<{ _id: string; count: number }>([
      { $match: { status: { $in: ["open", "in_progress"] }, district: { $ne: null } } },
      { $group: { _id: "$district", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 6 },
    ]),
    LogisticsTicket.find({ status: { $in: ["open", "in_progress"] } })
      .sort({ urgency: -1, createdAt: -1 }).limit(5)
      .populate("raisedBy", "name role employeeId")
      .lean(),
  ]) : [0, 0, 0, [], [], []];

  const urgencyTone = (u: string) => (u === "critical" ? "error" : u === "high" ? "warning" : "neutral") as "error" | "warning" | "neutral";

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

      <DashboardGrid
        main={
          <>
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

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <BarCard title={t("Active tickets by category")} rows={byCategory} empty={t("No active tickets.")} color="var(--accent)" />
              <BarCard title={t("Active tickets by district")} rows={byDistrict} empty={t("No district data yet.")} color="var(--success)" />
            </div>
          </>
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

function BarCard({ title, rows, empty, color }: { title: string; rows: { _id: string; count: number }[]; empty: string; color: string }) {
  const max = rows[0]?.count ?? 1;
  return (
    <section className="rounded-[var(--radius-card)] border border-(--border) bg-(--surface) p-4 sm:p-5" style={{ boxShadow: "var(--shadow-sm)" }}>
      <h2 className="text-sm font-bold text-(--text) mb-3">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-xs text-(--muted) text-center py-4">{empty}</p>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((r) => (
            <li key={r._id}>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-(--text) capitalize truncate">{r._id}</span>
                <span className="text-(--muted) font-mono tabular-nums">{r.count}</span>
              </div>
              <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--bg-secondary)" }} role="progressbar" aria-valuenow={r.count} aria-valuemin={0} aria-valuemax={max} aria-label={`${r._id}: ${r.count}`}>
                <div className="h-full rounded-full" style={{ width: `${(r.count / max) * 100}%`, background: color }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
