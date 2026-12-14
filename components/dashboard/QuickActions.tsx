import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { getServerT } from "@/lib/i18n-server";

export interface QuickAction { href: string; label: string; icon: ReactNode; description?: string }

/** Grid of shortcut cards at the foot of a dashboard. Server component. */
export default async function QuickActions({ items, title = "Quick actions" }: { items: QuickAction[]; title?: string }) {
  const t = await getServerT();
  return (
    <section aria-label={t(title)}>
      <h2 className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t(title)}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {items.map((i) => (
          <Link key={i.href + i.label} href={i.href}
            className="flex items-center gap-3 p-3.5 rounded-[var(--radius-control)] border border-(--border) bg-(--surface) hover:border-(--accent) transition-colors card-lift">
            <span className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>{i.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-(--text) truncate">{t(i.label)}</span>
              {i.description && <span className="block text-xs text-(--muted) truncate">{t(i.description)}</span>}
            </span>
            <ChevronRight size={16} className="text-(--muted) shrink-0" aria-hidden />
          </Link>
        ))}
      </div>
    </section>
  );
}
