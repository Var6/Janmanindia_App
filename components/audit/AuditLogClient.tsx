"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArchiveRestore, Download, History } from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import DataList from "@/components/ui/DataList";
import { Dialog } from "@/components/ui/Dialog";
import EmptyState from "@/components/ui/EmptyState";
import FilterBar, { FilterSelect } from "@/components/ui/FilterBar";
import { Input } from "@/components/ui/Field";
import Tabs from "@/components/ui/Tabs";
import { SkeletonTable } from "@/components/ui/Skeleton";
import { useT } from "@/components/i18n/LanguageProvider";
import { ACTION_TONE, AUDIT_ACTIONS, ENTITY_TYPES, type EntityType } from "@/lib/audit-types";
import { ROLE_LABELS } from "@/lib/roles";
import { AuditEntryBody, fmtWhen, type AuditEntry } from "./EntityHistory";

type Tab = "changes" | "archived";

interface ArchivedRow {
  type: EntityType; id: string; label: string; href?: string; deletedAt: string | null;
  deletedBy: { _id: string; name: string; role?: string } | null;
}

const PAGE_SIZE = 50;

/** Where a record of a given type opens in the app (best effort). */
function hrefFor(e: AuditEntry): string | undefined {
  switch (e.entityType) {
    case "case": return `/director/cases/${e.entityId}`;
    case "project": return "/director/projects";
    case "activity": return "/activities";
    case "resource": return "/schemes";
    case "grievance": return "/director/grievances";
    case "ticket": return "/logistics";
    case "expense": case "expenseClaim": return "/expenditure";
    case "appointment": return "/appointments";
    case "user": return "/director/users";
    default: return undefined;
  }
}

/**
 * The organisation audit log (director / superadmin). Two tabs:
 *  - Changes: every create / edit / archive / restore, filterable by type,
 *    action, date and free text (record name, summary, person), exportable
 *    as CSV with the same filters.
 *  - Archived: records that were archived and can be restored from here.
 */
