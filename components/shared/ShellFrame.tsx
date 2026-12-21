"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Briefcase, Mic, ScrollText, CircleUserRound } from "lucide-react";
import SidebarNav from "@/components/shared/SidebarNav";
import TopBar from "@/components/shared/TopBar";
import Drawer from "@/components/ui/Drawer";
import { useT } from "@/components/i18n/LanguageProvider";
import type { NavItem } from "@/lib/nav";
import { cn } from "@/lib/cn";

interface Props {
  navItems: NavItem[];
  roleLabel: string;
  userName: string;
  roleSlug: string;
  roles?: string[];
  initialAvatarUrl?: string;
  children: ReactNode;
}

/**
 * The responsive authenticated frame: persistent rail from lg, off-canvas
 * drawer below; body scrolls (no h-screen/overflow-hidden lock); community
 * members get a bottom tab bar on phones.
 */
export default function ShellFrame({ navItems, roleLabel, userName, roleSlug, roles, initialAvatarUrl, children }: Props) {
  const [open, setOpen] = useState(false);
  const isCommunity = roleSlug === "community";
  const common = { navItems, roleLabel, userName, roleSlug, initialAvatarUrl };
  return (
    <div className="min-h-dvh flex bg-(--bg) text-(--text)">
      <div className="hidden lg:flex shrink-0"><SidebarNav {...common} variant="rail" /></div>
      <Drawer open={open} onClose={() => setOpen(false)} side="left" widthClass="max-w-xs" className="p-0">
        <SidebarNav {...common} variant="drawer" onClose={() => setOpen(false)} />
      </Drawer>
      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar userName={userName} role={roleSlug} roles={roles} navItems={navItems} onMenu={() => setOpen(true)} />
        {/* --shell-bottom = extra bottom chrome below lg (community tab bar); fixed-height panels (chat) subtract it. */}
        <main className={cn("flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 [--shell-bottom:0px]", isCommunity && "pb-24 lg:pb-6 [--shell-bottom:4.75rem] lg:[--shell-bottom:0px]")}>{children}</main>
        {isCommunity && <MobileTabBar />}
      </div>
    </div>
  );
}

/** Community phones: the five things that matter, always one tap away. */
function MobileTabBar() {
  const t = useT();
  const pathname = usePathname();
  const tabs = [
    { href: "/community", label: "Home", Icon: Home, exact: true },
    { href: "/community/case-tracker", label: "My Cases", Icon: Briefcase },
    { href: "/community/speak-to-us", label: "Help", Icon: Mic, match: ["/community/sos", "/chat"] },
    { href: "/schemes", label: "Schemes", Icon: ScrollText, match: ["/livelihood"] },
    { href: "/community/profile", label: "Profile", Icon: CircleUserRound },
  ];
  return (
    <nav aria-label="Quick navigation" className="lg:hidden fixed inset-x-0 bottom-0 z-20 border-t bg-(--surface)/95 backdrop-blur-md" style={{ borderColor: "var(--sidebar-border)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <ul className="grid grid-cols-5">
        {tabs.map(({ href, label, Icon, exact, match }) => {
          const active = exact ? pathname === href : [href, ...(match ?? [])].some((m) => pathname === m || pathname.startsWith(m + "/"));
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined}
                className={cn("flex flex-col items-center justify-center gap-0.5 h-14 text-[11px] font-medium", active ? "text-(--accent)" : "text-(--muted)")}>
                <Icon size={20} strokeWidth={active ? 2.25 : 1.75} aria-hidden /><span>{t(label)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
