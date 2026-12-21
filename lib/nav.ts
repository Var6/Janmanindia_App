import { ROLE_LABELS as LABELS, STAFF_ROLES } from "@/lib/roles";

/** Icon keys resolved to lucide glyphs inside SidebarNav. */
export type NavIcon =
  | "home" | "briefcase" | "bell" | "alert" | "book" | "document" | "upload" | "chat" | "search" | "calendar"
  | "users" | "refresh" | "receipt" | "clock" | "currency" | "settings" | "shield" | "mic" | "scale" | "gavel"
  | "folder" | "building" | "target" | "compass" | "scroll" | "flame" | "inbox" | "award" | "file-text"
  | "user-circle" | "credit-card" | "users-team" | "trending-up" | "file-plus" | "bar-chart" | "user-plus" | "user-minus";

export interface NavItem {
  href: string;
  /** English label — translated with t() where rendered. */
  label: string;
  icon: NavIcon;
  /** Section heading. Items without one render first, ungrouped (the home). */
  section?: string;
  /** Light up only on the exact path (role homes, workspace entries). */
  exact?: boolean;
  /** Extra path prefixes that also belong to this item. */
  match?: string[];
}

const I = (href: string, label: string, icon: NavIcon, extra: Partial<NavItem> = {}): NavItem => ({ href, label, icon, ...extra });

// Shared blocks — same hrefs the app has always used.
const ORG_STAFF = (opts: { training?: boolean; logistics?: boolean; newCase?: boolean } = {}) => [
  ...(opts.newCase === false ? [] : [I("/cases/new", "New Case", "file-plus", { section: "Organisation" })]),
  I("/activities",   "Activities",   "target",   { section: "Organisation" }),
  ...(opts.logistics ? [I("/logistics", "Logistics", "briefcase", { section: "Organisation" })] : []),
  I("/appointments", "Appointments", "calendar", { section: "Organisation" }),
  I("/chat",         "Chat",         "chat",     { section: "Organisation" }),
  ...(opts.training === false ? [] : [I("/training", "Training", "book", { section: "Organisation" })]),
  I("/policies",     "Policies",     "scroll",   { section: "Organisation" }),
  I("/grievance",    "Raise a Concern", "alert", { section: "Organisation" }),
];

