import mongoose, { Schema, Document, Model } from "mongoose";

/**
 * Organisation-wide, append-only change log.
 *
 * One row per create / update / archive / restore / permanent delete of any record that people
 * can manage — cases, projects, activities, schemes, expenses, grievances…
 * Each row names the record in plain words (`entityLabel`, e.g.
 * "JMI-2026-00012 · Sita Devi v. State"), what changed (`changes`), and who
 * did it with which role (`actor`). Rows are never edited or removed: the
 * query middleware below rejects every update and delete so the history stays
 * trustworthy even if a future route gets it wrong.
 */
export interface IAuditChange {
  field: string;
  from?: unknown;
  to?: unknown;
}

export interface IAuditActor {
  id: mongoose.Types.ObjectId | null;
  name: string;
  role: string;
}

export type AuditAction = "create" | "update" | "delete" | "restore" | "purge";

export interface IAuditLog extends Document {
  entityType: string;
  entityId: mongoose.Types.ObjectId;
  /** Human-readable name of the record at the time of the change. */
  entityLabel: string;
  action: AuditAction;
  /** One-line description, e.g. "Status: Open → Closed". */
  summary: string;
  changes: IAuditChange[];
  actor: IAuditActor;
  /** Free-form context (parent case id, request path…). */
  meta?: Record<string, unknown>;
  at: Date;
}

const changeSchema = new Schema<IAuditChange>(
  {
    field: { type: String, required: true },
    from:  { type: Schema.Types.Mixed },
    to:    { type: Schema.Types.Mixed },
  },
  { _id: false }
);

const auditLogSchema = new Schema<IAuditLog>(
  {
    entityType:  { type: String, required: true, index: true },
    entityId:    { type: Schema.Types.ObjectId, required: true },
    entityLabel: { type: String, required: true, trim: true },
    action:      { type: String, enum: ["create", "update", "delete", "restore", "purge"], required: true, index: true },
    summary:     { type: String, required: true, trim: true },
    changes:     { type: [changeSchema], default: [] },
    actor: {
      id:   { type: Schema.Types.ObjectId, ref: "User", default: null },
      name: { type: String, default: "" },
      role: { type: String, default: "" },
    },
    meta: { type: Schema.Types.Mixed },
    at:   { type: Date, default: Date.now },
  },
  { versionKey: false, minimize: true }
);

auditLogSchema.index({ at: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1, at: -1 });
auditLogSchema.index({ "actor.id": 1, at: -1 });

// Append-only: refuse every mutation that isn't an insert.
const REFUSE = () => { throw new Error("AuditLog is append-only"); };
auditLogSchema.pre(["updateOne", "updateMany", "findOneAndUpdate", "findOneAndDelete", "deleteOne", "deleteMany", "findOneAndReplace", "replaceOne"], { query: true, document: false }, REFUSE);
auditLogSchema.pre("save", function () {
  if (!this.isNew) REFUSE();
});

const AuditLog: Model<IAuditLog> =
  (mongoose.models.AuditLog as Model<IAuditLog>) ||
  mongoose.model<IAuditLog>("AuditLog", auditLogSchema);

export default AuditLog;
