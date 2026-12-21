import { redirect } from "next/navigation";
import { Bell, Clock, FileWarning, Inbox, IndianRupee, Receipt, UserCheck, UserPlus, Users } from "lucide-react";
import { getSessionFromCookies } from "@/lib/auth";
import { tryConnectDB } from "@/lib/mongoose";
import EodReport from "@/models/EodReport";
import User from "@/models/User";
import Expense from "@/models/Expense";
import Grievance from "@/models/Grievance";
import Attendance from "@/models/Attendance";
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
import ChartCard from "@/components/charts/ChartCard";
import DonutChart from "@/components/charts/DonutChart";
import BarList from "@/components/charts/BarList";
import ColumnChart from "@/components/charts/ColumnChart";
import { TONE_MARK } from "@/components/charts/scale";
import { labelFor, toneFor } from "@/lib/status-tones";
import { getServerT } from "@/lib/i18n-server";
import { fmtDate, inr } from "@/lib/format";

const DAY_MS = 86400000;
const WEEK_MS = 7 * DAY_MS;
// Stage order for the charts — the full flow, so an empty stage still shows as 0.
const EXPENSE_STAGES   = ["submitted", "hr_verified", "director_approved", "paid", "rejected"] as const;
const INVOICE_STAGES   = ["pending", "hr_verified", "approved", "rejected"] as const;
const GRIEVANCE_STAGES = ["open", "in_review", "responded", "closed"] as const;

