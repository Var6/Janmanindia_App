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
import { ROLE_LABELS } from "@/lib/roles";
import { getServerT } from "@/lib/i18n-server";

export default async function SuperAdminDashboard() {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "superadmin") redirect("/login");
  const t = await getServerT();

  const dbOk = await tryConnectDB();

  const [
    totalCases, openCases, totalUsers, activeUsers,
    pendingInvoices, openSos, unverifiedUsers, pendingRoles, roleBreakdown,
    recentCases, recentUsers,
  ] = dbOk
    ? await Promise.all([
        Case.countDocuments({ isPrivate: { $ne: true } }),
        Case.countDocuments({ status: "Open", isPrivate: { $ne: true } }),
        User.countDocuments({}),
        User.countDocuments({ isActive: true }),
        EodReport.countDocuments({ invoiceStatus: "pending" }),
        SosAlert.countDocuments({ status: "open" }),
        User.countDocuments({ "communityProfile.verificationStatus": "pending" }),
        User.countDocuments({ role: "pending" }),   // sign-ups still waiting for a role
        User.aggregate<{ _id: string; count: number }>([
          { $group: { _id: "$role", count: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ]),
        Case.find({ isPrivate: { $ne: true } }).sort({ createdAt: -1 }).limit(5)
          .populate("community", "name").populate("litigationMember", "name").lean(),
        User.find({}).sort({ createdAt: -1 }).limit(5)
          .select("name email role isActive createdAt").lean(),
      ])
    : [0, 0, 0, 0, 0, 0, 0, 0, [] as { _id: string; count: number }[], [], []] as const;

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

      <DashboardGrid
        main={
          <>
            {roleBreakdown.length > 0 && (
              <section className="rounded-[var(--radius-card)] border border-(--border) bg-(--surface) p-4 sm:p-5" style={{ boxShadow: "var(--shadow-sm)" }}>
                <h2 className="text-sm font-bold text-(--text) mb-3">{t("Users by Role")}</h2>
                <div className="flex flex-wrap gap-2">
                  {roleBreakdown.map((rb) => (
                    <span key={rb._id} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-(--border) text-sm">
                      <span className="text-(--text)">{t(ROLE_LABELS[rb._id] ?? rb._id)}</span>
                      <span className="font-bold tabular-nums" style={{ color: "var(--accent)" }}>{rb.count}</span>
                    </span>
                  ))}
                </div>
              </section>
            )}

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <QueueCard title="Recent Cases" count={recentCases.length} href="/director/cases" hrefLabel="All cases"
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

              <QueueCard title="Recent Registrations" count={recentUsers.length} href="/director/users" hrefLabel="All users"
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
