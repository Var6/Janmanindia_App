import Link from "next/link";
import mongoose from "mongoose";
import Activity from "@/models/Activity";
import { getServerT } from "@/lib/i18n-server";

interface Props {
  userId: string;
  /** Rail variant: tighter spacing, same data. */
  compact?: boolean;
}

/** Server component — drop into any staff dashboard. */
export default async function TodoWidget({ userId, compact }: Props) {
  if (!mongoose.Types.ObjectId.isValid(userId)) return null;
  const t = await getServerT();
  const me = new mongoose.Types.ObjectId(userId);

  // Match tasks where the user is the primary assignee OR a co-assignee.
  const mineMatch = { $or: [{ assignee: me }, { coAssignees: me }] };

  const [planned, inProgress, doneRecent, overdue, upcoming] = await Promise.all([
    Activity.countDocuments({ ...mineMatch, status: "planned" }),
    Activity.countDocuments({ ...mineMatch, status: "in_progress" }),
    Activity.countDocuments({
      ...mineMatch, status: "done",
      completedAt: { $gte: new Date(Date.now() - 7 * 86400000) },
    }),
    Activity.countDocuments({
      ...mineMatch, status: { $in: ["planned", "in_progress"] },
      dueDate: { $lt: new Date() },
    }),
    Activity.find({
      ...mineMatch, status: { $in: ["planned", "in_progress"] },
    }).sort({ dueDate: 1, createdAt: -1 }).limit(4).select("title status dueDate priority").lean(),
  ]);

  const total = planned + inProgress;
  const PRIORITY_DOT: Record<string, string> = { low: "var(--muted)", medium: "var(--info)", high: "var(--error)" };
  const pad = compact ? "px-4" : "px-5";

  return (
    <section className="rounded-[var(--radius-card)] border border-(--border) bg-(--surface) overflow-hidden" style={{ boxShadow: "var(--shadow-sm)" }}>
      <div className={`${pad} py-3 border-b border-(--border) flex items-center justify-between gap-2`}>
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-bold text-(--text) text-sm truncate">{t("My Todos")}</h2>
          {overdue > 0 && (
            <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "var(--error-bg)", color: "var(--error-text)" }}>
              {overdue} {t("overdue")}
            </span>
          )}
        </div>
        <Link href="/activities" className="text-xs font-semibold hover:underline underline-offset-2 shrink-0" style={{ color: "var(--accent)" }}>
          {t("Open planner")} →
        </Link>
      </div>

      <div className="grid grid-cols-3 divide-x divide-(--border)">
        {[
          { n: planned,    label: t("Planned"),     color: "var(--text)" },
          { n: inProgress, label: t("In progress"), color: "var(--warning-text)" },
          { n: doneRecent, label: `${t("Done")} · 7d`, color: "var(--success-text)" },
        ].map((c) => (
          <div key={c.label} className={compact ? "px-2 py-3 text-center" : "p-4 text-center"}>
            <p className={`${compact ? "text-xl" : "text-2xl"} font-bold tabular-nums`} style={{ color: c.color }}>{c.n}</p>
            <p className="text-[11px] uppercase tracking-wide text-(--muted) mt-0.5">{c.label}</p>
          </div>
        ))}
      </div>

      {upcoming.length > 0 && (
        <ul className="divide-y divide-(--border) border-t border-(--border)">
          {upcoming.map((u) => {
            const isOverdue = u.dueDate && new Date(u.dueDate) < new Date(new Date().toDateString());
            return (
              <li key={String(u._id)} className={`${pad} py-2.5 flex items-center justify-between gap-3`}>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: PRIORITY_DOT[u.priority] }} aria-hidden />
                  <p className="text-sm text-(--text) truncate">{u.title}</p>
                </div>
                <span className={`text-[11px] shrink-0 tabular-nums ${isOverdue ? "font-bold" : ""}`} style={{ color: isOverdue ? "var(--error-text)" : "var(--muted)" }}>
                  {u.dueDate ? new Date(u.dueDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : t(u.status)}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {total === 0 && upcoming.length === 0 && (
        <p className={`${pad} py-5 text-center text-xs text-(--muted)`}>
          {t("No active todos.")} <Link href="/activities" className="underline" style={{ color: "var(--accent)" }}>{t("Plan one")} →</Link>
        </p>
      )}
    </section>
  );
}
