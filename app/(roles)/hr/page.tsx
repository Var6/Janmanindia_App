import { redirect } from "next/navigation";
import { Bell, Clock, FileWarning, Inbox, IndianRupee, Receipt, UserCheck, UserPlus, Users } from "lucide-react";
import { getSessionFromCookies } from "@/lib/auth";
import { tryConnectDB } from "@/lib/mongoose";
import EodReport from "@/models/EodReport";
import User from "@/models/User";
import Expense from "@/models/Expense";
import Grievance from "@/models/Grievance";
import NoDBBanner from "@/components/shared/NoDBBanner";
import TodoWidget from "@/components/activities/TodoWidget";
import QueriesBox from "@/components/shared/QueriesBox";
import ActivityAssignmentBanner from "@/components/shared/ActivityAssignmentBanner";
import FundsOverview from "@/components/finance/FundsOverview";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import StatGrid from "@/components/dashboard/StatGrid";
import DashboardGrid from "@/components/dashboard/DashboardGrid";
import QueueCard, { QueueRow } from "@/components/dashboard/QueueCard";
import QuickActions from "@/components/dashboard/QuickActions";
import { getServerT } from "@/lib/i18n-server";
import { fmtDate, inr } from "@/lib/format";

export default async function HrDashboard() {
  const session = await getSessionFromCookies();
  if (!session || (session.role !== "hr" && session.role !== "superadmin")) redirect("/login");
  const t = await getServerT();

  const dbOk = await tryConnectDB();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [pendingInvoices, socialWorkers, expensesToVerify, openGrievances] = dbOk
    ? await Promise.all([
        EodReport.find({ invoiceStatus: "pending" }).sort({ createdAt: -1 }).limit(10)
          .populate("submittedBy", "name email").lean(),
        User.find({ role: "socialworker", isActive: true })
          .select("name email socialWorkerProfile lastLoginAt onboardingDocs").lean(),
        Expense.countDocuments({ status: "submitted" }),                                              // /hr/expense-verification
        Grievance.countDocuments({ status: { $in: ["open", "in_review"] }, againstHr: { $ne: true } }), // /api/grievances (HR view)
      ])
    : [[], [], 0, 0] as const;

  // Derive SLA breaches from the same dataset — saves a separate Atlas round-trip.
  const slaBreached = socialWorkers.filter((sw) => (sw.socialWorkerProfile?.slaBreaches ?? 0) > 0);
  // Onboarding files still missing (PAN, Aadhaar or bank account) — the HR follow-up list.
  const incompleteDocs = socialWorkers.filter((sw) => {
    const d = sw.onboardingDocs;
    return !d?.panUrl || !d?.aadharUrl || !d?.bankAccount?.accountNumber;
  });

  return (
    <div className="space-y-6">
      {!dbOk && <NoDBBanner />}

      <PageHeader icon={<Users size={24} />} title={t("HR Dashboard")} subtitle={t("Manage social workers, invoices and attendance")}>
        <Button variant="outline" href="/hr/attendance" leftIcon={<Clock size={16} />}>{t("Attendance")}</Button>
        <Button href="/hr/onboarding" leftIcon={<UserPlus size={16} />}>{t("Onboard Social Worker")}</Button>
      </PageHeader>

      <ActivityAssignmentBanner currentUserId={session.id} />

      <section aria-labelledby="awaiting-you">
        <h2 id="awaiting-you" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("Awaiting you")}</h2>
        <StatGrid cols={6}>
          <StatCard label={t("Pending invoices")} value={pendingInvoices.length} icon={<Receipt size={18} />} tone="warning" highlight={pendingInvoices.length > 0} href="/hr/invoices" />
          <StatCard label={t("Expenses to verify")} value={expensesToVerify} icon={<IndianRupee size={18} />} tone="warning" highlight={expensesToVerify > 0} href="/hr/expense-verification" />
          <StatCard label={t("Grievances")} value={openGrievances} icon={<Inbox size={18} />} tone="error" highlight={openGrievances > 0} href="/hr/grievances" />
          <StatCard label={t("Incomplete docs")} value={incompleteDocs.length} icon={<FileWarning size={18} />} tone="info" highlight={incompleteDocs.length > 0} href="/hr/onboarding" />
          <StatCard label={t("SLA breaches")} value={slaBreached.length} icon={<Clock size={18} />} tone={slaBreached.length > 0 ? "error" : "success"} highlight={slaBreached.length > 0} />
          <StatCard label={t("Active social workers")} value={socialWorkers.length} icon={<UserCheck size={18} />} tone="success" href="/hr/attendance" />
        </StatGrid>
      </section>

      <DashboardGrid
        main={
          <>
            <QueueCard title="Pending Invoices" count={pendingInvoices.length} tone="warning" href="/hr/invoices"
              empty={{ title: dbOk ? "No pending invoices." : "Connect database to see invoices.", icon: <Receipt size={18} /> }}>
              {pendingInvoices.slice(0, 5).map((report) => {
                const sw = report.submittedBy as unknown as { name: string; email: string } | null;
                const total = report.expenses.reduce((s, e) => s + e.amount, 0);
                return (
                  <QueueRow key={String(report._id)} title={sw?.name ?? "—"}
                    meta={`${fmtDate(report.date, { day: "numeric", month: "short", year: "numeric" })} · ${report.hoursWorked}h · ${inr(total)}`}
                    trailing={
                      <div className="flex gap-1.5">
                        <form action={`/api/hr/invoice/${report._id}/approve`} method="POST"><Button type="submit" size="sm" variant="secondary">{t("Approve")}</Button></form>
                        <form action={`/api/hr/invoice/${report._id}/reject`} method="POST"><Button type="submit" size="sm" variant="dangerSoft">{t("Reject")}</Button></form>
                      </div>
                    } />
                );
              })}
            </QueueCard>

            {slaBreached.length > 0 && (
              <QueueCard title="SLA Breach Monitor" count={slaBreached.length} tone="error" empty={{ title: "No SLA breaches." }}>
                {slaBreached.map((sw) => (
                  <QueueRow key={String(sw._id)} title={sw.name} meta={sw.email}
                    trailing={<Badge tone="error">{sw.socialWorkerProfile?.slaBreaches ?? 0} {t("breaches")}</Badge>} />
                ))}
              </QueueCard>
            )}

            <QueueCard title="Social Workers" count={socialWorkers.length} href="/hr/attendance" hrefLabel="Attendance"
              empty={{ title: dbOk ? "No social workers found." : "Connect database to see workers.", icon: <Users size={18} /> }}>
              {socialWorkers.slice(0, 5).map((sw) => {
                const lastLogin = sw.lastLoginAt ? new Date(sw.lastLoginAt) : null;
                const isActiveToday = !!lastLogin && lastLogin >= today;
                return (
                  <QueueRow key={String(sw._id)} title={sw.name} meta={sw.email}
                    trailing={<Badge tone={isActiveToday ? "success" : "error"} dot>{isActiveToday ? t("Active today") : t("Absent")}</Badge>} />
                );
              })}
            </QueueCard>
          </>
        }
        rail={
          <>
            <TodoWidget userId={session.id} compact />
            <QueriesBox currentUserId={session.id} currentUserRole={session.role} compact />
            <FundsOverview compact />
          </>
        }
      />

      <QuickActions items={[
        { href: "/hr/onboarding",           label: "Onboard Social Worker", icon: <UserPlus size={18} /> },
        { href: "/hr/invoices",             label: "Review Invoices",       icon: <Receipt size={18} /> },
        { href: "/hr/attendance",           label: "Mark Attendance",       icon: <Clock size={18} /> },
        { href: "/hr/expense-verification", label: "Expense Verification",  icon: <IndianRupee size={18} /> },
        { href: "/hr/grievances",           label: "Grievance Inbox",       icon: <Inbox size={18} /> },
        { href: "/hr/helplines",            label: "Helplines",             icon: <Bell size={18} /> },
      ]} />
    </div>
  );
}
