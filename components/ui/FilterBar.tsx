"use client";

import type { ReactNode } from "react";
import { Search, X } from "lucide-react";
import { Input, Select } from "./Field";
import Button from "./Button";
import { useT } from "@/components/i18n/LanguageProvider";
import { cn } from "@/lib/cn";

/**
 * The toolbar above every queue / list: search on the left, export-style
 * actions on the right, labelled filter selects underneath, a "Clear filters"
 * link when any filter is active, and a one-line result summary. Wraps
 * naturally on phones — nothing is hidden.
 */
export default function FilterBar({ search, children, actions, onClear, activeCount = 0, summary, className }: {
  search?: { value: string; onChange: (v: string) => void; placeholder?: string; ariaLabel?: string };
  /** Filter controls — usually <FilterSelect>s. */
  children?: ReactNode;
  /** Right-hand actions (export buttons, sort). */
  actions?: ReactNode;
  onClear?: () => void;
  activeCount?: number;
  summary?: ReactNode;
  className?: string;
}) {
  const t = useT();
  return (
    <div className={cn("rounded-[var(--radius-card)] border border-(--border) bg-(--surface) p-3 space-y-2.5", className)}>
      {(search || actions) && (
        <div className="flex flex-wrap items-center gap-2">
          {search && (
            <div className="flex-1 min-w-48">
              <Input controlSize="sm" leftIcon={<Search size={14} aria-hidden />} value={search.value}
                onChange={(e) => search.onChange(e.target.value)} placeholder={search.placeholder ?? t("Search…")}
                aria-label={search.ariaLabel ?? search.placeholder ?? t("Search")} type="search" />
            </div>
          )}
          {actions && <div className="flex items-center gap-1.5 flex-wrap ml-auto">{actions}</div>}
        </div>
      )}
      {(children || (onClear && activeCount > 0)) && (
        <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
          {children}
          {onClear && activeCount > 0 && (
            <Button variant="link" size="sm" onClick={onClear} leftIcon={<X size={12} aria-hidden />} className="self-end pb-1.5">
              {t("Clear filters")} ({activeCount})
            </Button>
          )}
        </div>
      )}
      {summary && <p className="text-xs text-(--muted)">{summary}</p>}
    </div>
  );
}

/** A labelled dropdown filter. `options` may be plain strings or {value,label}. */
export function FilterSelect({ label, value, onChange, options, allLabel, className }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: Array<string | { value: string; label: string }>;
  /** When given, an "all" option is prepended with value "all". */
  allLabel?: string;
  className?: string;
}) {
  return (
    <label className={cn("flex flex-col gap-1 min-w-36", className)}>
      <span className="text-[11px] uppercase tracking-wide font-semibold text-(--muted)">{label}</span>
      <Select controlSize="sm" value={value} onChange={(e) => onChange(e.target.value)} className="text-xs">
        {allLabel !== undefined && <option value="all">{allLabel}</option>}
        {options.map((o) => {
          const v = typeof o === "string" ? o : o.value;
          const l = typeof o === "string" ? o : o.label;
          return <option key={v} value={v}>{l}</option>;
        })}
      </Select>
    </label>
  );
}
