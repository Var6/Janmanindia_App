import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { TONE_STYLE, type Tone } from "@/lib/status-tones";

/**
 * KPI tile: label, big number, icon chip, optional hint. Pass `tone` to pick
 * colours from the shared status palette (preferred) or raw `accent`/`bg`.
 * With `href` the whole tile is a link to its queue.
 */
export default function StatCard({ label, value, icon, accent, bg, href, highlight = false, tone, hint }: {
  label: string; value: ReactNode; icon?: ReactNode; accent?: string; bg?: string; href?: string; highlight?: boolean; tone?: Tone; hint?: ReactNode;
}) {
  const ts = tone ? TONE_STYLE[tone] : null;
  const a = accent ?? ts?.color ?? "var(--accent)";
  const b = bg ?? ts?.background ?? "var(--accent-subtle)";
  const inner = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-(--muted) truncate">{label}</p>
        {icon != null && (
          <span className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0" style={{ background: b, color: a }}>{icon}</span>
        )}
      </div>
      <div>
        <p className="text-2xl sm:text-3xl font-bold tabular-nums leading-none" style={{ color: highlight ? a : "var(--text)" }}>{value}</p>
        {hint && <p className="text-[11px] text-(--muted) mt-1.5 truncate">{hint}</p>}
      </div>
    </>
  );
  const cls = "rounded-[var(--radius-card)] border border-(--border) p-4 sm:p-5 flex flex-col gap-3 min-w-0";
  const style = { background: "var(--surface)", boxShadow: "var(--shadow-sm)" } as CSSProperties;
  return href ? (
    <Link href={href} className={`${cls} card-lift transition-colors hover:border-(--accent)`} style={style}>{inner}</Link>
  ) : (
    <div className={cls} style={style}>{inner}</div>
  );
}
