import Link from "next/link";
import type { ReactNode } from "react";

export interface BarListItem {
  key: string;
  /** Visible row label — text tokens only; identity comes from the swatch. */
  label: ReactNode;
  value: number;
  /** Mark colour (CSS var). Defaults to the accent — one hue for one series. */
  color?: string;
  /** Optional drill-down. */
  href?: string;
  /** Plain-text label for aria/tooltips when `label` is a node. */
  text?: string;
}

/**
 * Ranked horizontal bars, one per row: label · bar · value. Plain HTML, so it
 * is server-safe, scales to any width, and reads as a list to assistive tech.
 * Marks follow the data-viz specs: ≤ 24 px thick, 4 px rounded data-end,
 * square at the baseline, recessive track; values in text tokens.
 */
export default function BarList({ items, max, unit = "", ariaLabel, showSwatch }: {
  items: BarListItem[];
  /** Scale ceiling. Defaults to the largest value. */
  max?: number;
  /** Appended to the value in tooltips (e.g. "cases"). */
  unit?: string;
  ariaLabel: string;
  /** Show a colour swatch before each label (when rows carry different colours). */
  showSwatch?: boolean;
}) {
  const ceiling = Math.max(1, max ?? Math.max(...items.map((i) => i.value), 0));
  return (
    <ul className="space-y-2" aria-label={ariaLabel}>
      {items.map((it) => {
        const pct = Math.max(0, Math.min(100, (it.value / ceiling) * 100));
        const plain = it.text ?? (typeof it.label === "string" ? it.label : "");
        const tip = `${plain}: ${it.value.toLocaleString("en-IN")}${unit ? ` ${unit}` : ""}`;
        const row = (
          <div className="grid grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto] items-center gap-3" title={tip}>
            <span className="min-w-0 flex items-center gap-2 text-sm text-(--text)">
              {showSwatch && <span aria-hidden className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: it.color ?? "var(--accent)" }} />}
              <span className="truncate">{it.label}</span>
            </span>
            <span className="block h-3.5 rounded-r-[4px] overflow-hidden" style={{ background: "var(--bg-secondary)" }} aria-hidden>
              <span className="block h-full rounded-r-[4px]" style={{ width: `${pct}%`, background: it.color ?? "var(--accent)", minWidth: it.value > 0 ? 3 : 0 }} />
            </span>
            <span className="text-sm font-semibold text-(--text) tabular-nums w-10 text-right">{it.value.toLocaleString("en-IN")}</span>
          </div>
        );
        return (
          <li key={it.key} aria-label={tip}>
            {it.href ? <Link href={it.href} className="block rounded-md -mx-1 px-1 hover:bg-(--bg-secondary) transition-colors">{row}</Link> : row}
          </li>
        );
      })}
    </ul>
  );
}
