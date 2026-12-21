import { fmtNum, niceMax } from "./scale";

export interface ColumnDatum {
  key: string;
  /** Short axis label (e.g. "Jan"). */
  label: string;
  value: number;
  /** Longer name for the tooltip / aria (e.g. "January 2026"). Defaults to label. */
  name?: string;
}

/**
 * Single-series vertical bars in one hue — the trend-over-time form. Plain
 * HTML/CSS (no SVG) so labels stay crisp at any card width and the chart reads
 * as a list to assistive tech. Columns ≤ 24 px with 4 px rounded caps, square
 * at the baseline; 3 solid hairline gridlines; only the latest and the highest
 * columns carry a value label (the rest live in the tooltip). Server-safe: no hooks.
 */
export default function ColumnChart({ data, ariaLabel, title, unit = "", height = 140 }: {
  data: ColumnDatum[];
  ariaLabel: string;
  title: string;
  unit?: string;
  /** Plot height in px (excluding the axis label row). */
  height?: number;
}) {
  const maxVal = Math.max(0, ...data.map((d) => d.value));
  const yMax = niceMax(maxVal);
  const lastIdx = data.length - 1;
  const maxIdx = data.reduce((best, d, i) => (d.value > (data[best]?.value ?? -1) ? i : best), 0);

  return (
    <figure className="m-0">
      <figcaption className="sr-only">{title}</figcaption>
      {/* 18 px of headroom so a 100 % column's value label never clips */}
      <div className="relative pt-[18px]" style={{ height: height + 18 }}>
        <div className="relative h-full">
          {[0, 50, 100].map((p) => (
            <div key={p} aria-hidden className="absolute inset-x-0 border-t border-(--border)" style={{ bottom: `${p}%` }} />
          ))}
          <ul aria-label={ariaLabel} className="absolute inset-0 flex items-stretch gap-1 sm:gap-2">
            {data.map((d, i) => {
              const pct = Math.max(0, Math.min(100, (d.value / yMax) * 100));
              const name = d.name ?? d.label;
              const tip = `${name}: ${fmtNum(d.value)}${unit ? ` ${unit}` : ""}`;
              const labelled = d.value > 0 && (i === lastIdx || i === maxIdx);
              return (
                <li key={d.key} className="relative flex-1 min-w-0" title={tip} aria-label={tip}>
                  {labelled && (
                    <span aria-hidden className="absolute left-0 right-0 text-center text-[11px] font-semibold text-(--text) tabular-nums leading-none"
                      style={{ bottom: `calc(${pct}% + 4px)` }}>{fmtNum(d.value)}</span>
                  )}
                  <span aria-hidden className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full max-w-6 rounded-t-[4px]"
                    style={{ height: `${pct}%`, background: "var(--accent)", minHeight: d.value > 0 ? 3 : 0 }} />
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div className="flex gap-1 sm:gap-2 mt-1.5" aria-hidden>
        {data.map((d) => (
          <span key={d.key} className="flex-1 min-w-0 text-center text-[10px] sm:text-[11px] text-(--muted) truncate">{d.label}</span>
        ))}
      </div>
    </figure>
  );
}
