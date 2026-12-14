"use client";

import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/Field";
import { StatusBadge } from "@/components/ui/Badge";
import { useT } from "@/components/i18n/LanguageProvider";

export type CaseRef = { _id: string; caseNumber: string; caseTitle: string; status?: string };

interface Props {
  value?: CaseRef | null;
  onChange: (c: CaseRef | null) => void;
  placeholder?: string;
  disabled?: boolean;
  /** Compact (smaller padding/text) — useful inside table cells. */
  compact?: boolean;
}

/**
 * Typeahead picker for cases. Searches caseNumber + caseTitle via the
 * existing /api/cases?q=… endpoint. Selected case is shown as a chip with a
 * clear button; clearing reverts to the search input.
 */
export default function CaseSearchInput({ value, onChange, placeholder, disabled, compact }: Props) {
  const t = useT();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<CaseRef[]>([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (value) return;
    if (q.length < 1) { setResults([]); return; }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setBusy(true);
      try {
        const res = await fetch(`/api/cases?q=${encodeURIComponent(q)}&limit=8`);
        const data = await res.json();
        setResults((data.cases ?? []).map((c: { _id: string; caseNumber: string; caseTitle: string; status: string }) => ({
          _id: String(c._id), caseNumber: c.caseNumber, caseTitle: c.caseTitle, status: c.status,
        })));
        setOpen(true);
      } finally {
        setBusy(false);
      }
    }, 200);
  }, [q, value]);

  const text = compact ? "text-xs" : "text-sm";

  if (value) {
    return (
      <div className={`flex items-center gap-2 rounded-[var(--radius-control)] border px-3 ${compact ? "py-1" : "py-2"} ${text}`}
        style={{ background: "var(--accent-subtle)", borderColor: "var(--accent-muted)", color: "var(--text)" }}>
        <span className="font-mono font-semibold" style={{ color: "var(--accent)" }}>{value.caseNumber}</span>
        <span className="text-(--muted) truncate">— {value.caseTitle}</span>
        {!disabled && (
          <button type="button" onClick={() => { onChange(null); setQ(""); }} aria-label={t("Clear")}
            className="ml-auto shrink-0 w-6 h-6 rounded-md flex items-center justify-center text-(--muted) hover:bg-(--bg-secondary) hover:text-(--text)">
            <X size={12} aria-hidden />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="relative">
      <Input value={q} onChange={(e) => setQ(e.target.value)} disabled={disabled}
        controlSize={compact ? "sm" : "md"} leftIcon={<Search size={14} aria-hidden />}
        placeholder={placeholder ?? t("Search by case # or title…")}
        onBlur={() => setTimeout(() => setOpen(false), 200)}
        onFocus={() => results.length > 0 && setOpen(true)}
        className={compact ? "text-xs" : undefined} />
      {busy && <span className="absolute right-2 top-1/2 -translate-y-1/2 text-(--muted) text-xs">…</span>}
      {open && results.length > 0 && (
        <ul className="absolute z-20 mt-1 w-full rounded-[var(--radius-control)] border border-(--border) bg-(--surface) overflow-hidden max-h-60 overflow-y-auto"
          style={{ boxShadow: "var(--shadow-lg)" }}>
          {results.map((c) => (
            <li key={c._id}>
              <button type="button" onMouseDown={(e) => { e.preventDefault(); onChange(c); setQ(""); setResults([]); setOpen(false); }}
                className={`w-full text-left px-3 ${compact ? "py-1.5" : "py-2"} hover:bg-(--bg-secondary) transition-colors`}>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-[12px] font-bold px-1.5 py-0.5 rounded"
                    style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
                    {c.caseNumber}
                  </span>
                  {c.status && <StatusBadge domain="case" value={c.status} />}
                </div>
                <p className={`${text} text-(--text) truncate mt-0.5`}>{c.caseTitle}</p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
