import Link from "next/link";
import { fmtNum } from "./scale";

export interface DonutSlice {
  key: string;
  label: string;
  value: number;
  /** Mark colour (CSS var). */
  color: string;
  /** Optional drill-down. */
  href?: string;
}

/**
 * Part-to-whole ring with the total in the middle and a legend that carries
 * label · value · share for every slice, so colour is never the only channel.
 * The ring is SVG with an equal-aspect viewBox (no distortion); the legend and
 * the centre figure are HTML, so text stays crisp at any size. Server-safe.
 */
export default function DonutChart({ slices, ariaLabel, centerLabel, unit = "", size = 148, thickness = 18 }: {
  slices: DonutSlice[];
  ariaLabel: string;
  /** Small caption under the centre total (e.g. "cases"). */
  centerLabel?: string;
  /** Appended to values in tooltips. */
  unit?: string;
  size?: number;
  thickness?: number;
}) {
  const sum = slices.reduce((a, s) => a + s.value, 0);
  const r = 50 - thickness / 2;
  const C = 2 * Math.PI * r;
  const visible = slices.filter((s) => s.value > 0);
  const gap = visible.length > 1 ? 1.5 : 0;
  const lens = visible.map((s) => (sum ? (s.value / sum) * C : 0));
  // Each arc starts where the previous ones end (pure: no mutable cursor during render).
  const starts = lens.map((_, i) => lens.slice(0, i).reduce((a, b) => a + b, 0));
  const arcs = visible.map((s, i) => {
    const len = Math.max(0, lens[i] - gap);
    return { ...s, dash: `${len} ${C - len}`, offset: -starts[i], share: sum ? Math.round((s.value / sum) * 100) : 0 };
  });

  return (
    <figure className="m-0 flex flex-col sm:flex-row items-center gap-5">
      <figcaption className="sr-only">{ariaLabel}</figcaption>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={ariaLabel} className="-rotate-90">
          <circle cx="50" cy="50" r={r} fill="none" stroke="var(--bg-secondary)" strokeWidth={thickness} />
          {arcs.map((a) => (
            <circle key={a.key} cx="50" cy="50" r={r} fill="none" stroke={a.color} strokeWidth={thickness}
              strokeDasharray={a.dash} strokeDashoffset={a.offset}>
              <title>{`${a.label}: ${fmtNum(a.value)}${unit ? ` ${unit}` : ""} (${a.share}%)`}</title>
            </circle>
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-2xl font-bold text-(--text) tabular-nums leading-none">{fmtNum(sum)}</span>
          {centerLabel && <span className="text-[11px] text-(--muted) mt-1">{centerLabel}</span>}
        </div>
      </div>

      <ul className="flex-1 min-w-0 w-full space-y-1" aria-label={ariaLabel}>
        {slices.map((s) => {
          const share = sum ? Math.round((s.value / sum) * 100) : 0;
          const tip = `${s.label}: ${fmtNum(s.value)}${unit ? ` ${unit}` : ""} (${share}%)`;
          const row = (
            <>
              <span aria-hidden className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: s.color }} />
              <span className="flex-1 min-w-0 truncate text-sm text-(--text)">{s.label}</span>
              <span className="text-sm font-semibold text-(--text) tabular-nums">{fmtNum(s.value)}</span>
              <span className="w-10 text-right text-xs text-(--muted) tabular-nums">{share}%</span>
            </>
          );
          return (
            <li key={s.key} title={tip} aria-label={tip}>
              {s.href
                ? <Link href={s.href} className="flex items-center gap-2 rounded-md -mx-1 px-1 py-1 hover:bg-(--bg-secondary) transition-colors">{row}</Link>
                : <div className="flex items-center gap-2 py-1">{row}</div>}
            </li>
          );
        })}
      </ul>
    </figure>
  );
}
