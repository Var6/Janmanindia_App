"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface TabItem {
  id: string; label: ReactNode; count?: number; icon?: ReactNode; href?: string;
  /** With href: light up on the exact path only (no prefix match) — for a hub tab whose siblings are nested under it. */
  exact?: boolean;
}

interface Props {
  items: TabItem[];
  /** Controlled value for state tabs. Ignored when items carry `href`. */
  value?: string;
  onChange?: (id: string) => void;
  variant?: "segmented" | "underline";
  size?: "sm" | "md";
  ariaLabel?: string;
  className?: string;
}

/**
 * One tab strip for the 13+ hand-rolled ones. Two visual variants; works as
 * state tabs (value/onChange) or as links (href + pathname). Scrolls
 * horizontally on narrow screens instead of wrapping or clipping.
 */
export default function Tabs({ items, value, onChange, variant = "segmented", size = "md", ariaLabel, className }: Props) {
  const pathname = usePathname();
  const isActive = (it: TabItem) => it.href ? (pathname === it.href || (!it.exact && pathname.startsWith(it.href + "/"))) : it.id === value;
  const base = cn("inline-flex items-center gap-1.5 whitespace-nowrap font-semibold transition-colors shrink-0",
    size === "sm" ? "text-xs px-3 h-8" : "text-sm px-3.5 h-9");
  const seg = (active: boolean) => cn(base, "rounded-[calc(var(--radius-control)-2px)]",
    active ? "bg-(--accent) text-(--accent-contrast) shadow-[var(--shadow-xs)]" : "text-(--muted) hover:text-(--text)");
  const und = (active: boolean) => cn(base, "border-b-2 -mb-px rounded-none px-2",
    active ? "border-(--accent) text-(--text)" : "border-transparent text-(--muted) hover:text-(--text) hover:border-(--border)");
  const cls = variant === "segmented" ? seg : und;
  const wrap = variant === "segmented"
    ? "inline-flex gap-1 p-1 rounded-[var(--radius-control)] border border-(--border) bg-(--bg-secondary) max-w-full overflow-x-auto"
    : "flex gap-1 border-b border-(--border) overflow-x-auto";
  return (
    <div role="tablist" aria-label={ariaLabel} className={cn(wrap, className)}>
      {items.map((it) => {
        const active = isActive(it);
        const inner = (
          <>
            {it.icon}<span>{it.label}</span>
            {typeof it.count === "number" && (
              <span className={cn("rounded-full px-1.5 text-[11px] leading-4 font-bold", active && variant === "segmented" ? "bg-white/20" : "")}
                style={active && variant === "segmented" ? undefined : { background: "var(--bg-secondary)", color: "var(--muted)" }}>{it.count}</span>
            )}
          </>
        );
        return it.href ? (
          <Link key={it.id} href={it.href} role="tab" aria-selected={active} aria-current={active ? "page" : undefined} className={cls(active)}>{inner}</Link>
        ) : (
          <button key={it.id} type="button" role="tab" aria-selected={active} onClick={() => onChange?.(it.id)} className={cls(active)}>{inner}</button>
        );
      })}
    </div>
  );
}
