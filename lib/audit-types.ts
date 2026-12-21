/**
 * Client-safe vocabulary for the organisation audit log. No mongoose here so
 * the audit page, filters and per-record history can import it freely.
 */
export const ENTITY_TYPES = {
  case:             "Case",
  project:          "Project",
  activity:         "Activity",
  resource:         "Scheme / livelihood",
  appointment:      "Appointment",
  expense:          "Expense",
  expenseClaim:     "Expense claim",
  grievance:        "Grievance",
  ticket:           "Logistics ticket",
  trainingSession:  "Training session",
  trainingMaterial: "Training material",
  carePlan:         "Care plan",
  icp:              "ICP",
  monthlyReport:    "Monthly report",
  dailyReport:      "Daily report",
  eodReport:        "EOD report",
  report:           "Report",
  asset:            "Asset",
  helpline:         "Helpline",
  headLawyer:       "Head lawyer",
  user:             "User",
  sos:              "SOS alert",
  aangan:           "Aangan record",
} as const;

export type EntityType = keyof typeof ENTITY_TYPES;

export const AUDIT_ACTIONS = {
  create:  "Created",
  update:  "Edited",
  delete:  "Archived",
  restore: "Restored",
} as const;

export type AuditActionKey = keyof typeof AUDIT_ACTIONS;

export const ACTION_TONE: Record<AuditActionKey, "success" | "info" | "error" | "warning"> = {
  create: "success",
  update: "info",
  delete: "error",
  restore: "warning",
};

export function isEntityType(v: unknown): v is EntityType {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(ENTITY_TYPES, v);
}

export function isAuditAction(v: unknown): v is AuditActionKey {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(AUDIT_ACTIONS, v);
}
