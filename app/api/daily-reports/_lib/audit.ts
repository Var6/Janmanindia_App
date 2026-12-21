/** "Daily report · 12 Nov 2026 · Sita Devi" */
export function dailyReportLabel(
  r: { reportDate?: Date | string | null; preparedBy?: unknown },
  preparedByName?: string | null,
): string {
  const d = r.reportDate ? new Date(r.reportDate) : null;
  const day = d && !isNaN(d.getTime())
    ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })
    : "";
  const who = preparedByName
    ?? (r.preparedBy && typeof r.preparedBy === "object" && "name" in (r.preparedBy as object)
      ? String((r.preparedBy as { name?: unknown }).name ?? "")
      : "");
  return ["Daily report", day, who].filter(Boolean).join(" · ");
}
