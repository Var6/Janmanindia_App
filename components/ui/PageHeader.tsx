import type { ReactNode } from "react";

/**
 * Page header — the one h1 on a page. Warm band with an icon chip, optional
 * eyebrow, title, subtitle and an actions slot (children). Actions stay
 * visible on mobile (they wrap under the title) — never hide a primary CTA.
 */
export default function PageHeader({ icon, eyebrow, title, subtitle, children }: {
  icon?: ReactNode; eyebrow?: string; title: string; subtitle?: ReactNode; children?: ReactNode;
}) {
  return (
    <div className="page-hero px-5 sm:px-6 py-5 flex items-center justify-between gap-4 flex-wrap">
      <div className="flex items-center gap-4 min-w-0">
        {icon != null && (
          <span className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0"
            style={{ background: "color-mix(in srgb, var(--accent) 12%, var(--surface))", border: "1px solid color-mix(in srgb, var(--accent) 25%, transparent)", color: "var(--accent)" }}>
            {icon}
          </span>
        )}
        <div className="min-w-0">
          {eyebrow && <p className="text-[11px] font-bold uppercase tracking-widest mb-0.5" style={{ color: "var(--accent)" }}>{eyebrow}</p>}
          <h1 className="text-2xl font-bold text-(--text) leading-tight">{title}</h1>
          {subtitle && <p className="text-sm text-(--muted) mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {children && <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">{children}</div>}
    </div>
  );
}