export default async function HrDashboard() {
  const session = await getSessionFromCookies();
  if (!session || (session.role !== "hr" && session.role !== "superadmin")) redirect("/login");
  const t = await getServerT();

  const dbOk = await tryConnectDB();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  // Eight 7-day buckets ending today (attendance dates are stored at midnight).
  const attStart = new Date(today.getTime() - 55 * DAY_MS);

  const [pendingInvoices, socialWorkers, expensesToVerify, openGrievances, expByStatus, invByStatus, grvByStatus, attByWeek] = dbOk
    ? await Promise.all([
        EodReport.find({ invoiceStatus: "pending" }).sort({ createdAt: -1 }).limit(10)
          .populate("submittedBy", "name email").lean(),
        User.find({ role: "socialworker", isActive: true })
          .select("name email socialWorkerProfile lastLoginAt onboardingDocs").lean(),
        Expense.countDocuments({ status: "submitted" }),                                              // /hr/expense-verification
        Grievance.countDocuments({ status: { $in: ["open", "in_review"] }, againstHr: { $ne: true } }), // /api/grievances (HR view)
        // ── Trends (read-only aggregations over the same sets the tiles count) ──
        Expense.aggregate<{ _id: string; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
        EodReport.aggregate<{ _id: string; n: number }>([{ $group: { _id: "$invoiceStatus", n: { $sum: 1 } } }]),
        Grievance.aggregate<{ _id: string; n: number }>([
          { $match: { againstHr: { $ne: true } } }, { $group: { _id: "$status", n: { $sum: 1 } } },
        ]),
        Attendance.aggregate<{ _id: number; n: number }>([
          { $match: { date: { $gte: attStart }, status: { $in: ["present", "late", "half-day"] } } },
          { $project: { wk: { $floor: { $divide: [{ $subtract: ["$date", attStart] }, WEEK_MS] } } } },
          { $group: { _id: "$wk", n: { $sum: 1 } } },
        ]),
      ])
    : [[], [], 0, 0, [], [], [], []] as const;

  // ── Trends data ──
  const countOf = (rows: readonly { _id: string; n: number }[], k: string) => rows.find((r) => r._id === k)?.n ?? 0;
  // Pending invoices: the queue list is capped at 10 rows, so the tile counts the whole set.
  const pendingInvoiceCount = countOf(invByStatus, "pending");
  const expenseSlices = EXPENSE_STAGES.map((st) => ({
    key: st, label: t(labelFor("expense", st)), value: countOf(expByStatus, st), color: TONE_MARK[toneFor("expense", st)],
    href: st === "submitted" ? "/hr/expense-verification" : undefined,
  }));
  const expenseTotal = expByStatus.reduce((a, b) => a + b.n, 0);
  const invoiceItems = INVOICE_STAGES.map((st) => ({
    key: st, label: t(labelFor("eodInvoice", st)), value: countOf(invByStatus, st), color: TONE_MARK[toneFor("eodInvoice", st)],
    href: st === "pending" ? "/hr/invoices" : undefined,
  }));
  const invoiceTotal = invByStatus.reduce((a, b) => a + b.n, 0);
  const grievanceSlices = GRIEVANCE_STAGES.map((st) => ({
    key: st, label: t(labelFor("grievance", st)), value: countOf(grvByStatus, st), color: TONE_MARK[toneFor("grievance", st)],
    href: st === "open" || st === "in_review" ? "/hr/grievances" : undefined,
  }));
  const grievanceTotal = grvByStatus.reduce((a, b) => a + b.n, 0);
  const fmtDay = (d: Date) => fmtDate(d, { day: "numeric", month: "short" });
  const weekData = Array.from({ length: 8 }, (_, i) => {
    const from = new Date(attStart.getTime() + i * WEEK_MS), to = new Date(from.getTime() + 6 * DAY_MS);
    return { key: `w${i}`, label: fmtDay(from), name: `${fmtDay(from)} – ${fmtDay(to)}`, value: attByWeek.find((w) => w._id === i)?.n ?? 0 };
  });
  const attTotal = weekData.reduce((a, d) => a + d.value, 0);
  const legend = (rows: { label: string; value: number }[]) => rows.map((r) => `${r.label} ${r.value}`).join(", ");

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
          <StatCard label={t("Pending invoices")} value={pendingInvoiceCount} icon={<Receipt size={18} />} tone="warning" highlight={pendingInvoiceCount > 0} href="/hr/invoices" />
          <StatCard label={t("Expenses to verify")} value={expensesToVerify} icon={<IndianRupee size={18} />} tone="warning" highlight={expensesToVerify > 0} href="/hr/expense-verification" />
          <StatCard label={t("Grievances")} value={openGrievances} icon={<Inbox size={18} />} tone="error" highlight={openGrievances > 0} href="/hr/grievances" />
          <StatCard label={t("Incomplete docs")} value={incompleteDocs.length} icon={<FileWarning size={18} />} tone="info" highlight={incompleteDocs.length > 0} href="/hr/onboarding" />
          <StatCard label={t("SLA breaches")} value={slaBreached.length} icon={<Clock size={18} />} tone={slaBreached.length > 0 ? "error" : "success"} highlight={slaBreached.length > 0} />
          <StatCard label={t("Active social workers")} value={socialWorkers.length} icon={<UserCheck size={18} />} tone="success" href="/hr/attendance" />
        </StatGrid>
      </section>

      <section aria-labelledby="trends">
        <h2 id="trends" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("Trends")}</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ChartCard title={t("Expenses by stage")} description={t("Every expense request, by where it sits in the approval flow")}
            empty={!dbOk || expenseTotal === 0} emptyTitle={dbOk ? t("No expenses submitted yet.") : t("Connect database to see expenses.")}>
            <DonutChart slices={expenseSlices} centerLabel={t("expenses")} unit={t("expenses")}
              ariaLabel={`${t("Expenses by stage")}: ${legend(expenseSlices)}`} />
          </ChartCard>

          <ChartCard title={t("Daily-report invoices")} description={t("By approval stage")}
            action={<Button variant="link" href="/hr/invoices">{t("View all")}</Button>}
            empty={!dbOk || invoiceTotal === 0} emptyTitle={dbOk ? t("No invoices yet.") : t("Connect database to see invoices.")}>
            <BarList items={invoiceItems} ariaLabel={`${t("Daily-report invoices")}: ${legend(invoiceItems)}`} unit={t("invoices")} showSwatch />
          </ChartCard>

          <ChartCard title={t("Grievances by stage")} description={t("Staff grievances handled by HR")}
            empty={!dbOk || grievanceTotal === 0} emptyTitle={dbOk ? t("No grievances yet.") : t("Connect database to see grievances.")}>
            <DonutChart slices={grievanceSlices} centerLabel={t("grievances")} unit={t("grievances")}
              ariaLabel={`${t("Grievances by stage")}: ${legend(grievanceSlices)}`} />
          </ChartCard>

          <ChartCard title={t("Attendance · last 8 weeks")} description={t("Present, late and half-day marks per week")}
            action={<Button variant="link" href="/hr/attendance">{t("View all")}</Button>}
            empty={!dbOk || attTotal === 0} emptyTitle={dbOk ? t("No attendance marked in the last 8 weeks.") : t("Connect database to see attendance.")}>
            <ColumnChart data={weekData} unit={t("marks")} title={t("Attendance · last 8 weeks")}
              ariaLabel={`${t("Attendance · last 8 weeks")}: ${attTotal.toLocaleString("en-IN")} ${t("marks")}`} />
          </ChartCard>
        </div>
      </section>

      <DashboardGrid
        main={
          <>
            <QueueCard title="Pending Invoices" count={pendingInvoiceCount} tone="warning" href="/hr/invoices"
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
