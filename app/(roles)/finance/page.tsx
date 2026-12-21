import { redirect } from "next/navigation";
import { CreditCard, FolderOpen, IndianRupee, Receipt, Wallet } from "lucide-react";
import { getServerT } from "@/lib/i18n-server";
import { getSessionFromCookies } from "@/lib/auth";
import { tryConnectDB } from "@/lib/mongoose";
import Project from "@/models/Project";
import Expense from "@/models/Expense";
import EodReport from "@/models/EodReport";
import ExpenseClaim from "@/models/ExpenseClaim";
import "@/models/Case"; // register schema for populate (case-scoped expenses)
import "@/models/User"; // register schema for populate
import NoDBBanner from "@/components/shared/NoDBBanner";
import TodoWidget from "@/components/activities/TodoWidget";
import FinancePayQueue from "@/components/finance/FinancePayQueue";
import FundsOverview from "@/components/finance/FundsOverview";
import QueriesBox from "@/components/shared/QueriesBox";
import ActivityAssignmentBanner from "@/components/shared/ActivityAssignmentBanner";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import Button from "@/components/ui/Button";
import Alert from "@/components/ui/Alert";
import { StatusBadge } from "@/components/ui/Badge";
import StatGrid from "@/components/dashboard/StatGrid";
import DashboardGrid from "@/components/dashboard/DashboardGrid";
import QueueCard, { QueueRow } from "@/components/dashboard/QueueCard";
import ChartCard from "@/components/charts/ChartCard";
import DonutChart from "@/components/charts/DonutChart";
import LineChart from "@/components/charts/LineChart";
import BarList from "@/components/charts/BarList";
import { SERIES_COLORS, TONE_MARK } from "@/components/charts/scale";
import { labelFor, toneFor } from "@/lib/status-tones";
import { fmtDate, inr } from "@/lib/format";

const CATEGORY_LABEL: Record<string, string> = {
  admin: "Admin / Office", training: "Training", exploration: "Exploration",
  staff: "Staff Cost", travel: "Travel", legal: "Legal / Court", other: "Other",
};
const IST = "Asia/Kolkata";
const IST_OFFSET_MS = 5.5 * 3600000;
// Stage order for the charts — the full flow, so an empty stage still shows as 0.
const EXPENSE_STAGES = ["submitted", "hr_verified", "director_approved", "paid", "rejected"] as const;
const CLAIM_STAGES   = ["submitted", "approved", "paid", "rejected"] as const;

