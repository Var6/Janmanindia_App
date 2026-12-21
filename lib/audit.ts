import mongoose, { type Model } from "mongoose";
import AuditLog, { type AuditAction, type IAuditChange } from "@/models/AuditLog";
import { connectDB } from "@/lib/mongoose";
import { AUDIT_ACTIONS, type EntityType } from "@/lib/audit-types";

export type { EntityType } from "@/lib/audit-types";
export type { IAuditChange } from "@/models/AuditLog";

/** Roles that may edit, archive and restore any record, and read the full log. */
export const PRIVILEGED_ROLES = ["director", "superadmin"] as const;
export const isPrivileged = (role: string | undefined | null): boolean =>
  (PRIVILEGED_ROLES as readonly string[]).includes(role ?? "");

/** The slice of a session an audit needs — `requireSession()` returns a superset. */
export type Actor = { id: string; role: string; name?: string };

/**
 * Creator + director/superadmin rule. `ownerField` names the field holding
 * the creator's user id (`createdBy` by default; `submittedBy`, `raisedBy`,
 * `requester`… on older models). Accepts populated or raw ids.
 */
export function canManage(actor: Actor, doc: unknown, ownerField = "createdBy"): boolean {
  if (isPrivileged(actor.role)) return true;
  if (!doc || typeof doc !== "object") return false;
  const raw = (doc as Record<string, unknown>)[ownerField];
  const ownerId = raw && typeof raw === "object" && "_id" in (raw as object)
    ? (raw as { _id: unknown })._id
    : raw;
  return ownerId != null && String(ownerId) === actor.id;
}

/* ── Diffing ──────────────────────────────────────────────────────────────── */

function normalise(v: unknown): unknown {
  if (v === undefined || v === null || v === "") return null;
  if (v instanceof Date) return v.toISOString();
  if (v instanceof mongoose.Types.ObjectId) return String(v);
  if (Array.isArray(v)) return v.map(normalise);
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if ("_id" in o && Object.keys(o).length <= 3 && "name" in o) return String(o._id); // populated ref
    if (typeof (o as { toHexString?: unknown }).toHexString === "function") return String(v);
    return Object.fromEntries(Object.entries(o).filter(([k]) => k !== "_id" && k !== "__v").map(([k, x]) => [k, normalise(x)]));
  }
  return v;
}

/**
 * Field-by-field differences between two snapshots, limited to `fields`.
 * Fields absent from `after` (undefined) are treated as untouched, which
 * matches how PATCH bodies work.
 */
export function diffChanges(before: unknown, after: unknown, fields: readonly string[]): IAuditChange[] {
  const b = (before ?? {}) as Record<string, unknown>;
  const a = (after ?? {}) as Record<string, unknown>;
  const out: IAuditChange[] = [];
  for (const field of fields) {
    if (a[field] === undefined) continue;
    const from = normalise(b[field]);
    const to = normalise(a[field]);
    if (JSON.stringify(from) === JSON.stringify(to)) continue;
    out.push({ field, from, to });
  }
  return out;
}

const short = (v: unknown): string => {
  if (v === null || v === undefined) return "—";
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s.length > 80 ? `${s.slice(0, 77)}…` : s;
};

/** "status: Open → Closed; title: A → B" — the default summary for an update. */
export function describeChanges(changes: IAuditChange[]): string {
  if (!changes.length) return "No field changes";
  return changes.map((c) => `${c.field}: ${short(c.from)} → ${short(c.to)}`).join("; ");
}

/* ── Writing ──────────────────────────────────────────────────────────────── */

export interface AuditInput {
  actor: Actor;
  entityType: EntityType;
  entityId: string | mongoose.Types.ObjectId;
  /** Plain-language name of the record, e.g. "JMI-2026-00012 · Sita Devi v. State". */
  entityLabel: string;
  action: AuditAction;
  /** Defaults to "<Action> <label>" or the described changes for updates. */
  summary?: string;
  changes?: IAuditChange[];
  meta?: Record<string, unknown>;
}

/**
 * Append one row to the organisation log. Never throws: a failure to record
 * is logged to the server console but must not break the write it describes.
 * Call it *after* the main write has succeeded.
 */
export async function recordAudit(input: AuditInput): Promise<void> {
  try {
    await connectDB();
    const changes = input.changes ?? [];
    const summary = input.summary
      ?? (input.action === "update" && changes.length
        ? describeChanges(changes)
        : `${AUDIT_ACTIONS[input.action]} ${input.entityLabel}`);
    await AuditLog.create({
      entityType: input.entityType,
      entityId: new mongoose.Types.ObjectId(String(input.entityId)),
      entityLabel: input.entityLabel.slice(0, 300),
      action: input.action,
      summary: summary.slice(0, 1000),
      changes,
      actor: {
        id: mongoose.Types.ObjectId.isValid(input.actor.id) ? new mongoose.Types.ObjectId(input.actor.id) : null,
        name: input.actor.name ?? "",
        role: input.actor.role,
      },
      meta: input.meta,
      at: new Date(),
    });
  } catch (err) {
    console.error("[audit] failed to record", input.entityType, String(input.entityId), input.action, err);
  }
}

/* ── Archive / restore (soft delete) ──────────────────────────────────────── */

/** "JMI-2026-00012 · Sita Devi v. State" — the label every case audit row uses. */
export function caseLabel(c: { caseNumber?: string | null; caseTitle?: string | null } | null | undefined): string {
  return [c?.caseNumber, c?.caseTitle].filter(Boolean).join(" · ") || "Case";
}

/** Mark a document archived. Returns false when it was not found (or already archived). */
export async function archiveDoc<T>(model: Model<T>, id: string | mongoose.Types.ObjectId, actor: Actor): Promise<boolean> {
  const res = await model.updateOne(
    { _id: id },
    { $set: { deletedAt: new Date(), deletedBy: mongoose.Types.ObjectId.isValid(actor.id) ? new mongoose.Types.ObjectId(actor.id) : null } },
  );
  return res.matchedCount > 0;
}

/** Bring an archived document back. Returns false when nothing was archived under that id. */
export async function restoreDoc<T>(model: Model<T>, id: string | mongoose.Types.ObjectId): Promise<boolean> {
  const res = await model
    .updateOne({ _id: id, deletedAt: { $ne: null } }, { $set: { deletedAt: null, deletedBy: null } })
    .setOptions({ withDeleted: true });
  return res.matchedCount > 0;
}
