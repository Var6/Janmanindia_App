"use client";

import type { MouseEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Cell classes (width, alignment, nowrap…). */
  className?: string;
  headerClassName?: string;
  align?: "left" | "center" | "right";
}

const INTERACTIVE = "a,button,input,select,textarea,label,[role=button]";

/**
 * One list for every queue: a real <table> from `md` up and stacked cards
 * below it, so nothing is squeezed into a 150 px column on a phone. Callers
 * provide the columns and a `card` renderer for the mobile layout; both are
 * driven by the same row objects so filters/sort apply to each.
 */
export default function DataList<T>({ rows, columns, rowKey, rowHref, rowAccent, card, empty, className, tableClassName }: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  /** Row-level navigation (clicks on inner links/buttons are left alone). */
  rowHref?: (row: T) => string | undefined;
  /** Left-edge accent colour per row (status). */
  rowAccent?: (row: T) => string | undefined;
  /** Mobile card body. */
  card: (row: T) => ReactNode;
  /** Rendered when `rows` is empty (an <EmptyState>). */
  empty?: ReactNode;
  className?: string;
  tableClassName?: string;
}) {
  const router = useRouter();
  if (rows.length === 0) return <>{empty ?? null}</>;

  const go = (href: string | undefined) => (e: MouseEvent<HTMLElement>) => {
    if (!href) return;
    if ((e.target as HTMLElement).closest(INTERACTIVE)) return;
    router.push(href);
  };
  const alignCls = (a?: Column<T>["align"]) => a === "right" ? "text-right" : a === "center" ? "text-center" : "text-left";

  return (
    <div className={className}>
      {/* Table — md and up */}
      <div className={cn("hidden md:block rounded-[var(--radius-card)] border border-(--border) bg-(--surface) overflow-hidden", tableClassName)} style={{ boxShadow: "var(--shadow-sm)" }}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-(--bg-secondary) text-[11px] uppercase tracking-wide text-(--muted)">
                {columns.map((c) => (
                  <th key={c.key} scope="col" className={cn("px-4 py-2.5 font-semibold whitespace-nowrap", alignCls(c.align), c.headerClassName)}>{c.header}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-(--border)">
              {rows.map((r) => {
                const href = rowHref?.(r);
                const accent = rowAccent?.(r);
                return (
                  <tr key={rowKey(r)} onClick={go(href)}
                    className={cn("align-top transition-colors", href && "cursor-pointer hover:bg-(--bg-secondary)/60")}
                    style={accent ? { boxShadow: `inset 3px 0 0 ${accent}` } : undefined}>
                    {columns.map((c) => (
                      <td key={c.key} className={cn("px-4 py-3", alignCls(c.align), c.className)}>{c.cell(r)}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Cards — below md */}
      <ul className="md:hidden space-y-3">
        {rows.map((r) => {
          const href = rowHref?.(r);
          const accent = rowAccent?.(r);
          return (
            <li key={rowKey(r)} onClick={go(href)}
              className={cn("rounded-[var(--radius-card)] border border-(--border) bg-(--surface) p-4", href && "cursor-pointer card-lift")}
              style={{ boxShadow: "var(--shadow-sm)", borderLeft: accent ? `4px solid ${accent}` : undefined }}>
              {card(r)}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
