/**
 * Role constants — the single, dependency-free source of truth.
 *
 * Kept free of any component import on purpose so it can be consumed from
 * server code, client code and (once approved) proxy / auth routes alike.
 */
export const STAFF_ROLES = [
  "socialworker", "litigation", "hr", "finance", "administrator", "director", "superadmin",
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

/** Where each role lands after sign-in / role switch. */
export const ROLE_HOME: Record<string, string> = {
  community:     "/community",
  socialworker:  "/socialworker",
  litigation:    "/litigation",
  hr:            "/hr",
  finance:       "/finance",
  administrator: "/administrator",
  director:      "/director",
  superadmin:    "/superadmin",
};

export const ROLE_LABELS: Record<string, string> = {
  community:     "Victim / Client",
  socialworker:  "Social Worker",
  litigation:    "Litigation Team",
  hr:            "HR Department",
  finance:       "Finance",
  administrator: "Administrator",
  director:      "Director",
  superadmin:    "Super Admin",
};
