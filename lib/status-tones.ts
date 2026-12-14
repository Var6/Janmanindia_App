/**
 * Status tones — the single source for "which colour does this status get".
 *
 * Every per-file STATUS_STYLE / STATUS_COLORS / PRIORITY_* map in the app is a
 * local copy of this idea with slightly different values. New code reads tones
 * from here (via <StatusBadge domain value/>) so the same status always looks
 * the same everywhere. Values below were collected from the existing maps.
 */
export type Tone = "neutral" | "accent" | "info" | "success" | "warning" | "error";

/** Token-backed styles for a tone (inline style object, theme-aware). */
export const TONE_STYLE: Record<Tone, { background: string; color: string; border: string }> = {
  neutral: { background: "var(--bg-secondary)", color: "var(--muted)",        border: "var(--border)" },
  accent:  { background: "var(--accent-subtle)", color: "var(--accent)",      border: "var(--accent-muted)" },
  info:    { background: "var(--info-bg)",       color: "var(--info-text)",   border: "color-mix(in srgb, var(--info) 30%, transparent)" },
  success: { background: "var(--success-bg)",    color: "var(--success-text)",border: "color-mix(in srgb, var(--success) 30%, transparent)" },
  warning: { background: "var(--warning-bg)",    color: "var(--warning-text)",border: "color-mix(in srgb, var(--warning) 30%, transparent)" },
  error:   { background: "var(--error-bg)",      color: "var(--error-text)",  border: "color-mix(in srgb, var(--error) 30%, transparent)" },
};

export type StatusDomain =
  | "case" | "expense" | "claim" | "eodInvoice" | "appointment" | "carePlan" | "project"
  | "report" | "grievance" | "attendance" | "activity" | "priority" | "ticket" | "speakToUs" | "plv" | "verification";

type DomainMap = Record<string, { tone: Tone; label?: string }>;

export const STATUS_TONES: Record<StatusDomain, DomainMap> = {
  case: {
    Open:      { tone: "info" },
    Pending:   { tone: "warning" },
    Escalated: { tone: "error" },
    Disposal:  { tone: "success", label: "Disposed" },
    Withdrawn: { tone: "neutral" },
    Closed:    { tone: "neutral" },
    Dismissed: { tone: "error" },
  },
  expense: {
    submitted:         { tone: "warning", label: "Submitted" },
    hr_verified:       { tone: "info",    label: "HR verified" },
    director_approved: { tone: "accent",  label: "Director approved" },
    paid:              { tone: "success", label: "Paid" },
    rejected:          { tone: "error",   label: "Rejected" },
  },
  claim: {
    submitted: { tone: "warning", label: "Awaiting approval" },
    approved:  { tone: "info",    label: "Approved · to pay" },
    paid:      { tone: "success", label: "Paid" },
    rejected:  { tone: "error",   label: "Rejected" },
  },
  eodInvoice: {
    pending:     { tone: "warning", label: "Pending HR" },
    hr_verified: { tone: "info",    label: "HR verified" },
    approved:    { tone: "success", label: "Approved" },
    rejected:    { tone: "error",   label: "Rejected" },
  },
  appointment: {
    pending:              { tone: "warning", label: "Pending" },
    pending_sw:           { tone: "warning", label: "Awaiting social worker" },
    approved_sw:          { tone: "info",    label: "Approved by social worker" },
    confirmed:            { tone: "success", label: "Confirmed" },
    confirmed_litigation: { tone: "success", label: "Confirmed by advocate" },
    rejected:             { tone: "error",   label: "Rejected" },
    cancelled:            { tone: "neutral", label: "Cancelled" },
  },
  carePlan: {
    active:    { tone: "success", label: "Active" },
    on_hold:   { tone: "warning", label: "On hold" },
    completed: { tone: "neutral", label: "Completed" },
    cancelled: { tone: "neutral", label: "Cancelled" },
  },
  project: {
    upcoming:  { tone: "info",    label: "Upcoming" },
    active:    { tone: "success", label: "Active" },
    on_hold:   { tone: "warning", label: "On hold" },
    completed: { tone: "neutral", label: "Completed" },
  },
  report: {
    draft:     { tone: "neutral", label: "Draft" },
    submitted: { tone: "info",    label: "Submitted" },
    reviewed:  { tone: "success", label: "Reviewed" },
  },
  grievance: {
    open:      { tone: "warning", label: "Open" },
    in_review: { tone: "info",    label: "In review" },
    responded: { tone: "success", label: "Responded" },
    closed:    { tone: "neutral", label: "Closed" },
  },
  attendance: {
    present:    { tone: "success", label: "Present" },
    late:       { tone: "warning", label: "Late" },
    "half-day": { tone: "info",    label: "Half day" },
    absent:     { tone: "error",   label: "Absent" },
  },
  activity: {
    planned:     { tone: "info",    label: "Planned" },
    in_progress: { tone: "warning", label: "In progress" },
    done:        { tone: "success", label: "Done" },
    cancelled:   { tone: "neutral", label: "Cancelled" },
  },
  priority: {
    high:   { tone: "error",   label: "High" },
    medium: { tone: "warning", label: "Medium" },
    low:    { tone: "neutral", label: "Low" },
  },
  ticket: {
    open:        { tone: "warning", label: "Open" },
    in_progress: { tone: "info",    label: "In progress" },
    fulfilled:   { tone: "success", label: "Fulfilled" },
    rejected:    { tone: "error",   label: "Rejected" },
    closed:      { tone: "neutral", label: "Closed" },
  },
  speakToUs: {
    new:       { tone: "warning", label: "New" },
    heard:     { tone: "info",    label: "Heard" },
    responded: { tone: "success", label: "Responded" },
  },
  plv: {
    none:      { tone: "neutral", label: "Not requested" },
    requested: { tone: "warning", label: "Requested" },
    approved:  { tone: "success", label: "Approved" },
    rejected:  { tone: "error",   label: "Rejected" },
  },
  verification: {
    pending:  { tone: "warning", label: "Pending" },
    verified: { tone: "success", label: "Verified" },
    rejected: { tone: "error",   label: "Rejected" },
  },
};

/** Tone for a status, with a safe neutral fallback for unknown values. */
export function toneFor(domain: StatusDomain, value: string | undefined | null): Tone {
  return (value && STATUS_TONES[domain][value]?.tone) || "neutral";
}

/** Human label for a status (falls back to the raw value, de-snaked). */
export function labelFor(domain: StatusDomain, value: string | undefined | null): string {
  if (!value) return "—";
  return STATUS_TONES[domain][value]?.label ?? value.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}