const ROLE_ITEMS: Record<string, NavItem[]> = {
  // Community: deliberately small. Help & Support bundles Speak to Us / SOS /
  // Chat (tab strip on the page); case tracker bundles appointments.
  community: [
    I("/community", "Dashboard", "home", { exact: true }),
    I("/community/case-tracker", "Cases & Appointments", "briefcase", { section: "My Cases", match: ["/community/appointments"] }),
    I("/community/speak-to-us",  "Help & Support",       "mic",       { section: "Help", match: ["/community/sos", "/chat"] }),
    I("/schemes",  "Schemes & Rights", "scroll", { section: "Resources", match: ["/livelihood"] }),
    I("/training",       "Training",   "book",      { section: "Resources" }),
    I("/grievance",      "Raise a Concern", "alert", { section: "Organisation" }),
  ],
  socialworker: [
    I("/socialworker", "Dashboard", "home", { exact: true }),
    I("/socialworker/cases",          "Cases",          "scale",       { section: "Work" }),
    I("/cases/new",                   "New Case",       "file-plus",   { section: "Work" }),
    I("/socialworker/voice-messages", "Voice Messages", "mic",         { section: "Work" }),
    I("/socialworker/escalate",       "SOS Queue",      "flame",       { section: "Work" }),
    I("/socialworker/queries",        "Queries",        "search",      { section: "Work" }),
    I("/socialworker/care-plans",     "Care Plans",     "user-circle", { section: "Work" }),
    I("/socialworker/plv-requests",   "PLV Requests",   "users",       { section: "Work" }),
    I("/appointments",                "Appointments",   "calendar",    { section: "Work" }),
    I("/socialworker/aangan",         "Aangan (Child)", "shield",      { section: "Field" }),
    I("/socialworker/media-scanning", "Media Scanning", "upload",      { section: "Field" }),
    I("/activities",                  "Activities",     "target",      { section: "Field" }),
    I("/reports",     "Reports",     "document",    { section: "Reports" }),
    I("/expenditure", "Expenditure", "credit-card", { section: "Money" }),
    I("/schemes",     "Schemes",     "scroll",      { section: "Resources" }),
    I("/livelihood",  "Livelihood",  "currency",    { section: "Resources" }),
    I("/chat",      "Chat",            "chat",   { section: "Organisation" }),
    I("/training",  "Training",        "book",   { section: "Organisation" }),
    I("/policies",  "Policies",        "scroll", { section: "Organisation" }),
    I("/grievance", "Raise a Concern", "alert",  { section: "Organisation" }),
  ],
  litigation: [
    I("/litigation", "Dashboard", "home", { exact: true }),
    I("/litigation/cases", "Cases",        "scale",     { section: "Cases" }),
    I("/cases/new",        "New Case",     "file-plus", { section: "Cases" }),
    I("/appointments",     "Appointments", "calendar",  { section: "Cases" }),
    I("/litigation/sos",   "SOS Alerts",   "flame",     { section: "Cases" }),
    I("/litigation/tools", "Legal Tools",  "gavel",     { section: "Tools" }),
    I("/reports",          "Reports",      "document",  { section: "Reports" }),
    I("/expenditure",      "Expenditure",  "credit-card", { section: "Money" }),
    ...ORG_STAFF({ newCase: false }).filter((i) => i.href !== "/appointments"),
  ],
  director: [
    I("/director", "Dashboard", "home", { exact: true }),
    I("/director/cases",    "All Cases",     "scale",      { section: "Cases" }),
    I("/director/assign",   "Assign Lawyers","refresh",    { section: "Cases" }),
    I("/director/hearings", "Hearings",      "calendar",   { section: "Cases" }),
    I("/director/calendar", "Team Calendar", "users-team", { section: "Cases" }),
    I("/director/expense-approvals", "Expense Approvals", "currency", { section: "Approvals" }),
    I("/director/invoices",          "Invoice Approvals", "receipt",  { section: "Approvals" }),
    I("/director/grievances",        "Grievance Inbox",   "inbox",    { section: "Approvals" }),
    I("/director/users",        "Users",        "users", { section: "People" }),
    I("/director/head-lawyers", "Head Lawyers", "award", { section: "People" }),
    I("/director/projects", "Projects",       "folder",      { section: "Money" }),
    I("/expenditure",       "Expenditure",    "credit-card", { section: "Money" }),
    I("/director/jan-sahayak-pro", "JNA Pro",        "gavel",       { section: "Tools" }),
    I("/director/event-pipeline",  "Event Pipeline", "trending-up", { section: "Tools" }),
    I("/reports", "Reports", "document", { section: "Organisation" }),
    I("/director/audit", "Audit log", "clock", { section: "Organisation" }),
    ...ORG_STAFF({ logistics: true }),
  ],
  hr: [
    I("/hr", "Dashboard", "home", { exact: true }),
    I("/hr/onboarding",  "Onboarding",      "user-plus",  { section: "People" }),
    I("/hr/offboarding", "Offboarding",     "user-minus", { section: "People" }),
    I("/hr/attendance",  "Attendance",      "clock",      { section: "People" }),
    I("/hr/grievances",  "Grievance Inbox", "inbox",      { section: "People" }),
    I("/hr/invoices",             "Invoices",             "receipt",     { section: "Money" }),
    I("/hr/expense-verification", "Expense Verification", "currency",    { section: "Money" }),
    I("/expenditure",             "Expenditure",          "credit-card", { section: "Money" }),
    I("/reports",      "Reports",   "document", { section: "Reports" }),
    I("/hr/helplines", "Helplines", "bell",     { section: "Setup" }),
    ...ORG_STAFF(),
  ],
  finance: [
    I("/finance", "Dashboard", "home", { exact: true }),
    I("/finance/expenses", "Expenses",       "currency",    { section: "Payments" }),
    I("/finance/salaries", "Salaries",       "credit-card", { section: "Payments" }),
    I("/reports",          "Reports",        "document",    { section: "Reports" }),
    I("/expenditure",      "Expenditure",    "receipt",     { section: "Money" }),
    ...ORG_STAFF({ training: false }), // finance never sees /training (legacy rule)
  ],
  administrator: [
    I("/administrator", "Dashboard", "home", { exact: true }),
    I("/administrator/tickets",  "Ticket Inbox",  "inbox",      { section: "Operations" }),
    I("/administrator/assign",   "Assign Tasks",  "refresh",    { section: "Operations" }),
    I("/administrator/calendar", "Team Calendar", "users-team", { section: "Operations" }),
    I("/administrator/offices",  "Offices",       "building",   { section: "Operations" }),
    I("/logistics",              "Logistics",     "briefcase",  { section: "Operations" }),
    I("/administrator/expenses", "My Expenses",    "currency",    { section: "Money" }),
    I("/expenditure",            "Expenditure",    "credit-card", { section: "Money" }),
    I("/reports", "Reports", "document", { section: "Reports" }),
    ...ORG_STAFF(),
  ],
  superadmin: [
    I("/superadmin", "Overview", "compass", { exact: true }),
    I("/director/users",      "Users",         "users",      { section: "Platform" }),
    I("/superadmin/projects", "Projects",      "folder",     { section: "Platform" }),
    I("/director/cases",      "All Cases",     "scale",      { section: "Platform" }),
    I("/director/calendar",   "Team Calendar", "users-team", { section: "Platform" }),
    I("/director/audit",      "Audit log",     "clock",      { section: "Platform" }),
    I("/director",      "Director",      "settings",    { section: "Workspaces", exact: true }),
    I("/hr",            "HR",            "user-plus",   { section: "Workspaces", exact: true }),
    I("/litigation",    "Litigation",    "gavel",       { section: "Workspaces", exact: true }),
    I("/socialworker",  "Social Worker", "user-circle", { section: "Workspaces", exact: true }),
    I("/finance",       "Finance",       "trending-up", { section: "Workspaces", exact: true }),
    I("/administrator", "Administrator", "building",    { section: "Workspaces", exact: true }),
    I("/reports",          "Reports",        "document",    { section: "Reports & Money" }),
    I("/expenditure",      "Expenditure",    "credit-card", { section: "Reports & Money" }),
    ...ORG_STAFF({ logistics: true }),
  ],
};

