"use client";

import { useEffect, useState, useCallback } from "react";
import { SkeletonRow } from "@/components/ui/Skeleton";
import { ConfirmDialog } from "@/components/ui/Dialog";
import Button from "@/components/ui/Button";
import { useT } from "@/components/i18n/LanguageProvider";

export interface Ticket {
  _id: string;
  category: string;
  urgency: "normal" | "high" | "critical";
  status: "open" | "in_progress" | "fulfilled" | "rejected" | "closed";
  title: string;
  description: string;
  beneficiary?: string;
  district?: string;
  location?: string;
  response?: string;
  rejectedReason?: string;
  fulfilledAt?: string;
  createdAt: string;
  raisedBy:   { _id: string; name: string; role: string; employeeId?: string; email?: string } | null;
  assignedTo: { name: string; role: string } | null;
  /** Set by the API: the raiser while the ticket is open, or a director / superadmin. */
  canEdit?: boolean;
  /** Set by the API: the raiser, or a director / superadmin. */
  canDelete?: boolean;
}

interface Props {
  /** "mine" → /api/logistics returns own; "admin" → admin/director sees all */
  mode: "mine" | "admin";
}

const STATUS_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  open:        { bg: "var(--info-bg, #dbeafe)",      color: "var(--info-text, #1e40af)",    label: "Open"        },
  in_progress: { bg: "var(--warning-bg, #fef3c7)",   color: "var(--warning-text, #92400e)", label: "In progress" },
  fulfilled:   { bg: "var(--success-bg, #dcfce7)",   color: "var(--success-text, #15803d)", label: "Fulfilled"   },
  rejected:    { bg: "var(--error-bg)",              color: "var(--error-text)",            label: "Rejected"    },
  closed:      { bg: "var(--bg-secondary, #f3f4f6)", color: "var(--muted)",                 label: "Closed"      },
};

const URGENCY_STYLE: Record<string, { bg: string; color: string }> = {
  normal:   { bg: "var(--bg-secondary, #f3f4f6)", color: "var(--muted)" },
  high:     { bg: "var(--warning-bg, #fef3c7)",   color: "var(--warning-text, #92400e)" },
  critical: { bg: "var(--error-bg)",              color: "var(--error-text)" },
};

const STATUS_TABS = ["all", "open", "in_progress", "fulfilled", "rejected", "closed"] as const;
const CATEGORIES = ["equipment", "transport", "supplies", "maintenance", "office", "other"] as const;
const URGENCIES = ["normal", "high", "critical"] as const;

const FIELD = "w-full px-3 py-2 text-sm rounded-lg border border-(--border) bg-(--bg) text-(--text) focus:outline-none focus:border-(--accent)";

