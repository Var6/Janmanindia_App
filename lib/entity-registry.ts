import type { Model } from "mongoose";
import type { EntityType } from "@/lib/audit-types";

type AnyDoc = Record<string, unknown>;
type AnyModel = Model<AnyDoc>;

export interface RegistryEntry {
  /** Lazy model import so this file stays cheap to load from any route. */
  load(): Promise<AnyModel>;
  /** The record's plain-language name for the log and the archive list. */
  label(doc: AnyDoc): string;
  /** Where to open the record in the app, if it has a page. */
  href?(doc: AnyDoc): string | undefined;
}

const s = (v: unknown) => (v == null ? "" : String(v));

/**
 * Entity types that support archive + restore. A type appears here once its
 * model has the `softDelete` plugin and its DELETE route archives instead of
 * removing. The archive list and the restore endpoint iterate this map.
 */
export const ARCHIVABLE: Partial<Record<EntityType, RegistryEntry>> = {
  case: {
    load: async () => (await import("@/models/Case")).default as unknown as AnyModel,
    label: (d) => [s(d.caseNumber), s(d.caseTitle)].filter(Boolean).join(" · "),
    href: (d) => `/director/cases/${s(d._id)}`,
  },
  project: {
    load: async () => (await import("@/models/Project")).default as unknown as AnyModel,
    label: (d) => [s(d.code), s(d.name)].filter(Boolean).join(" · "),
    href: () => "/director/projects",
  },
  activity: {
    load: async () => (await import("@/models/Activity")).default as unknown as AnyModel,
    label: (d) => s(d.title),
    href: () => "/activities",
  },
  resource: {
    load: async () => (await import("@/models/Resource")).default as unknown as AnyModel,
    label: (d) => s(d.title),
    href: (d) => (d.kind === "livelihood" ? "/livelihood" : "/schemes"),
  },
  grievance: {
    load: async () => (await import("@/models/Grievance")).default as unknown as AnyModel,
    label: (d) => `${d.anonymous ? "Anonymous grievance" : "Grievance"} · ${s(d.subject)}`,
    href: () => "/director/grievances",
  },
  ticket: {
    load: async () => (await import("@/models/LogisticsTicket")).default as unknown as AnyModel,
    label: (d) => [s(d.category).replace(/^\w/, (c) => c.toUpperCase()), s(d.title)].filter(Boolean).join(" · "),
    href: () => "/logistics",
  },
  trainingSession: {
    load: async () => (await import("@/models/TrainingSession")).default as unknown as AnyModel,
    label: (d) => s(d.title),
    href: () => "/training",
  },
  trainingMaterial: {
    load: async () => (await import("@/models/TrainingMaterial")).default as unknown as AnyModel,
    label: (d) => s(d.title),
    href: () => "/training",
  },
  monthlyReport: {
    load: async () => (await import("@/models/MonthlyReport")).default as unknown as AnyModel,
    label: (d) => ["Monthly report", s(d.month), s(d.submitterName)].filter(Boolean).join(" · "),
    href: () => "/reports",
  },
  asset: {
    load: async () => (await import("@/models/Asset")).default as unknown as AnyModel,
    label: (d) => [s(d.type).replace(/^\w/, (c) => c.toUpperCase()), s(d.name), s(d.identifier)].filter(Boolean).join(" · "),
    href: () => "/hr/offboarding",
  },
};

export function isArchivable(type: string): type is EntityType {
  return Object.prototype.hasOwnProperty.call(ARCHIVABLE, type);
}
