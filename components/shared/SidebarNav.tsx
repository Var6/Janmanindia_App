"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  Home, Briefcase, Bell, CircleAlert, BookOpen, FileText, Upload, MessageSquare, Search, Calendar, UsersRound, RefreshCw,
  Receipt, Clock, IndianRupee, Settings, Shield, Mic, Scale, Gavel, FolderOpen, Building2, Target, Compass, ScrollText, Flame,
  Inbox, Award, CircleUserRound, CreditCard, TrendingUp, FilePlus2, BarChart3, UserPlus, UserMinus, ChevronsLeft, ChevronsRight,
  LogOut, Languages, Sun, Moon, X, type LucideIcon,
} from "lucide-react";
import { useT, useLang } from "@/components/i18n/LanguageProvider";
import { useTheme } from "@/components/ui/ThemeProvider";
import { playChime } from "@/lib/notify-sound";
import { activeNavHref, type NavItem, type NavIcon } from "@/lib/nav";
import { cn } from "@/lib/cn";

export type { NavItem } from "@/lib/nav";

const ICONS: Record<NavIcon, LucideIcon> = {
  home: Home, briefcase: Briefcase, bell: Bell, alert: CircleAlert, book: BookOpen, document: FileText, upload: Upload,
  chat: MessageSquare, search: Search, calendar: Calendar, users: UsersRound, refresh: RefreshCw, receipt: Receipt, clock: Clock,
  currency: IndianRupee, settings: Settings, shield: Shield, mic: Mic, scale: Scale, gavel: Gavel, folder: FolderOpen,
  building: Building2, target: Target, compass: Compass, scroll: ScrollText, flame: Flame, inbox: Inbox, award: Award,
  "file-text": FileText, "user-circle": CircleUserRound, "credit-card": CreditCard, "users-team": UsersRound,
  "trending-up": TrendingUp, "file-plus": FilePlus2, "bar-chart": BarChart3, "user-plus": UserPlus, "user-minus": UserMinus,
};

interface Props {
  navItems: NavItem[];
  roleLabel: string;
  userName: string;
  roleSlug: string;
  initialAvatarUrl?: string;
  /** "rail" = persistent desktop sidebar (collapsible); "drawer" = mobile off-canvas (always expanded). */
  variant?: "rail" | "drawer";
  /** Drawer only: close the drawer (called after navigation / on ✕). */
  onClose?: () => void;
}

