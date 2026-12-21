"use client";

import { useEffect, useState } from "react";
import { History } from "lucide-react";
import Badge from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useT } from "@/components/i18n/LanguageProvider";
import { ACTION_TONE, AUDIT_ACTIONS, type AuditActionKey, type EntityType } from "@/lib/audit-types";
import { ROLE_LABELS } from "@/lib/roles";

export interface AuditEntry {
  _id: string;
  entityType: EntityType;
  entityId: string;
  entityLabel: string;
  action: AuditActionKey;
  summary: string;
  changes: { field: string; from?: unknown; to?: unknown }[];
  actor: { id: string | null; name: string; role: string };
  at: string;
}

const fmtValue = (v: unknown): string => {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "string") {
    // ISO dates read better as local dates.
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) {
      const d = new Date(v);
      if (!isNaN(d.getTime())) return d.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    }
    return v;
  }
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  const s = JSON.stringify(v);
  return s.length > 120 ? `${s.slice(0, 117)}…` : s;
};

export function fmtWhen(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  return {
    date: d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
    time: d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
  };
}

/** One audit row's body: action badge, summary, field changes, actor. */
export function AuditEntryBody({ e, showLabel = false }: { e: AuditEntry; showLabel?: boolean }) {
  const t = useT();
  const when = fmtWhen(e.at);
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2 flex-wrap">
        <Badge tone={ACTION_TONE[e.action] ?? "neutral"}>{t(AUDIT_ACTIONS[e.action] ?? e.action)}</Badge>
        {showLabel && <span className="text-sm font-semibold text-(--text) truncate">{e.entityLabel}</span>}
      </div>
      <p className="mt-1 text-sm text-(--text) leading-snug">{e.summary}</p>
      {e.changes?.length > 0 && (
        <ul className="mt-1.5 space-y-0.5">
          {e.changes.slice(0, 8).map((c, i) => (
            <li key={`${c.field}-${i}`} className="text-xs text-(--muted) leading-relaxed">
              <span className="font-mono text-(--text-2)">{c.field}</span>: <span className="line-through opacity-70">{fmtValue(c.from)}</span> → <span className="text-(--text)">{fmtValue(c.to)}</span>
            </li>
          ))}
          {e.changes.length > 8 && <li className="text-xs text-(--muted)">+{e.changes.length - 8} {t("more")}</li>}
        </ul>
      )}
      <p className="mt-1.5 text-[12px] text-(--muted)">
        <span className="font-semibold text-(--text-2)">{e.actor?.name || t("Unknown")}</span>
        {e.actor?.role && <span> · {t(ROLE_LABELS[e.actor.role] ?? e.actor.role)}</span>}
        <span> · {when.date} {when.time}</span>
      </p>
    </div>
  );
}

/**
 * Per-record history pulled from the organisation audit log. Drop it into any
 * detail page or drawer: `<EntityHistory type="project" id={project._id} />`.
 * Visible to every staff role (the API refuses community sessions).
 */
export default function EntityHistory({ type, id, limit = 50, className }: { type: EntityType; id: string; limit?: number; className?: string }) {
  const t = useT();
  // Keyed by the request so a prop change shows the skeleton again without
  // a synchronous setState inside the effect.
  const key = `${type}:${id}:${limit}`;
  const [result, setResult] = useState<{ key: string; entries: AuditEntry[]; error: string } | null>(null);
  const entries = result?.key === key ? result.entries : null;
  const error = result?.key === key ? result.error : "";

  useEffect(() => {
    let alive = true;
    fetch(`/api/audit?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}&limit=${limit}`)
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error ?? "Failed"); return d.entries as AuditEntry[]; })
      .then((rows) => { if (alive) setResult({ key, entries: rows, error: "" }); })
      .catch((e: Error) => { if (alive) setResult({ key, entries: [], error: e.message }); });
    return () => { alive = false; };
  }, [type, id, limit, key]);

  if (entries === null) {
    return (
      <div className={`space-y-3 ${className ?? ""}`}>
        {[0, 1, 2].map((i) => <div key={i} className="space-y-1.5"><Skeleton w="30%" h={10} /><Skeleton w="80%" h={10} /><Skeleton w="50%" h={9} /></div>)}
      </div>
    );
  }
  if (error) return <p className={`text-xs ${className ?? ""}`} style={{ color: "var(--error-text)" }}>{error}</p>;
  if (!entries.length) {
    return <EmptyState size="sm" icon={<History size={18} aria-hidden />} title={t("No changes recorded yet.")} description={t("Edits, archives and restores made from now on will appear here.")} className={className} />;
  }
  return (
    <ol className={`relative border-l border-(--border) ml-1.5 ${className ?? ""}`}>
      {entries.map((e) => (
        <li key={e._id} className="relative pl-5 pb-4 last:pb-0">
          <span className="absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-(--surface)"
            style={{ background: `var(--${ACTION_TONE[e.action] ?? "muted-2"})` }} aria-hidden />
          <AuditEntryBody e={e} />
        </li>
      ))}
    </ol>
  );
}
