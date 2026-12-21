"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "@/components/i18n/LanguageProvider";
import { ConfirmDialog } from "@/components/ui/Dialog";
import Button from "@/components/ui/Button";

interface Grievance {
  _id: string;
  category: string;
  subject: string;
  description: string;
  status: "open" | "in_review" | "responded" | "closed";
  hrResponse?: string;
  respondedBy?: { name: string; role: string } | null;
  respondedAt?: string;
  createdAt: string;
  anonymous?: boolean;
}

interface Props {
  grievances: Grievance[];
}

const STATUS_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  open:      { bg: "var(--info-bg, #dbeafe)",    color: "var(--info-text, #1e40af)",    label: "Open"        },
  in_review: { bg: "var(--warning-bg, #fef3c7)", color: "var(--warning-text, #92400e)", label: "In review"   },
  responded: { bg: "var(--success-bg, #dcfce7)", color: "var(--success-text, #15803d)", label: "Responded"   },
  closed:    { bg: "var(--bg-secondary, #f3f4f6)", color: "var(--muted)",                label: "Closed"      },
};

const CATEGORIES = ["harassment", "discrimination", "workload", "compensation", "facilities", "interpersonal", "policy", "other"] as const;

const FIELD = "w-full px-3 py-2 text-sm rounded-lg border border-(--border) bg-(--bg) text-(--text) focus:outline-none focus:border-(--accent)";

/**
 * The signed-in person's own grievances. They may correct a grievance while
 * it is still open, and archive any of their own; HR / director handling
 * happens in the Grievance Inbox.
 */
export default function MyGrievances({ grievances }: Props) {
  const t = useT();
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [archiving, setArchiving] = useState<Grievance | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function saveEdit(id: string, body: Record<string, unknown>) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/grievances/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error ?? t("Failed"));
      } else {
        setEditing(null);
        router.refresh();
      }
    } finally { setBusyId(null); }
  }

  async function archive() {
    if (!archiving) return;
    const id = archiving._id;
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch(`/api/grievances/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error ?? t("Failed"));
        setArchiving(null);
      } else {
        setArchiving(null);
        router.refresh();
      }
    } finally { setBusyId(null); }
  }

  if (grievances.length === 0) {
    return (
      <div className="rounded-2xl border border-(--border) bg-(--surface) px-6 py-10 text-center">
        <p className="text-2xl mb-2">📬</p>
        <p className="text-sm text-(--muted)">{t("No grievances submitted yet.")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <p className="text-sm px-3 py-2 rounded-lg" style={{ background: "var(--error-bg)", color: "var(--error-text)" }}>{error}</p>
      )}
      {grievances.map((g) => {
        const st = STATUS_STYLE[g.status] ?? STATUS_STYLE.open;
        const isEditing = editing === g._id;
        const busy = busyId === g._id;
        const canEdit = g.status === "open";
        return (
          <article key={g._id} className="rounded-2xl border border-(--border) bg-(--surface) p-5">
            <header className="flex items-start justify-between gap-3 mb-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="text-[11px] uppercase font-bold tracking-wide px-1.5 py-0.5 rounded"
                    style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
                    {g.category}
                  </span>
                  {g.anonymous && (
                    <span className="text-[11px] uppercase font-bold tracking-wide px-1.5 py-0.5 rounded border border-(--border) text-(--muted)">
                      {t("Anonymous")}
                    </span>
                  )}
                </div>
                {!isEditing && <p className="font-semibold text-sm text-(--text)">{g.subject}</p>}
                <p className="text-[12px] text-(--muted) mt-0.5">
                  {t("Submitted")} {new Date(g.createdAt).toLocaleDateString("en-IN")}
                </p>
              </div>
              <span className="shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full"
                style={{ background: st.bg, color: st.color }}>
                {t(st.label)}
              </span>
            </header>

            {isEditing ? (
              <form onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                saveEdit(g._id, {
                  subject: String(fd.get("subject") ?? ""),
                  description: String(fd.get("description") ?? ""),
                  category: String(fd.get("category") ?? g.category),
                });
              }} className="space-y-2 mb-3">
                <select name="category" defaultValue={g.category} className={FIELD}>
                  {CATEGORIES.map((c) => <option key={c} value={c} className="capitalize">{c}</option>)}
                </select>
                <input name="subject" required maxLength={200} defaultValue={g.subject} className={FIELD} placeholder={t("Subject")} />
                <textarea name="description" required rows={4} defaultValue={g.description} className={`${FIELD} resize-none`} placeholder={t("Description")} />
                <div className="flex gap-2 justify-end">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(null)} disabled={busy}>{t("Cancel")}</Button>
                  <Button type="submit" size="sm" loading={busy}>{t("Save changes")}</Button>
                </div>
              </form>
            ) : (
              <p className="text-sm text-(--text) whitespace-pre-wrap mb-3">{g.description}</p>
            )}

            {g.hrResponse && (
              <div className="mt-3 rounded-lg border-l-4 px-3 py-2"
                style={{ borderColor: "var(--accent)", background: "var(--accent-subtle)" }}>
                <p className="text-[12px] font-bold uppercase tracking-wide text-(--accent) mb-1">
                  {t("HR Response")} · {g.respondedBy?.name ?? "HR"}{g.respondedAt ? ` · ${new Date(g.respondedAt).toLocaleDateString("en-IN")}` : ""}
                </p>
                <p className="text-sm text-(--text) whitespace-pre-wrap">{g.hrResponse}</p>
              </div>
            )}

            {!isEditing && (
              <div className="flex flex-wrap items-center gap-2 pt-3 mt-3 border-t border-(--border)">
                {canEdit ? (
                  <Button variant="outline" size="sm" onClick={() => setEditing(g._id)} disabled={busy}>{t("Edit")}</Button>
                ) : (
                  <span className="text-[12px] text-(--muted)">{t("Being handled — no longer editable.")}</span>
                )}
                <Button variant="dangerSoft" size="sm" onClick={() => setArchiving(g)} disabled={busy} className="ml-auto">
                  {t("Archive")}
                </Button>
              </div>
            )}
          </article>
        );
      })}

      <ConfirmDialog
        open={archiving !== null}
        onCancel={() => setArchiving(null)}
        onConfirm={archive}
        busy={archiving !== null && busyId === archiving._id}
        danger
        title={t("Archive this grievance?")}
        description={archiving ? `${archiving.subject} — ${t("It will disappear from every list. A director or superadmin can restore it from the audit log.")}` : undefined}
        confirmLabel={t("Archive")}
      />
    </div>
  );
}
