import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import Badge from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import { getServerT } from "@/lib/i18n-server";
import type { Tone } from "@/lib/status-tones";
import { cn } from "@/lib/cn";

/**
 * A work queue on a dashboard: h2 title, count pill, "View all" link, ≤5 rows
 * (the caller slices) or a compact empty state. Server component — strings are
 * English source and translated here.
 */
export default async function QueueCard({ id, title, count, tone = "neutral", href, hrefLabel = "View all", description, action, empty, children }: {
  id?: string; title: string; count: number; tone?: Tone; href?: string; hrefLabel?: string; description?: string; action?: ReactNode;
  empty: { title: string; description?: string; icon?: ReactNode; action?: ReactNode }; children?: ReactNode;
}) {
  const t = await getServerT();
  return (
    <section id={id} className="rounded-[var(--radius-card)] border border-(--border) bg-(--surface) overflow-hidden scroll-mt-20" style={{ boxShadow: "var(--shadow-sm)" }}>
      <header className="px-4 sm:px-5 py-3 border-b border-(--border) flex items-center justify-between gap-3">
        <div className="min-w-0 flex items-center gap-2">
          <h2 className="text-sm font-bold text-(--text) truncate">{t(title)}</h2>
          {count > 0 && <Badge tone={tone}>{count}</Badge>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {action}
          {href && (
            <Link href={href} className="text-xs font-semibold inline-flex items-center gap-1 hover:underline underline-offset-2" style={{ color: "var(--accent)" }}>
              {t(hrefLabel)}<ArrowRight size={12} aria-hidden />
            </Link>
          )}
        </div>
      </header>
      {description && <p className="px-4 sm:px-5 pt-3 text-xs text-(--muted)">{t(description)}</p>}
      {count === 0 ? (
        <div className="p-3"><EmptyState size="sm" icon={empty.icon} title={t(empty.title)} description={empty.description ? t(empty.description) : undefined} action={empty.action} /></div>
      ) : (
        <div className="divide-y divide-(--border)">{children}</div>
      )}
    </section>
  );
}

/** One row in a QueueCard. Use `href` only when the row has no inner buttons/links. */
export function QueueRow({ href, leading, title, meta, trailing, className }: {
  href?: string; leading?: ReactNode; title: ReactNode; meta?: ReactNode; trailing?: ReactNode; className?: string;
}) {
  const inner = (
    <>
      {leading && <span className="shrink-0">{leading}</span>}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-(--text) truncate">{title}</p>
        {meta && <p className="text-xs text-(--muted) mt-0.5 truncate">{meta}</p>}
      </div>
      {trailing && <div className="shrink-0 flex items-center gap-2 flex-wrap justify-end">{trailing}</div>}
    </>
  );
  const cls = cn("px-4 sm:px-5 py-3 flex items-center gap-3", href && "hover:bg-(--bg-secondary) transition-colors", className);
  return href ? <Link href={href} className={cls}>{inner}</Link> : <div className={cls}>{inner}</div>;
}
