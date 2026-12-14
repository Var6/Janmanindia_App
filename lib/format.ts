/** Small display helpers shared by dashboards and lists (en-IN locale). */
export function fmtDate(d: Date | string | number | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string {
  if (!d) return "—";
  const dt = new Date(d);
  return Number.isNaN(dt.getTime()) ? "—" : dt.toLocaleDateString("en-IN", opts);
}
export const inr = (n: number | null | undefined) => `₹${(n ?? 0).toLocaleString("en-IN")}`;
