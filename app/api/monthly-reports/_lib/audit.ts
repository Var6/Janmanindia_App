import type { IAuditChange } from "@/lib/audit";

/** "Monthly report · 2026-11 · Sita Devi (socialworker)" */
export function monthlyReportLabel(r: {
  month?: string | null;
  submitterName?: string | null;
  submitterRole?: string | null;
}): string {
  return ["Monthly report", r.month, [r.submitterName, r.submitterRole ? `(${r.submitterRole})` : ""].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Key-level diff of a free-form blob (`header`, `sections`), so the log says
 * "sections.casesHandled" changed rather than dumping the whole object.
 */
export function diffBlob(prefix: string, before: unknown, after: unknown): IAuditChange[] {
  const b = (before && typeof before === "object" ? before : {}) as Record<string, unknown>;
  const a = (after && typeof after === "object" ? after : {}) as Record<string, unknown>;
  const keys = Array.from(new Set([...Object.keys(b), ...Object.keys(a)]));
  const out: IAuditChange[] = [];
  for (const k of keys) {
    const from = b[k] ?? null;
    const to = a[k] ?? null;
    if (JSON.stringify(from) === JSON.stringify(to)) continue;
    out.push({ field: `${prefix}.${k}`, from, to });
  }
  return out;
}