export default function AuditLogClient() {
  const t = useT();
  const [tab, setTab] = useState<Tab>("changes");

  // ── Changes tab state ──────────────────────────────────────────────────────
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ entries: AuditEntry[]; total: number; pages: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const query = useMemo(() => {
    const sp = new URLSearchParams();
    if (q.trim()) sp.set("q", q.trim());
    if (type) sp.set("type", type);
    if (action) sp.set("action", action);
    if (from) sp.set("from", from);
    if (to) sp.set("to", to);
    sp.set("page", String(page));
    sp.set("limit", String(PAGE_SIZE));
    return sp.toString();
  }, [q, type, action, from, to, page]);

  useEffect(() => {
    let alive = true;
    setLoading(true); setError("");
    const h = setTimeout(() => {
      fetch(`/api/audit?${query}`)
        .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error ?? "Failed"); return d; })
        .then((d) => { if (alive) setData({ entries: d.entries, total: d.total, pages: d.pages }); })
        .catch((e: Error) => { if (alive) setError(e.message); })
        .finally(() => { if (alive) setLoading(false); });
    }, q ? 300 : 0);
    return () => { alive = false; clearTimeout(h); };
  }, [query, q]);

  const activeCount = [q.trim(), type, action, from, to].filter(Boolean).length;
  const clear = () => { setQ(""); setType(""); setAction(""); setFrom(""); setTo(""); setPage(1); };
  const csvHref = `/api/audit?${query.replace(/&?page=\d+/, "").replace(/&?limit=\d+/, "")}&format=csv`;

  // ── Archived tab state ─────────────────────────────────────────────────────
  const [archived, setArchived] = useState<ArchivedRow[] | null>(null);
  const [archType, setArchType] = useState("");
  const [restoring, setRestoring] = useState<ArchivedRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [archError, setArchError] = useState("");

  const loadArchived = useCallback(() => {
    setArchived(null); setArchError("");
    fetch(`/api/audit/archived${archType ? `?type=${archType}` : ""}`)
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error ?? "Failed"); return d.rows as ArchivedRow[]; })
      .then(setArchived)
      .catch((e: Error) => { setArchError(e.message); setArchived([]); });
  }, [archType]);
  useEffect(() => { if (tab === "archived") loadArchived(); }, [tab, loadArchived]);

  async function restore() {
    if (!restoring) return;
    setBusy(true); setArchError("");
    try {
      const r = await fetch("/api/audit/restore", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: restoring.type, id: restoring.id }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? "Restore failed");
      setRestoring(null);
      loadArchived();
      setPage(1);
    } catch (e) {
      setArchError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const typeOptions = Object.entries(ENTITY_TYPES).map(([value, label]) => ({ value, label: t(label) }));
  const actionOptions = Object.entries(AUDIT_ACTIONS).map(([value, label]) => ({ value, label: t(label) }));

  return (
    <div className="space-y-4">
      <Tabs ariaLabel={t("Audit log sections")} value={tab} onChange={(id) => setTab(id as Tab)} items={[
        { id: "changes", label: t("Changes"), icon: <History size={14} aria-hidden /> },
        { id: "archived", label: t("Archived"), icon: <ArchiveRestore size={14} aria-hidden /> },
      ]} />

      {tab === "changes" ? (
        <>
          <FilterBar
            search={{ value: q, onChange: (v) => { setQ(v); setPage(1); }, placeholder: t("Search by record, change or person…"), ariaLabel: t("Search the audit log") }}
            activeCount={activeCount} onClear={clear}
            summary={data ? `${data.total.toLocaleString("en-IN")} ${t("entries")}` : undefined}
            actions={<Button size="sm" variant="outline" href={csvHref} leftIcon={<Download size={14} aria-hidden />}>{t("Export CSV")}</Button>}>
            <FilterSelect label={t("Type")} value={type} onChange={(v) => { setType(v); setPage(1); }} options={typeOptions} allLabel={t("All types")} />
            <FilterSelect label={t("Action")} value={action} onChange={(v) => { setAction(v); setPage(1); }} options={actionOptions} allLabel={t("All actions")} />
            <label className="flex items-center gap-1.5 text-xs text-(--muted)">
              <span>{t("From")}</span>
              <Input type="date" controlSize="sm" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="w-auto" aria-label={t("From date")} />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-(--muted)">
              <span>{t("To")}</span>
              <Input type="date" controlSize="sm" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="w-auto" aria-label={t("To date")} />
            </label>
          </FilterBar>

          {error && <p className="text-sm" style={{ color: "var(--error-text)" }}>{error}</p>}

          {loading && !data ? <SkeletonTable rows={8} columns={4} /> : (
            <DataList<AuditEntry>
              rows={data?.entries ?? []}
              rowKey={(e) => e._id}
              rowHref={(e) => hrefFor(e)}
              rowAccent={(e) => `var(--${ACTION_TONE[e.action] ?? "muted-2"})`}
              className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}
              empty={<EmptyState icon={<History size={20} aria-hidden />} title={t("Nothing logged yet")}
                description={activeCount ? t("No entries match these filters.") : t("Every create, edit, archive and restore made from now on will be listed here with the person and role that made it.")}
                action={activeCount ? <Button size="sm" variant="outline" onClick={clear}>{t("Clear filters")}</Button> : undefined} />}
              columns={[
                { key: "when", header: t("When"), className: "whitespace-nowrap w-36", cell: (e) => { const w = fmtWhen(e.at); return <div><p className="text-sm text-(--text)">{w.date}</p><p className="text-xs text-(--muted)">{w.time}</p></div>; } },
                { key: "what", header: t("Record"), className: "w-72", cell: (e) => (
                  <div className="min-w-0">
                    <Badge tone="neutral" size="sm">{t(ENTITY_TYPES[e.entityType] ?? e.entityType)}</Badge>
                    <p className="mt-1 text-sm font-semibold text-(--text) leading-snug">{e.entityLabel}</p>
                  </div>
                ) },
                { key: "change", header: t("Change"), cell: (e) => (
                  <div>
                    <Badge tone={ACTION_TONE[e.action] ?? "neutral"}>{t(AUDIT_ACTIONS[e.action] ?? e.action)}</Badge>
                    <p className="mt-1 text-sm text-(--text) leading-snug">{e.summary}</p>
                    {e.changes?.length > 0 && (
                      <ul className="mt-1 space-y-0.5">
                        {e.changes.slice(0, 5).map((c, i) => (
                          <li key={`${c.field}-${i}`} className="text-xs text-(--muted)">
                            <span className="font-mono text-(--text-2)">{c.field}</span>: <span className="line-through opacity-70">{short(c.from)}</span> → <span className="text-(--text)">{short(c.to)}</span>
                          </li>
                        ))}
                        {e.changes.length > 5 && <li className="text-xs text-(--muted)">+{e.changes.length - 5} {t("more")}</li>}
                      </ul>
                    )}
                  </div>
                ) },
                { key: "who", header: t("By"), className: "whitespace-nowrap w-44", cell: (e) => (
                  <div>
                    <p className="text-sm font-medium text-(--text)">{e.actor?.name || t("Unknown")}</p>
                    <p className="text-xs text-(--muted)">{t(ROLE_LABELS[e.actor?.role] ?? e.actor?.role ?? "")}</p>
                  </div>
                ) },
              ]}
              card={(e) => (
                <div className="rounded-[var(--radius-card)] border border-(--border) bg-(--surface) p-4">
                  <p className="text-xs text-(--muted) mb-1">{t(ENTITY_TYPES[e.entityType] ?? e.entityType)}</p>
                  <AuditEntryBody e={e} showLabel />
                </div>
              )}
            />
          )}

          {data && data.pages > 1 && (
            <div className="flex items-center justify-between gap-3 text-sm text-(--muted)">
              <span>{t("Page")} {page} / {data.pages}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>{t("Previous")}</Button>
                <Button size="sm" variant="outline" disabled={page >= data.pages || loading} onClick={() => setPage((p) => p + 1)}>{t("Next")}</Button>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <FilterBar summary={archived ? `${archived.length} ${t("archived records")}` : undefined} activeCount={archType ? 1 : 0} onClear={() => setArchType("")}>
            <FilterSelect label={t("Type")} value={archType} onChange={setArchType}
              options={(["case", "project", "activity", "resource"] as EntityType[]).map((v) => ({ value: v, label: t(ENTITY_TYPES[v]) }))} allLabel={t("All types")} />
          </FilterBar>
          {archError && <p className="text-sm" style={{ color: "var(--error-text)" }}>{archError}</p>}
          {archived === null ? <SkeletonTable rows={5} columns={4} /> : (
            <DataList<ArchivedRow>
              rows={archived}
              rowKey={(r) => `${r.type}:${r.id}`}
              empty={<EmptyState icon={<ArchiveRestore size={20} aria-hidden />} title={t("Nothing archived")} description={t("Archived cases, projects, activities and schemes appear here and can be restored.")} />}
              columns={[
                { key: "type", header: t("Type"), className: "w-40", cell: (r) => <Badge tone="neutral">{t(ENTITY_TYPES[r.type])}</Badge> },
                { key: "label", header: t("Record"), cell: (r) => <p className="text-sm font-semibold text-(--text)">{r.label}</p> },
                { key: "when", header: t("Archived"), className: "whitespace-nowrap", cell: (r) => r.deletedAt ? (() => { const w = fmtWhen(r.deletedAt); return <span className="text-sm text-(--text)">{w.date} <span className="text-(--muted)">{w.time}</span></span>; })() : "—" },
                { key: "by", header: t("By"), className: "whitespace-nowrap", cell: (r) => <span className="text-sm">{r.deletedBy?.name ?? "—"}{r.deletedBy?.role ? <span className="text-xs text-(--muted)"> · {t(ROLE_LABELS[r.deletedBy.role] ?? r.deletedBy.role)}</span> : null}</span> },
                { key: "actions", header: "", align: "right", cell: (r) => (
                  <Button size="sm" variant="outline" leftIcon={<ArchiveRestore size={14} aria-hidden />} onClick={() => setRestoring(r)}>{t("Restore")}</Button>
                ) },
              ]}
              card={(r) => (
                <div className="rounded-[var(--radius-card)] border border-(--border) bg-(--surface) p-4 space-y-2">
                  <Badge tone="neutral">{t(ENTITY_TYPES[r.type])}</Badge>
                  <p className="text-sm font-semibold text-(--text)">{r.label}</p>
                  <p className="text-xs text-(--muted)">{r.deletedAt ? `${fmtWhen(r.deletedAt).date} · ${r.deletedBy?.name ?? ""}` : ""}</p>
                  <Button size="sm" variant="outline" leftIcon={<ArchiveRestore size={14} aria-hidden />} onClick={() => setRestoring(r)}>{t("Restore")}</Button>
                </div>
              )}
            />
          )}

          <Dialog open={!!restoring} onClose={() => !busy && setRestoring(null)} title={t("Restore this record?")}
            description={restoring ? `${t(ENTITY_TYPES[restoring.type])} · ${restoring.label}` : undefined}
            footer={<>
              <Button variant="secondary" onClick={() => setRestoring(null)} disabled={busy}>{t("Cancel")}</Button>
              <Button onClick={restore} loading={busy} leftIcon={<ArchiveRestore size={15} aria-hidden />}>{t("Restore")}</Button>
            </>}>
            <p className="text-sm text-(--muted)">{t("It will reappear in every list exactly as it was when archived, and the restore is logged under your name.")}</p>
            {restoring?.href && <p className="mt-2 text-xs text-(--muted)">{t("After restoring you can open it from")} <Link href={restoring.href} className="underline underline-offset-2">{restoring.href}</Link>.</p>}
          </Dialog>
        </>
      )}
    </div>
  );
}

function short(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > 60 ? `${s.slice(0, 57)}…` : s;
}
