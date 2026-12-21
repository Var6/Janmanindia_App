/** Nice ceiling for a value axis: 1, 2, 2.5, 5 × 10ⁿ steps, at least 4. */
export function niceMax(v: number): number {
  if (v <= 4) return 4;
  const mag = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) { const c = m * mag; if (c >= v) return c; }
  return 10 * mag;
}

/** en-IN number formatting shared by the chart labels. */
export const fmtNum = (v: number) => v.toLocaleString("en-IN");

/** Solid mark colour per status tone (the badge tokens are text/background pairs). */
export const TONE_MARK = {
  neutral: "var(--muted-2)",
  accent:  "var(--accent)",
  info:    "var(--info)",
  success: "var(--success)",
  warning: "var(--warning)",
  error:   "var(--error)",
} as const;

/** Ordered categorical palette for series that are not statuses (max 6). */
export const SERIES_COLORS = [
  "var(--accent)",
  "var(--accent-3)",
  "var(--info)",
  "var(--success)",
  "var(--warning)",
  "var(--muted-2)",
] as const;