export interface NavOptions {
  /** Litigation members who approve invoices get an extra "Approvals" entry. */
  isHeadLawyer?: boolean;
}

/** Ordered, grouped sidebar for a role. No alphabetical sort — order is design. */
export function navItemsFor(role: string, opts: NavOptions = {}): NavItem[] {
  const items = [...(ROLE_ITEMS[role] ?? [])];
  if (role === "litigation" && opts.isHeadLawyer) {
    const at = items.findIndex((i) => i.section === "Money");
    items.splice(at < 0 ? items.length : at, 0, I("/litigation/invoices", "Invoices to Approve", "receipt", { section: "Approvals" }));
  }
  return items;
}

/** The single item that should light up for a pathname (longest match wins,
 *  so "/reports/expenses" beats "/reports"). */
export function activeNavHref(items: NavItem[], pathname: string): string | null {
  let best: { href: string; len: number } | null = null;
  for (const it of items) {
    const cands = [it.href, ...(it.match ?? [])];
    for (const c of cands) {
      const hit = it.exact && c === it.href ? pathname === c : (pathname === c || pathname.startsWith(c + "/"));
      if (hit && (!best || c.length > best.len)) best = { href: it.href, len: c.length };
    }
  }
  return best?.href ?? null;
}

export const ROLE_LABELS = LABELS;
export { STAFF_ROLES };
