export const TICKET_FIELDS = [
  "category", "urgency", "title", "description", "beneficiary", "district", "location",
  "status", "response", "rejectedReason", "assignedTo",
] as const;

/** Fields the person who raised the ticket may change while it is still open. */
export const RAISER_FIELDS = [
  "category", "urgency", "title", "description", "beneficiary", "district", "location",
] as const;

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export function ticketLabel(t: { category?: string | null; title?: string | null }): string {
  return [cap(t.category ?? ""), t.title || "Logistics ticket"].filter(Boolean).join(" · ");
}
