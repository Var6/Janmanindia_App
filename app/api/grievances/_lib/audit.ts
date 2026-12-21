import type { Actor } from "@/lib/audit";

/** Fields a grievance audit row compares. Response text is included so a
 *  changed HR answer is visible; the submitter's identity never is. */
export const GRIEVANCE_FIELDS = [
  "category", "subject", "description", "incidentDate", "incidentLocation", "involvedPersons",
  "status", "hrResponse",
] as const;

/** Fields the submitter may change while the grievance is still open. */
export const SUBMITTER_FIELDS = [
  "category", "subject", "description", "incidentDate", "incidentLocation", "involvedPersons",
] as const;

export function grievanceLabel(g: { subject?: string | null; anonymous?: boolean | null }): string {
  return `${g.anonymous ? "Anonymous grievance" : "Grievance"} · ${g.subject || "(no subject)"}`;
}

/**
 * An anonymous grievance must not leak its submitter through the log or the
 * archive list. Whenever the person acting is the anonymous submitter, the
 * actor is masked; HR / director actions keep their real actor.
 */
export function grievanceActor(actor: Actor, g: { anonymous?: boolean | null; submittedBy?: unknown }): Actor {
  const raw = g.submittedBy;
  const ownerId = raw && typeof raw === "object" && "_id" in (raw as object) ? (raw as { _id: unknown })._id : raw;
  if (g.anonymous && ownerId != null && String(ownerId) === actor.id) {
    return { id: "", role: "staff", name: "Anonymous submitter" };
  }
  return actor;
}
