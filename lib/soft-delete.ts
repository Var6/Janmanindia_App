import type { Schema, Query, Aggregate } from "mongoose";
import mongoose from "mongoose";

/**
 * Soft delete ("archive") for Mongoose schemas.
 *
 * Adds `deletedAt` / `deletedBy` and hides archived documents from every
 * query and aggregation by default, so the hundreds of existing `find`,
 * `countDocuments` and `aggregate` call sites keep working untouched. To see
 * archived rows on purpose, set the `withDeleted` option:
 *
 *   Model.find({ ... }).setOptions({ withDeleted: true })
 *   Model.aggregate(pipeline).option({ withDeleted: true })
 *
 * A filter that already names `deletedAt` is left alone.
 */
export interface SoftDeleteFields {
  deletedAt?: Date | null;
  deletedBy?: mongoose.Types.ObjectId | null;
}

const QUERY_HOOKS = [
  "find", "findOne", "countDocuments", "distinct",
  "findOneAndUpdate", "updateOne", "updateMany",
  "findOneAndDelete", "deleteOne", "deleteMany",
] as const;

export function softDelete(schema: Schema): void {
  schema.add({
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  });

  schema.pre([...QUERY_HOOKS], { query: true, document: false }, function (this: Query<unknown, unknown>) {
    const opts = this.getOptions() as { withDeleted?: boolean };
    if (opts.withDeleted) return;
    const filter = this.getFilter() as Record<string, unknown>;
    if (filter && Object.prototype.hasOwnProperty.call(filter, "deletedAt")) return;
    this.where({ deletedAt: null });
  });

  schema.pre("aggregate", function (this: Aggregate<unknown[]>) {
    const opts = (this.options ?? {}) as { withDeleted?: boolean };
    if (opts.withDeleted) return;
    this.pipeline().unshift({ $match: { deletedAt: null } });
  });
}

/** Filter that selects only archived rows (pair with `withDeleted`). */
export const ARCHIVED_ONLY = { deletedAt: { $ne: null } } as const;
