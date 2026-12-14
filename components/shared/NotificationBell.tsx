"use client";

import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { useT } from "@/components/i18n/LanguageProvider";
import { useToast } from "@/components/ui/ToastProvider";
import IconButton from "@/components/ui/IconButton";
import EmptyState from "@/components/ui/EmptyState";

interface Notif { _id: string; type: string; title: string; body?: string; link?: string; read: boolean; createdAt: string; }
const POLL_MS = 60_000;

function timeAgo(iso: string, t: (s: string) => string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const m = Math.floor(diff / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (m < 1) return t("Just now");
  if (m < 60) return `${m}m`;
  if (h < 24) return `${h}h`;
  if (d < 7) return `${d}d`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export default function NotificationBell() {
  const t = useT();
  const { toast } = useToast();
  const [items, setItems] = useState<Notif[]>([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const seededRef = useRef(false);

  async function load() {
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) return;
      const d = await res.json();
      setItems(d.notifications ?? []);
      setUnread(d.unread ?? 0);
      if (!seededRef.current) {
        seededRef.current = true;
        if ((d.unread ?? 0) > 0) toast(`${d.unread} ${t("new notification(s)")}`, "info");
      }
    } catch { /* ignore */ }
  }
  useEffect(() => {
    load();
    const id = setInterval(load, POLL_MS);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Contract kept: opening the panel marks everything read (PATCH { all: true }).
  async function markAllRead() {
    setUnread(0);
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    try { await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ all: true }) }); } catch { /* ignore */ }
  }

  return (
    <div className="relative">
      <IconButton icon={<Bell size={18} />} label={t("Notifications")} badge={unread} noTip
        aria-expanded={open} aria-haspopup="dialog"
        onClick={() => { setOpen((o) => !o); if (!open && unread > 0) markAllRead(); }} />
      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} aria-hidden />
          <div role="dialog" aria-label={t("Notifications")}
            className="absolute right-0 mt-1.5 z-30 w-[min(22rem,calc(100vw-1.5rem))] max-h-[70dvh] overflow-y-auto rounded-[var(--radius-card)] border bg-(--surface) border-(--border)"
            style={{ boxShadow: "var(--shadow-lg)" }}>
            <p className="px-3.5 py-2.5 text-xs uppercase tracking-wide font-semibold border-b border-(--border) sticky top-0 bg-(--surface) text-(--muted)">{t("Notifications")}</p>
            {items.length === 0 ? (
              <div className="p-3"><EmptyState size="sm" title={t("No notifications.")} /></div>
            ) : items.map((n) => {
              const inner = (
                <div className={`flex gap-3 px-3.5 py-2.5 border-b last:border-b-0 border-(--border) hover:bg-(--bg-secondary) transition-colors ${n.read ? "" : "bg-(--accent-subtle)/40"}`}>
                  <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.read ? "opacity-0" : ""}`} style={{ background: "var(--accent)" }} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-(--text) leading-snug">{n.title}</p>
                    {n.body && <p className="text-xs text-(--muted) mt-0.5 leading-snug">{n.body}</p>}
                  </div>
                  <span className="text-[11px] text-(--muted-2) shrink-0 tabular-nums">{timeAgo(n.createdAt, t)}</span>
                </div>
              );
              return n.link
                ? <a key={n._id} href={n.link} onClick={() => setOpen(false)} className="block">{inner}</a>
                : <div key={n._id}>{inner}</div>;
            })}
          </div>
        </>
      )}
    </div>
  );
}
