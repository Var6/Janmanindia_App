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
  purge:   "Deleted permanently",
} as const;

export type AuditActionKey = keyof typeof AUDIT_ACTIONS;

export const ACTION_TONE: Record<AuditActionKey, "success" | "info" | "error" | "warning"> = {
  create: "success",
  update: "info",
  delete: "error",
  restore: "warning",
  purge:   "error",
};

/**
 * Where a record of a given type opens in the app, for the role looking at the
 * log. Directors are limited to `/director/*` plus the shared routes; the
 * superadmin can open any role's pages. Undefined when there is no page to
 * send the reader to (the row then simply is not a link).
 */
export function entityHref(type: EntityType, id: string, role?: string): string | undefined {
  const sa = role === "superadmin";
  switch (type) {
    case "case":             return `/director/cases/${id}`;
    case "project":          return sa ? "/superadmin/projects" : "/director/projects";
    case "activity":         return "/activities";
    case "resource":         return "/schemes";
    case "appointment":      return "/appointments";
    case "expense":
    case "expenseClaim":     return "/expenditure";
    case "grievance":        return "/director/grievances";
    case "ticket":           return "/logistics";
    case "trainingSession":
    case "trainingMaterial": return "/training";
    case "monthlyReport":
    case "report":           return "/reports";
    case "eodReport":        return "/director/invoices";
    case "headLawyer":       return "/director/head-lawyers";
    case "user":             return "/director/users";
    case "carePlan":         return sa ? "/socialworker/care-plans" : undefined;
    case "aangan":           return sa ? "/socialworker/aangan" : undefined;
    case "dailyReport":      return sa ? "/hr/daily-reports" : undefined;
    case "helpline":         return sa ? "/hr/helplines" : undefined;
    case "asset":            return sa ? "/hr/offboarding" : undefined;
    case "sos":              return sa ? "/litigation/sos" : undefined;
    default:                 return undefined;
  }
}

export function isEntityType(v: unknown): v is EntityType {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(ENTITY_TYPES, v);
}

export function isAuditAction(v: unknown): v is AuditActionKey {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(AUDIT_ACTIONS, v);
}
