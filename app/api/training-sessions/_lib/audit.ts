export const SESSION_FIELDS = ["status", "highlights", "title", "venue", "date", "endDate", "capacity"] as const;

export function sessionLabel(s: { title?: string | null; date?: Date | string | null }): string {
  const when = s.date
    ? new Date(s.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })
    : "";
  return [s.title || "Training session", when].filter(Boolean).join(" · ");
}