export default function TicketList({ mode }: Props) {
  const tr = useT();
  const [items, setItems] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<typeof STATUS_TABS[number]>("all");
  // Honour ?status= deep-links (the dashboard KPI cards link here with a status).
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("status");
    if (wanted && (STATUS_TABS as readonly string[]).includes(wanted)) {
      setFilter(wanted as typeof STATUS_TABS[number]);
    }
  }, []);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [responding, setResponding] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [archiving, setArchiving] = useState<Ticket | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/logistics");
      const d = await res.json();
      setItems(d.tickets ?? []);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function patch(id: string, body: Record<string, unknown>) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/logistics/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const d = await res.json();
        alert(d.error ?? tr("Failed"));
      } else {
        await load();
        setResponding(null);
        setEditing(null);
      }
    } finally { setBusyId(null); }
  }

  async function archive() {
    if (!archiving) return;
    const id = archiving._id;
    setBusyId(id);
    try {
      const res = await fetch(`/api/logistics/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        alert(d.error ?? tr("Failed"));
      } else {
        setArchiving(null);
        await load();
      }
    } finally { setBusyId(null); }
  }

  const filtered = filter === "all" ? items : items.filter((i) => i.status === filter);
  const counts = STATUS_TABS.reduce((acc, t) => {
    acc[t] = t === "all" ? items.length : items.filter((i) => i.status === t).length;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="space-y-4">
      <div className="flex gap-1 p-1 bg-(--surface) border border-(--border) rounded-xl w-fit overflow-x-auto">
        {STATUS_TABS.map((t) => (
          <button key={t} onClick={() => setFilter(t)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors capitalize whitespace-nowrap ${
              filter === t ? "text-(--accent-contrast)" : "text-(--muted) hover:text-(--text)"
            }`}
            style={filter === t ? { background: "var(--accent)" } : undefined}>
            {t.replace("_", " ")} ({counts[t] ?? 0})
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-(--border) bg-(--surface) divide-y divide-(--border)">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="px-5 py-4"><SkeletonRow trailing={true} /></div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-(--border) bg-(--surface) px-6 py-10 text-center">
          <p className="text-2xl mb-2">📭</p>
          <p className="text-sm text-(--muted)">{tr("Nothing in this view.")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((t) => {
            const st = STATUS_STYLE[t.status];
            const us = URGENCY_STYLE[t.urgency];
            const isResponding = responding === t._id;
            const isEditing = editing === t._id;
            const busy = busyId === t._id;
            return (
              <article key={t._id} className="rounded-2xl border border-(--border) bg-(--surface) p-5">
                <header className="flex items-start justify-between gap-3 mb-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-[11px] uppercase font-bold tracking-wide px-1.5 py-0.5 rounded"
                        style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
                        {t.category}
                      </span>
                      <span className="text-[11px] uppercase font-bold tracking-wide px-1.5 py-0.5 rounded"
                        style={{ background: us.bg, color: us.color }}>
                        {t.urgency}
                      </span>
                    </div>
                    <p className="font-semibold text-sm text-(--text)">{t.title}</p>
                    <p className="text-[12px] text-(--muted) mt-0.5">
                      {tr("Raised by")} {t.raisedBy?.name ?? "—"}
                      {t.raisedBy?.role ? ` (${t.raisedBy.role}` : ""}
                      {t.raisedBy?.employeeId ? ` · ${t.raisedBy.employeeId})` : t.raisedBy?.role ? ")" : ""}
                      {" · "}{new Date(t.createdAt).toLocaleString("en-IN")}
                    </p>
                    <p className="text-[12px] text-(--muted)">
                      {t.beneficiary ? `${tr("For:")} ${t.beneficiary} · ` : ""}
                      {t.district ? `${t.district}` : ""}{t.location ? ` · ${t.location}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full"
                    style={{ background: st.bg, color: st.color }}>
                    {tr(st.label)}
                  </span>
                </header>

                {isEditing ? (
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    const fd = new FormData(e.currentTarget);
                    patch(t._id, {
                      title: String(fd.get("title") ?? ""),
                      description: String(fd.get("description") ?? ""),
                      category: String(fd.get("category") ?? t.category),
                      urgency: String(fd.get("urgency") ?? t.urgency),
                      beneficiary: String(fd.get("beneficiary") ?? ""),
                      district: String(fd.get("district") ?? ""),
                      location: String(fd.get("location") ?? ""),
                    });
                  }} className="space-y-2 mb-3">
                    <input name="title" required maxLength={200} defaultValue={t.title} className={FIELD} placeholder={tr("Title")} />
                    <textarea name="description" required rows={3} defaultValue={t.description} className={`${FIELD} resize-none`} placeholder={tr("Description")} />
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <select name="category" defaultValue={t.category} className={FIELD}>
                        {CATEGORIES.map((c) => <option key={c} value={c} className="capitalize">{c}</option>)}
                      </select>
                      <select name="urgency" defaultValue={t.urgency} className={FIELD}>
                        {URGENCIES.map((u) => <option key={u} value={u}>{u}</option>)}
                      </select>
                      <input name="beneficiary" defaultValue={t.beneficiary ?? ""} className={FIELD} placeholder={tr("For whom")} />
                      <input name="district" defaultValue={t.district ?? ""} className={FIELD} placeholder={tr("District")} />
                    </div>
                    <input name="location" defaultValue={t.location ?? ""} className={FIELD} placeholder={tr("Location")} />
                    <div className="flex gap-2 justify-end">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(null)} disabled={busy}>{tr("Cancel")}</Button>
                      <Button type="submit" size="sm" loading={busy}>{tr("Save changes")}</Button>
                    </div>
                  </form>
                ) : (
                  <p className="text-sm text-(--text) whitespace-pre-wrap mb-3">{t.description}</p>
                )}

                {t.response && (
                  <div className="rounded-lg border-l-4 px-3 py-2 mb-3"
                    style={{ borderColor: "var(--accent)", background: "var(--accent-subtle)" }}>
                    <p className="text-[12px] font-bold uppercase tracking-wide text-(--accent) mb-1">
                      {tr("Administrator response")}{t.assignedTo ? ` · ${t.assignedTo.name}` : ""}
                    </p>
                    <p className="text-sm text-(--text) whitespace-pre-wrap">{t.response}</p>
                  </div>
                )}
                {t.rejectedReason && (
                  <div className="rounded-lg border-l-4 px-3 py-2 mb-3"
                    style={{ borderColor: "var(--error, #dc2626)", background: "var(--error-bg)" }}>
                    <p className="text-[12px] font-bold uppercase tracking-wide mb-1" style={{ color: "var(--error-text)" }}>
                      {tr("Rejected")}
                    </p>
                    <p className="text-sm text-(--text) whitespace-pre-wrap">{t.rejectedReason}</p>
                  </div>
                )}

                {mode === "admin" && (
                  isResponding ? (
                    <form onSubmit={(e) => {
                      e.preventDefault();
                      const fd = new FormData(e.currentTarget);
                      const text = String(fd.get("response") ?? "").trim();
                      const status = String(fd.get("status") ?? "in_progress");
                      patch(t._id, { response: text, status });
                    }} className="space-y-2 pt-2 border-t border-(--border)">
                      <textarea name="response" required rows={2} defaultValue={t.response ?? ""}
                        placeholder={tr("Response to the requester (when, how, by whom)…")}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-(--border) bg-(--bg) text-(--text) resize-none focus:outline-none focus:border-(--accent)" />
                      <div className="flex flex-wrap gap-2 items-center">
                        <select name="status" defaultValue="in_progress"
                          className="px-3 py-1.5 text-xs rounded-lg border border-(--border) bg-(--bg) text-(--text)">
                          <option value="in_progress">{tr("In progress")}</option>
                          <option value="fulfilled">{tr("Fulfilled")}</option>
                          <option value="rejected">{tr("Rejected")}</option>
                        </select>
                        <button type="button" onClick={() => setResponding(null)}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-(--border) text-(--text)">
                          {tr("Cancel")}
                        </button>
                        <button type="submit" disabled={busy}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg text-(--accent-contrast) disabled:opacity-60"
                          style={{ background: "var(--accent)" }}>
                          {busy ? tr("Saving…") : tr("Save")}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-(--border)">
                      <button onClick={() => setResponding(t._id)}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg text-(--accent-contrast)"
                        style={{ background: "var(--accent)" }}>
                        {tr("Respond / change status")}
                      </button>
                      {t.status === "open" && (
                        <button onClick={() => patch(t._id, { status: "in_progress" })} disabled={busy}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-(--border) text-(--text) disabled:opacity-50">
                          {tr("Mark in-progress")}
                        </button>
                      )}
                      {t.status !== "fulfilled" && (
                        <button onClick={() => patch(t._id, { status: "fulfilled" })} disabled={busy}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg text-white disabled:opacity-50"
                          style={{ background: "var(--success, #16a34a)" }}>
                          {tr("Mark fulfilled")}
                        </button>
                      )}
                      {t.status !== "closed" && (
                        <button onClick={() => patch(t._id, { status: "closed" })} disabled={busy}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-(--border) text-(--muted) disabled:opacity-50">
                          {tr("Close")}
                        </button>
                      )}
                      {t.canDelete && (
                        <Button variant="dangerSoft" size="sm" onClick={() => setArchiving(t)} disabled={busy} className="ml-auto">
                          {tr("Archive")}
                        </Button>
                      )}
                    </div>
                  )
                )}

                {mode === "mine" && !isEditing && (t.canEdit || t.canDelete) && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-(--border)">
                    {t.canEdit && (
                      <Button variant="outline" size="sm" onClick={() => setEditing(t._id)} disabled={busy}>
                        {tr("Edit request")}
                      </Button>
                    )}
                    {t.canDelete && (
                      <Button variant="dangerSoft" size="sm" onClick={() => setArchiving(t)} disabled={busy}>
                        {tr("Archive")}
                      </Button>
                    )}
                    {t.status !== "open" && t.canEdit === false && (
                      <span className="self-center text-[12px] text-(--muted)">{tr("Being handled — no longer editable.")}</span>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={archiving !== null}
        onCancel={() => setArchiving(null)}
        onConfirm={archive}
        busy={archiving !== null && busyId === archiving._id}
        danger
        title={tr("Archive this request?")}
        description={archiving ? `${archiving.title} — ${tr("It will disappear from every list. A director or superadmin can restore it from the audit log.")}` : undefined}
        confirmLabel={tr("Archive")}
      />
    </div>
  );
}
