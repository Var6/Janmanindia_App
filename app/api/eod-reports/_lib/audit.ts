/** "Invoice · 12 Nov 2026 · Sita Devi (socialworker)" */
export function eodLabel(
  r: { date?: Date | string | null; submitterRole?: string | null; submittedBy?: unknown },
  submitterName?: string | null,
): string {
  const d = r.date ? new Date(r.date) : null;
  const day = d && !isNaN(d.getTime())
    ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })
    : "";
  const who = submitterName
    ?? (r.submittedBy && typeof r.submittedBy === "object" && "name" in (r.submittedBy as object)
      ? String((r.submittedBy as { name?: unknown }).name ?? "")
      : "");
  const whoRole = [who, r.submitterRole ? `(${r.submitterRole})` : ""].filter(Boolean).join(" ");
  return ["Invoice", day, whoRole].filter(Boolean).join(" · ");
}
