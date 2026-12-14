"use client";

import { useT } from "@/components/i18n/LanguageProvider";
import EmptyState from "@/components/ui/EmptyState";
import { History } from "lucide-react";

interface Entry {
  _id?: string;
  action: string;
  summary: string;
  by: { _id: string; name: string; role?: string } | string | null;
  byRole?: string;
  at: string;
}

interface Props {
  entries: Entry[];
}

/** Simple chronological "who did what" log for a single case. The newest
 *  entry sits on top; each row collapses an action into one line so a
 *  reader can scan the whole life of a case quickly. */
export default function CaseAuditLog({ entries }: Props) {
  const t = useT();
  if (!entries.length) {
    return <EmptyState size="sm" icon={<History size={18} aria-hidden />} title={t("No activity logged yet.")} />;
  }
  // Reverse-chronological so the most recent action is on top.
  const sorted = [...entries].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  return (
    <ol className="relative space-y-0 border-l border-(--border) ml-1.5">
      {sorted.map((e, i) => {
        const author = typeof e.by === "object" && e.by !== null ? e.by : null;
        const role   = author?.role ?? e.byRole;
        const date   = new Date(e.at);
        const dateStr = date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
        const timeStr = date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
        return (
          <li key={e._id ?? `${e.at}-${i}`} className="relative pl-5 pb-4 last:pb-0">
            <span className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-(--surface)"
              style={{ background: actionColor(e.action) }} aria-hidden />
            <p className="text-sm text-(--text) leading-snug">{e.summary}</p>
            <p className="text-[12px] text-(--muted) mt-0.5">
              <span className="font-semibold">{author?.name ?? t("Unknown")}</span>
              {role && <span> · {role}</span>}
              <span> · {dateStr} {timeStr}</span>
            </p>
          </li>
        );
      })}
    </ol>
  );
}

/** Token-backed dot per action category — quick visual scan of which kind of
 *  change happened. */
function actionColor(action: string): string {
  if (action.startsWith("stage_advance"))   return "var(--success)";
  if (action.startsWith("stage_revert"))    return "var(--warning)";
  if (action === "doc_uploaded")            return "var(--info)";
  if (action === "appearance_logged")       return "var(--accent)";
  if (action === "diary_added")             return "var(--accent)";
  if (action === "status_changed")          return "var(--warning)";
  if (action === "hearing_updated")         return "var(--info)";
  return "var(--muted-2)";
}
