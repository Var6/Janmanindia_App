import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A page section: an h2 heading row (title · optional badge · description ·
 * right-hand action) above arbitrary content. Pages are h1 (PageHeader) →
 * sections (h2) → cards (h3), which fixes the double-h1 / flat-hierarchy audit
 * findings. Not collapsible — use CollapsibleSection for that.
 */
export default function Section({ title, description, badge, action, children, className }: {
  title: ReactNode; description?: ReactNode; badge?: ReactNode; action?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section className={cn("space-y-3", className)}>
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-(--muted) flex items-center gap-2">
            {title}{badge}
          </h2>
          {description && <p className="text-sm text-(--muted) mt-0.5">{description}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
}
