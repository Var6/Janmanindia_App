import { fmtNum, niceMax } from "./scale";

export interface LinePoint {
  key: string;
  /** Short axis label (e.g. "Jan"). */
  label: string;
  value: number;
  /** Longer name for the tooltip / aria (e.g. "January 2026"). Defaults to label. */
  name?: string;
}

/**
 * Single-series line with a soft area fill — the trend-over-time form for a
 * longer window (12 months). The path is SVG stretched to the plot box
 * (non-scaling stroke keeps it 2 px everywhere); points, value labels and the
 * axis are HTML so text never scales. Points sit at band centres, which is
 * exactly where the flex axis labels land. Server-safe: no hooks.
 */
export default function LineChart({ data, ariaLabel, title, unit = "", height = 140, color = "var(--accent)" }: {
  data: LinePoint[];
  ariaLabel: string;
  title: string;
  unit?: string;
  /** Plot height in px (excluding the axis label row). */
  height?: number;
  color?: string;
}) {
  const n = data.length;
  const maxVal = Math.max(0, ...data.map((d) => d.value));
  const yMax = niceMax(maxVal);
  const x = (i: number) => ((i + 0.5) / n) * 100;
  const y = (v: number) => 100 - (v / yMax) * 100;
  const pts = data.map((d, i) => [x(i), y(d.value)] as const);
  const line = pts.map(([px, py], i) => `${i ? "L" : "M"}${px} ${py}`).join(" ");
  const area = n ? `${line} L${x(n - 1)} 100 L${x(0)} 100 Z` : "";
  const lastIdx = n - 1;
  const maxIdx = data.reduce((best, d, i) => (d.value > (data[best]?.value ?? -1) ? i : best), 0);

  return (
    <figure className="m-0">
      <figcaption className="sr-only">{title}</figcaption>
      {/* 18 px of headroom so a 100 % point's value label never clips */}
      <div className="relative pt-[18px]" style={{ height: height + 18 }}>
        <div className="relative h-full">
          {[0, 50, 100].map((p) => (
            <div key={p} aria-hidden className="absolute inset-x-0 border-t border-(--border)" style={{ bottom: `${p}%` }} />
          ))}
          {n > 0 && (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden>
              <path d={area} fill={color} opacity="0.12" />
              <path d={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
            </svg>
          )}
          <ul aria-label={ariaLabel} className="absolute inset-0 m-0 p-0 list-none">
            {data.map((d, i) => {
              const name = d.name ?? d.label;
              const tip = `${name}: ${fmtNum(d.value)}${unit ? ` ${unit}` : ""}`;
              const labelled = d.value > 0 && (i === lastIdx || i === maxIdx);
              return (
                <li key={d.key} className="absolute w-0 h-0" style={{ left: `${x(i)}%`, bottom: `${(d.value / yMax) * 100}%` }} title={tip} aria-label={tip}>
                  <span aria-hidden className="absolute left-0 bottom-0 w-2 h-2 rounded-full -translate-x-1/2 translate-y-1/2"
                    style={{ background: color, boxShadow: "0 0 0 2px var(--surface)" }} />
                  {labelled && (
                    <span aria-hidden className="absolute left-0 bottom-0 -translate-x-1/2 -translate-y-2 text-[11px] font-semibold text-(--text) tabular-nums leading-none whitespace-nowrap">
                      {fmtNum(d.value)}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div className="flex mt-1.5" aria-hidden>
        {data.map((d) => (
          <span key={d.key} className="flex-1 min-w-0 text-center text-[10px] sm:text-[11px] text-(--muted) truncate">{d.label}</span>
        ))}
      </div>
    </figure>
  );
}
