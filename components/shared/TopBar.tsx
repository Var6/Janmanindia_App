"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, ChevronDown } from "lucide-react";
import ThemeToggle from "@/components/shared/ThemeToggle";
import NotificationBell from "@/components/shared/NotificationBell";
import IconButton from "@/components/ui/IconButton";
import { useT } from "@/components/i18n/LanguageProvider";
import { roleTone } from "@/lib/role-colors";
import { ROLE_LABELS, type NavItem } from "@/lib/nav";
import { cn } from "@/lib/cn";

interface Props { userName: string; role: string; roles?: string[]; navItems?: NavItem[]; onMenu?: () => void }

/**
 * Top bar. Renders breadcrumbs only — the page's own PageHeader owns the h1
 * (fixes the two-h1 audit finding). Hamburger opens the nav drawer below lg.
 */
export default function TopBar({ userName, role, roles, navItems = [], onMenu }: Props) {
  const t = useT();
  const pathname = usePathname();
  const crumbs = breadcrumbs(pathname, navItems, t);
  const current = crumbs[crumbs.length - 1];
  const parents = crumbs.slice(0, -1);

  return (
    <header className="sticky top-0 z-10 border-b flex items-center gap-2 px-3 sm:px-4 h-14 shrink-0 bg-(--surface)/85 backdrop-blur-md" style={{ borderColor: "var(--sidebar-border)" }}>
      {onMenu && <IconButton icon={<Menu size={20} />} label={t("Open menu")} noTip onClick={onMenu} className="lg:hidden -ml-1" />}
      <nav aria-label="Breadcrumb" className="min-w-0 flex-1 flex items-center gap-1 text-sm">
        {parents.map((c) => (
          <span key={c.href} className="hidden sm:flex items-center gap-1 min-w-0 text-(--muted)">
            <Link href={c.href} className="truncate hover:text-(--text) hover:underline underline-offset-2">{c.label}</Link>
            <span className="opacity-40" aria-hidden>›</span>
          </span>
        ))}
        <span className="truncate font-semibold text-(--text)" aria-current="page">{current?.label ?? t("Home")}</span>
      </nav>
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <span className="hidden md:inline text-xs text-(--text) font-medium truncate max-w-40">{userName}</span>
        <NotificationBell />
        <RoleSwitcher role={role} roles={roles} />
        <span className="hidden sm:inline-flex"><ThemeToggle /></span>
      </div>
    </header>
  );
}

/** Role badge; becomes a dropdown switcher for multi-role users (same POST + full navigation as before). */
function RoleSwitcher({ role, roles }: { role: string; roles?: string[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const tone = roleTone(role);
  const options = (roles ?? []).filter((r) => r !== "pending");
  const multi = options.length > 1;
  const label = ROLE_LABELS[role] ?? role;

  async function switchTo(next: string) {
    if (next === role) { setOpen(false); return; }
    setBusy(true); setErr(null);
    try {
      const res = await fetch("/api/auth/switch-role", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: next }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.redirectTo) window.location.href = d.redirectTo;   // full navigation: server re-reads the new active role
      else { setBusy(false); setErr(d.error ?? t("Could not switch role.")); }
    } catch { setBusy(false); setErr(t("Could not switch role.")); }
  }

  const pill = "px-2.5 h-7 rounded-full text-[11px] font-bold tracking-wide whitespace-nowrap inline-flex items-center gap-1";
  if (!multi) return <span className={pill} style={{ background: tone.bg, color: tone.fg }}>{t(label)}</span>;
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} disabled={busy} aria-haspopup="menu" aria-expanded={open}
        className={cn(pill, "transition-opacity hover:opacity-80 disabled:opacity-60")} style={{ background: tone.bg, color: tone.fg }}>
        {busy ? "…" : t(label)}<ChevronDown size={12} aria-hidden />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} aria-hidden />
          <div role="menu" className="absolute right-0 mt-1.5 z-30 min-w-48 rounded-[var(--radius-card)] border overflow-hidden bg-(--surface) border-(--border)" style={{ boxShadow: "var(--shadow-lg)" }}>
            <p className="px-3 py-2 text-[11px] uppercase tracking-wide font-semibold border-b text-(--muted) border-(--border)">{t("Switch role")}</p>
            {options.map((r) => {
              const p = roleTone(r); const active = r === role;
              return (
                <button key={r} role="menuitem" type="button" onClick={() => switchTo(r)} className="w-full flex items-center justify-between gap-3 px-3 py-2 text-sm text-left transition-colors hover:bg-(--bg-secondary)">
                  <span className="flex items-center gap-2"><span className="w-2 h-2 rounded-full shrink-0" style={{ background: p.dot }} /><span className="text-(--text)">{t(ROLE_LABELS[r] ?? r)}</span></span>
                  {active && <span className="text-[11px]" style={{ color: "var(--accent)" }}>✓</span>}
                </button>
              );
            })}
            {err && <p className="px-3 py-2 text-xs border-t" style={{ color: "var(--error-text)", borderColor: "var(--border)" }}>{err}</p>}
          </div>
        </>
      )}
    </div>
  );
}

/** Crumbs from the URL, labelled by the sidebar's own (translated) labels when a segment is a nav target. */
function breadcrumbs(pathname: string, navItems: NavItem[], t: (s: string) => string): { label: string; href: string }[] {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return [{ label: t("Home"), href: "/" }];
  const byHref = new Map(navItems.map((i) => [i.href, i.label]));
  return parts.map((p, i) => {
    const href = "/" + parts.slice(0, i + 1).join("/");
    const nav = byHref.get(href);
    const label = nav ? t(nav) : /^[a-f\d]{24}$/i.test(p) ? t("Detail") : t(p.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()));
    return { label, href };
  });
}