export default function SidebarNav({ navItems, roleLabel, userName, roleSlug, initialAvatarUrl, variant = "rail", onClose }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const t = useT();
  const { lang, setLang } = useLang();
  const { theme, toggleTheme } = useTheme();
  const isDrawer = variant === "drawer";
  const profileHref = `/${roleSlug}/profile`;

  const [collapsedPref, setCollapsedPref] = useState(false);
  const collapsed = !isDrawer && collapsedPref;
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(initialAvatarUrl);
  const [unreadChat, setUnreadChat] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const prevUnread = useRef<number | null>(null);

  // Collapse preference persists across navigations (rail only).
  useEffect(() => { if (window.localStorage.getItem("sb_collapsed") === "1") setCollapsedPref(true); }, []);
  const setCollapsed = (v: boolean) => { setCollapsedPref(v); window.localStorage.setItem("sb_collapsed", v ? "1" : "0"); };

  // Refresh avatar when the window regains focus (new photo uploaded in another tab).
  useEffect(() => {
    const onFocus = () => { fetch("/api/users/me").then((r) => r.json()).then((d) => setAvatarUrl(d.user?.avatarUrl ?? undefined)).catch(() => {}); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  // Poll unread chat (visible tab only); chime when the count rises, never on first poll or on /chat.
  useEffect(() => {
    let cancelled = false;
    const tick = () => {
      if (document.hidden) return;
      fetch("/api/chat/unread").then((r) => r.json()).then((d) => {
        if (cancelled || typeof d.total !== "number") return;
        setUnreadChat(d.total);
        if (prevUnread.current !== null && d.total > prevUnread.current && !pathname.startsWith("/chat")) playChime();
        prevUnread.current = d.total;
      }).catch(() => {});
    };
    tick();
    const id = setInterval(tick, 15000);
    const onVis = () => { if (!document.hidden) tick(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { cancelled = true; clearInterval(id); document.removeEventListener("visibilitychange", onVis); };
  }, [pathname]);

  const handleLogout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.push("/");
  }, [router]);

  const activeHref = activeNavHref(navItems, pathname);
  const initials = userName.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase();

  // Group preserving order; items without a section come first.
  const groups: { section?: string; items: NavItem[] }[] = [];
  for (const it of navItems) {
    const last = groups[groups.length - 1];
    if (last && last.section === it.section) last.items.push(it); else groups.push({ section: it.section, items: [it] });
  }

  const Item = ({ item }: { item: NavItem }) => {
    const Icon = ICONS[item.icon] ?? FileText;
    const active = item.href === activeHref;
    const unread = item.href === "/chat" && unreadChat > 0 ? unreadChat : 0;
    return (
      <Link href={item.href} onClick={onClose} aria-current={active ? "page" : undefined}
        data-tip={collapsed ? t(item.label) : undefined} data-tip-side="bottom"
        className={cn("group flex items-center rounded-[var(--radius-control)] text-[13px] font-medium transition-colors min-h-10",
          collapsed ? "justify-center px-0" : "gap-2.5 px-2.5",
          active ? "bg-(--sidebar-active-bg) text-(--sidebar-active-text)" : "text-(--muted) hover:bg-(--sidebar-hover) hover:text-(--text)")}>
        <span className={cn("relative shrink-0", active ? "text-(--sidebar-active-text)" : "text-(--sidebar-icon) group-hover:text-(--text)")}>
          <Icon size={18} strokeWidth={1.75} aria-hidden />
          {unread > 0 && collapsed && <Dot n={unread} className="absolute -top-1 -right-1" />}
        </span>
        {!collapsed && <span className="truncate">{t(item.label)}</span>}
        {!collapsed && unread > 0 && <Dot n={unread} className="ml-auto" />}
      </Link>
    );
  };

  return (
    <aside className={cn("flex flex-col text-(--text)", isDrawer ? "h-full w-full" : cn("sticky top-0 h-dvh shrink-0 border-r transition-[width] duration-200 ease-out", collapsed ? "w-[68px]" : "w-60"))}
      style={{ background: "var(--sidebar)", borderColor: "var(--sidebar-border)" }}>
      {/* Brand row */}
      <div className={cn("flex items-center border-b h-14 shrink-0", collapsed ? "justify-center px-2" : "px-3 gap-2")} style={{ borderColor: "var(--sidebar-border)" }}>
        <Link href={`/${roleSlug}`} onClick={onClose} className="flex items-center gap-2.5 min-w-0 flex-1 rounded-lg" aria-label="Janman — home">
          <img src="/logo.png" alt="" className="w-9 h-9 rounded-lg object-contain shrink-0" style={{ border: "1px solid var(--border)" }} />
          {!collapsed && (
            <span className="min-w-0 text-left">
              <span className="block text-sm font-bold leading-none tracking-tight">Janman</span>
              <span className="block text-[11px] text-(--muted) mt-0.5 truncate uppercase tracking-wide">{t(roleLabel)}</span>
            </span>
          )}
        </Link>
        {isDrawer ? (
          <button type="button" onClick={onClose} aria-label={t("Close menu")} className="w-9 h-9 rounded-lg flex items-center justify-center text-(--muted) hover:bg-(--sidebar-hover)"><X size={18} /></button>
        ) : !collapsed && (
          <button type="button" onClick={() => setCollapsed(true)} aria-label={t("Collapse sidebar")} data-tip={t("Collapse sidebar")} data-tip-side="bottom"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-(--muted) hover:bg-(--sidebar-hover)"><ChevronsLeft size={16} /></button>
        )}
      </div>
      {collapsed && (
        <button type="button" onClick={() => setCollapsed(false)} aria-label={t("Expand sidebar")} data-tip={t("Expand sidebar")} data-tip-side="bottom"
          className="mx-auto mt-2 w-8 h-8 rounded-lg flex items-center justify-center text-(--muted) hover:bg-(--sidebar-hover)"><ChevronsRight size={16} /></button>
      )}

      {/* Navigation (grouped) */}
      <nav className="flex-1 px-2 py-2 overflow-y-auto overflow-x-hidden" aria-label="Primary">
        {groups.map((g, gi) => (
          <div key={gi} className={gi > 0 ? "mt-3" : ""}>
            {g.section && (collapsed
              ? <div className="mx-2 my-2 border-t" style={{ borderColor: "var(--sidebar-border)" }} aria-hidden />
              : <p className="px-2.5 mb-1 text-[11px] font-semibold uppercase tracking-wider text-(--muted-2)">{t(g.section)}</p>)}
            <div className="space-y-0.5">{g.items.map((it) => <Item key={it.href + it.label} item={it} />)}</div>
          </div>
        ))}
      </nav>

      {/* Footer: avatar menu (Profile · Language · Theme · Sign out) */}
      <div className="relative px-2 py-2 border-t shrink-0" style={{ borderColor: "var(--sidebar-border)" }}>
        <button type="button" onClick={() => setMenuOpen((o) => !o)} aria-haspopup="menu" aria-expanded={menuOpen}
          className={cn("flex items-center w-full rounded-[var(--radius-control)] hover:bg-(--sidebar-hover) transition-colors", collapsed ? "justify-center py-1.5" : "gap-2.5 px-2 py-1.5")}>
          <span className="w-8 h-8 rounded-full shrink-0 overflow-hidden flex items-center justify-center text-xs font-bold" style={{ background: avatarUrl ? "transparent" : "var(--accent-muted)", color: "var(--sidebar-active-text)" }}>
            {avatarUrl ? <img src={avatarUrl} alt={userName} className="w-full h-full object-cover" /> : initials}
          </span>
          {!collapsed && (
            <span className="min-w-0 flex-1 text-left">
              <span className="block text-xs font-semibold truncate leading-none">{userName}</span>
              <span className="block text-[11px] text-(--muted) mt-0.5 truncate">{t(roleLabel)}</span>
            </span>
          )}
        </button>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} aria-hidden />
            <div role="menu" className="absolute z-40 bottom-[calc(100%+4px)] left-2 w-60 rounded-[var(--radius-card)] border bg-(--surface) border-(--border) p-1.5" style={{ boxShadow: "var(--shadow-lg)" }}>
              <MenuItem href={profileHref} onClick={() => { setMenuOpen(false); onClose?.(); }} icon={<CircleUserRound size={16} />}>{t("My Profile")}</MenuItem>
              <MenuItem onClick={() => { setMenuOpen(false); setLang(lang === "en" ? "hi" : "en"); }} icon={<Languages size={16} />} trailing={<span className="text-xs text-(--muted)">{lang === "en" ? "हिन्दी" : "English"}</span>}>{t("Language")}</MenuItem>
              <MenuItem onClick={() => { setMenuOpen(false); toggleTheme(); }} icon={theme === "dark" ? <Sun size={16} /> : <Moon size={16} />} trailing={<span className="text-xs text-(--muted)">{theme === "dark" ? t("Light") : t("Dark")}</span>}>{t("Theme")}</MenuItem>
              <div className="my-1 border-t border-(--border)" />
              <MenuItem onClick={() => { setMenuOpen(false); handleLogout(); }} icon={<LogOut size={16} />} danger>{t("Sign out")}</MenuItem>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}

function Dot({ n, className }: { n: number; className?: string }) {
  return <span className={cn("min-w-4 h-4 px-1 rounded-full text-[10px] font-bold leading-4 text-center", className)} style={{ background: "var(--error)", color: "white" }}>{n > 99 ? "99+" : n}</span>;
}

function MenuItem({ href, onClick, icon, trailing, danger, children }: { href?: string; onClick?: () => void; icon: ReactNode; trailing?: ReactNode; danger?: boolean; children: ReactNode }) {
  const cls = cn("w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--radius-control)] text-sm text-left transition-colors",
    danger ? "text-(--error-text) hover:bg-(--error-bg)" : "text-(--text) hover:bg-(--bg-secondary)");
  const inner = <><span className="text-(--muted) shrink-0">{icon}</span><span className="flex-1 truncate">{children}</span>{trailing}</>;
  return href ? <Link role="menuitem" href={href} onClick={onClick} className={cls}>{inner}</Link> : <button role="menuitem" type="button" onClick={onClick} className={cls}>{inner}</button>;
}