export default async function FinanceDashboard() {
  const session = await getSessionFromCookies();
  if (!session || (session.role !== "finance" && session.role !== "superadmin" && session.role !== "director")) {
    redirect("/login");
  }
  const t = await getServerT();

  const dbOk = await tryConnectDB();
  if (!dbOk) return <div className="space-y-6"><NoDBBanner /></div>;

  // Twelve calendar months ending this month, in IST (the team's clock).
  const now = new Date();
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

  const [projects, paidAll, paidExpenses, pendingPay, eodApproved, claimsToPay, paidByMonth, pipelineByStatus, claimsByStatus] = await Promise.all([
    Project.find({}).sort({ createdAt: -1 }).lean(),
    // Every paid expense with its scope — case & activity bills included, so
    // finance sees ALL money, not just project-line spend.
    Expense.find({ status: "paid" }).select("project case activity amount category").lean(),
    Expense.find({ status: "paid" })
      .sort({ updatedAt: -1 })
      .limit(20)
      .populate("project", "code name")
      .populate("case", "caseNumber caseTitle")
      .populate("activity", "title")
      .populate("submittedBy", "name email role")
      .populate("payment.by", "name")
      .lean(),
    Expense.find({ status: "director_approved" })
      .sort({ submittedAt: 1 })
      .populate("project", "code name")
      .populate("case", "caseNumber caseTitle")
      .populate("activity", "title")
      .populate("submittedBy", "name email role")
      .populate("hrVerification.by", "name")
      .populate("directorApproval.by", "name")
      .lean(),
    EodReport.find({ invoiceStatus: "approved" })
      .sort({ updatedAt: -1 })
      .limit(10)
      .populate("submittedBy", "name email role")
      .lean(),
    ExpenseClaim.countDocuments({ status: "approved" }),   // /expenditure — approved claims awaiting payment
    // ── Trends (read-only aggregations) ──
    Expense.aggregate<{ _id: { y: number; m: number }; amt: number }>([
      { $match: { status: "paid" } },
      { $addFields: { _d: { $ifNull: ["$payment.at", "$updatedAt"] } } },
      { $match: { _d: { $gte: monthsStart } } },
      { $group: { _id: { y: { $year: { date: "$_d", timezone: IST } }, m: { $month: { date: "$_d", timezone: IST } } }, amt: { $sum: "$amount" } } },
    ]),
    Expense.aggregate<{ _id: string; n: number; amt: number }>([
      { $group: { _id: "$status", n: { $sum: 1 }, amt: { $sum: "$amount" } } },
    ]),
    ExpenseClaim.aggregate<{ _id: string; n: number; amt: number }>([
      { $group: { _id: "$status", n: { $sum: 1 }, amt: { $sum: "$totalAmount" } } },
    ]),
  ]);

  // Per-project: total / spent / remaining + breakdown by category.
  // Case bills roll into their case's project; case/activity bills with no
  // project land in an explicit "unallocated" bucket so nothing disappears.
  type Cat = string;
  const caseIds = [...new Set(paidAll.filter((e) => !e.project && e.case).map((e) => String(e.case)))];
  const caseProject = new Map<string, string>();
  if (caseIds.length > 0) {
    const CaseModel = (await import("@/models/Case")).default;
    const kases = await CaseModel.find({ _id: { $in: caseIds } }).select("project").lean();
    for (const k of kases) if (k.project) caseProject.set(String(k._id), String(k.project));
  }
  const spentByProject = new Map<string, number>();
  const breakdownByProject = new Map<string, Record<Cat, number>>();
  let unallocated = 0;
  const unallocatedByCat: Record<string, number> = {};
  for (const e of paidAll) {
    const pid = e.project ? String(e.project) : (e.case ? caseProject.get(String(e.case)) : undefined);
    const cat = String(e.category ?? "other");
    const amt = e.amount ?? 0;
    if (!pid) {
      unallocated += amt;
      unallocatedByCat[cat] = (unallocatedByCat[cat] ?? 0) + amt;
      continue;
    }
    spentByProject.set(pid, (spentByProject.get(pid) ?? 0) + amt);
    const map = breakdownByProject.get(pid) ?? {};
    map[cat] = (map[cat] ?? 0) + amt;
    breakdownByProject.set(pid, map);
  }

  // Org-wide spent (category share below). Budget / remaining now come from FundsOverview (GET /api/projects).
  const totalSpent  = [...spentByProject.values()].reduce((s, v) => s + v, 0) + unallocated;

  // Org-wide category mix
  const orgCategory: Record<string, number> = { ...unallocatedByCat };
  for (const map of breakdownByProject.values()) {
    for (const [k, v] of Object.entries(map)) orgCategory[k] = (orgCategory[k] ?? 0) + (v as number);
  }

  // Pending-pay queue (director_approved) — finance can mark them paid here
  const pendingPayItems = pendingPay.map(x => JSON.parse(JSON.stringify(x))) as Parameters<typeof FinancePayQueue>[0]["items"];

  const activeProjects = projects.filter((p) => p.status === "active").length;

  // ── Trends data ──
  // Category share: the same orgCategory map (every paid expense, all scopes) that the
  // per-project cards roll up — top five categories, the tail folded into "Other".
  const catSorted = Object.entries(orgCategory).sort((a, b) => b[1] - a[1]);
  const catHead = catSorted.slice(0, 5), catTail = catSorted.slice(5);
  const tailSum = catTail.reduce((a, [, v]) => a + v, 0);
  const categorySlices = [
    ...catHead.map(([cat, amt], i) => ({ key: cat, label: t(CATEGORY_LABEL[cat] ?? cat), value: amt, color: SERIES_COLORS[i] })),
    ...(tailSum > 0 ? [{ key: "_tail", label: t("Other"), value: tailSum, color: SERIES_COLORS[5] }] : []),
  ];
  const monthData = months.map((mo) => ({
    key: `${mo.y}-${mo.m}`, label: mo.label, name: mo.name,
    value: paidByMonth.find((b) => b._id.y === mo.y && b._id.m === mo.m)?.amt ?? 0,
  }));
  const monthTotal = monthData.reduce((a, d) => a + d.value, 0);
  const stageOf = (rows: { _id: string; n: number; amt: number }[], k: string) => rows.find((r) => r._id === k) ?? { n: 0, amt: 0 };
  // Count per stage drives the bar; the rupee amount waiting there rides along in the label.
  const pipelineItems = EXPENSE_STAGES.map((st) => {
    const { n, amt } = stageOf(pipelineByStatus, st);
    const name = t(labelFor("expense", st));
    return {
      key: st, text: `${name} · ${inr(amt)}`, value: n, color: TONE_MARK[toneFor("expense", st)],
      label: <>{name} <span className="text-(--muted) tabular-nums">· {inr(amt)}</span></>,
      href: st === "director_approved" ? "/finance/expenses" : undefined,
    };
  });
  const pipelineTotal = pipelineByStatus.reduce((a, b) => a + b.n, 0);
  const claimSlices = CLAIM_STAGES.map((st) => ({
    key: st, label: t(labelFor("claim", st)), value: stageOf(claimsByStatus, st).n, color: TONE_MARK[toneFor("claim", st)],
    href: st === "approved" ? "/expenditure" : undefined,
  }));
  const claimTotal = claimsByStatus.reduce((a, b) => a + b.n, 0);
  const legend = (rows: { text?: string; label: unknown; value: number }[]) =>
    rows.map((r) => `${r.text ?? String(r.label)} ${r.value.toLocaleString("en-IN")}`).join(", ");

  return (
    <div className="space-y-6">
      <PageHeader icon={<Wallet size={24} />} title={t("Finance Dashboard")} subtitle={t("Project budgets, allocation tracking, and the expense ledger.")}>
        <Button variant="outline" href="/finance/salaries" leftIcon={<CreditCard size={16} />}>{t("Salaries")}</Button>
        <Button href="/finance/expenses" leftIcon={<IndianRupee size={16} />}>{t("Expenses")}</Button>
      </PageHeader>

      <ActivityAssignmentBanner currentUserId={session.id} />

      <section aria-labelledby="awaiting-you">
        <h2 id="awaiting-you" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("Awaiting you")}</h2>
        <StatGrid cols={3}>
          <StatCard label={t("To pay")} value={pendingPayItems.length} icon={<IndianRupee size={18} />} tone="warning" highlight={pendingPayItems.length > 0} href="/finance/expenses" hint={t("Director-approved expenses")} />
          <StatCard label={t("Claims to pay")} value={claimsToPay} icon={<Receipt size={18} />} tone="warning" highlight={claimsToPay > 0} href="/expenditure" hint={t("Approved expenditure claims")} />
          <StatCard label={t("Active Projects")} value={activeProjects} icon={<FolderOpen size={18} />} tone="success" />
        </StatGrid>
      </section>

      <section aria-labelledby="trends">
        <h2 id="trends" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("Trends")}</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ChartCard title={t("Spend by category")} description={<>{t("Paid expenses, all scopes")} · <span className="tabular-nums">{inr(totalSpent)}</span></>}
            empty={totalSpent === 0} emptyTitle={t("No expenses paid yet.")}>
            <DonutChart slices={categorySlices} centerLabel={t("paid (₹)")}
              ariaLabel={`${t("Spend by category")}: ${categorySlices.map((c) => `${c.label} ${inr(c.value)}`).join(", ")}`} />
          </ChartCard>

          <ChartCard title={t("Paid per month")} description={t("Last 12 months, by payment date (₹)")}
            empty={monthTotal === 0} emptyTitle={t("No expenses paid in the last 12 months.")}>
            <LineChart data={monthData} title={t("Paid per month")}
              ariaLabel={`${t("Paid per month")}: ${inr(monthTotal)} · ${t("Last 12 months, by payment date (₹)")}`} />
          </ChartCard>

          <ChartCard title={t("Expense pipeline")} description={t("Requests at each stage, with the amount waiting there")}
            action={<Button variant="link" href="/finance/expenses">{t("View all")}</Button>}
            empty={pipelineTotal === 0} emptyTitle={t("No expenses submitted yet.")}>
            <BarList items={pipelineItems} ariaLabel={`${t("Expense pipeline")}: ${legend(pipelineItems)}`} unit={t("requests")} showSwatch />
          </ChartCard>

          <ChartCard title={t("Claims by status")} description={t("Expenditure claims, all time")}
            action={<Button variant="link" href="/expenditure">{t("View all")}</Button>}
            empty={claimTotal === 0} emptyTitle={t("No claims yet.")}>
            <DonutChart slices={claimSlices} centerLabel={t("claims")} unit={t("claims")}
              ariaLabel={`${t("Claims by status")}: ${legend(claimSlices)}`} />
          </ChartCard>
        </div>
      </section>

      <DashboardGrid
        main={
          <>
            {/* Fund KPIs come from GET /api/projects — one source of truth for budget / spent / owed / remaining. */}
            <FundsOverview />

            {/* Pending payment — finance can mark paid */}
            <FinancePayQueue items={pendingPayItems} />

            <section aria-labelledby="per-project">
              <h2 id="per-project" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("Per-project budgets")}</h2>
              {projects.length === 0 ? (
                <div className="py-10 text-center rounded-[var(--radius-card)] border border-dashed" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                  <p className="text-sm text-(--muted)">{t("No projects yet — superadmin can create them.")}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {projects.map(p => {
                    const spent = spentByProject.get(String(p._id)) ?? 0;
                    const remaining = Math.max(0, (p.totalBudget ?? 0) - spent);
                    const pct = (p.totalBudget ?? 0) > 0 ? Math.min(100, Math.round((spent / p.totalBudget) * 100)) : 0;
                    const overrun = spent > (p.totalBudget ?? 0) && (p.totalBudget ?? 0) > 0;
                    const cats = breakdownByProject.get(String(p._id)) ?? {};
                    return (
                      <div key={String(p._id)} className="rounded-[var(--radius-card)] border p-4 sm:p-5 space-y-3"
                        style={{ background: "var(--surface)", borderColor: "var(--border)", boxShadow: "var(--shadow-sm)" }}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2 flex-wrap min-w-0">
                            <span className="text-[12px] font-mono font-bold px-1.5 py-0.5 rounded" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>{p.code}</span>
                            <p className="text-base font-bold text-(--text) truncate">{p.name}</p>
                          </div>
                          <StatusBadge domain="project" value={p.status ?? "active"} />
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <Stat label={t("Total")}     value={inr(p.totalBudget ?? 0)} />
                          <Stat label={t("Spent")}     value={inr(spent)}     color={overrun ? "var(--error-text)" : "var(--text)"} />
                          <Stat label={t("Remaining")} value={inr(remaining)} color="var(--success-text)" />
                        </div>

                        <div className="rounded-full h-1.5 overflow-hidden" style={{ background: "var(--bg-secondary)" }} role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${p.code}: ${pct}%`}>
                          <div className="h-full" style={{ width: `${pct}%`, background: overrun ? "var(--error)" : "var(--accent)" }} />
                        </div>

                        {Object.keys(cats).length > 0 && (
                          <div className="space-y-1">
                            <p className="text-[11px] uppercase font-semibold tracking-wide text-(--muted)">{t("By category")}</p>
                            <ul className="space-y-1">
                              {Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([cat, amt]) => (
                                <li key={cat} className="flex items-center justify-between text-xs text-(--text)">
                                  <span>{CATEGORY_LABEL[cat] ?? cat}</span>
                                  <span className="font-medium tabular-nums">{inr(amt as number)}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {unallocated > 0 && (
              <Alert tone="warning" title={<>{t("Case & activity bills (no project)")} · <span className="tabular-nums">{inr(unallocated)}</span></>}>
                {t("Paid bills on cases/activities that aren't linked to a project. Link the case to a project so this money draws from the right budget.")}
              </Alert>
            )}

            <QueueCard title="Recent paid expenses (ledger)" count={paidExpenses.length} href="/finance/expenses" empty={{ title: "No expenses paid yet." }}>
              {paidExpenses.slice(0, 10).map(x => {
                const proj = (x.project as unknown as { code?: string; name?: string } | null);
                const kase = (x.case as unknown as { caseNumber?: string } | null);
                const act  = (x.activity as unknown as { title?: string } | null);
                const sub  = (x.submittedBy as unknown as { name?: string; role?: string } | null);
                const scopeLabel = proj?.code ?? (kase?.caseNumber ? kase.caseNumber : act?.title ? act.title.slice(0, 24) : "—");
                return (
                  <QueueRow key={String(x._id)}
                    leading={<span className="font-mono text-[11px] px-1.5 py-0.5 rounded" style={{ background: "var(--bg-secondary)", color: "var(--accent)" }}>{scopeLabel}</span>}
                    title={x.title}
                    meta={`${CATEGORY_LABEL[x.category] ?? x.category} · ${sub?.name ?? "—"} · ${fmtDate((x.updatedAt as unknown as string) ?? x.submittedAt, { day: "numeric", month: "short", year: "numeric" })}`}
                    trailing={<span className="text-sm font-bold tabular-nums" style={{ color: "var(--success-text)" }}>{inr(x.amount)}</span>} />
                );
              })}
            </QueueCard>

            {eodApproved.length > 0 && (
              <QueueCard title="Recent approved daily report invoices" count={eodApproved.length} description="From litigation members. These run on the separate invoice flow." empty={{ title: "None yet." }}>
                {eodApproved.map(r => {
                  const sw = r.submittedBy as unknown as { name?: string; role?: string } | null;
                  const total = r.expenses.reduce((s, e) => s + e.amount, 0);
                  return (
                    <QueueRow key={String(r._id)} title={<>{sw?.name ?? "—"} <span className="text-[11px] text-(--muted) font-normal">({sw?.role})</span></>}
                      meta={`${fmtDate(r.date, { day: "numeric", month: "short", year: "numeric" })} · ${r.hoursWorked}h`}
                      trailing={<span className="text-sm font-bold tabular-nums" style={{ color: "var(--success-text)" }}>{inr(total)}</span>} />
                  );
                })}
              </QueueCard>
            )}
          </>
        }
        rail={
          <>
            <TodoWidget userId={session.id} compact />
            <QueriesBox currentUserId={session.id} currentUserRole={session.role} compact />
          </>
        }
      />
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="rounded-xl p-2 text-center" style={{ background: "var(--bg)" }}>
      <p className="text-[11px] uppercase tracking-wide text-(--muted)">{label}</p>
      <p className="text-sm font-bold" style={{ color: color ?? "var(--text)" }}>{value}</p>
    </div>
  );
}
