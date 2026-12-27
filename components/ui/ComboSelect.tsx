"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Input } from "./Field";

export interface ComboOption {
  value: string;
  label: string;
}
export interface ComboGroup {
  group: string;
  options: ComboOption[];
}

/**
 * Type-to-filter picker for long grouped option lists (case types, etc).
 *
 * A plain native <select> with 50+ options silently *commits* a value on the
 * very first keystroke — the browser's built-in typeahead jumps straight to
 * the first option whose text starts with that letter and fires onChange,
 * with no confirmation step. Staff reported this as the form "auto-entering"
 * a case type after typing just one character. This component replaces the
 * native select with the same search-and-pick pattern already used for the
 * victim/client lookup above it: a value is only committed when the user
 * clicks a result, or arrows to it and presses Enter.
 */
export default function ComboSelect({
  id,
  value,
  onChange,
  groups,
  placeholder,
  noMatchLabel,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  groups: ComboGroup[];
  placeholder?: string;
  /** Shown when the typed query matches nothing (defaults to a generic line). */
  noMatchLabel?: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);

  const flat = useMemo(() => groups.flatMap((g) => g.options), [groups]);
  const selected = flat.find((o) => o.value === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((g) => ({ group: g.group, options: g.options.filter((o) => o.label.toLowerCase().includes(q)) }))
      .filter((g) => g.options.length > 0);
  }, [groups, query]);
  const filteredFlat = useMemo(() => filtered.flatMap((g) => g.options), [filtered]);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) { setOpen(false); setQuery(""); }
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  function pick(opt: ComboOption) {
    onChange(opt.value);
    setQuery("");
    setOpen(false);
  }

  return (
    <div className="relative" ref={boxRef}>
      <Input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        autoComplete="off"
        value={open ? query : (selected ? selected.label : "")}
        placeholder={placeholder}
        onFocus={() => { setOpen(true); setQuery(""); setHighlight(0); }}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); setHighlight(0); }}
        // Leaving by keyboard (Tab) must close the list too, or it stays open
        // over the fields below. Option clicks use onMouseDown+preventDefault,
        // so they never blur the input and are unaffected.
        onBlur={() => { setOpen(false); setQuery(""); }}
        onKeyDown={(e) => {
          if (!open) {
            if (e.key === "ArrowDown" || e.key === "Enter") { e.preventDefault(); setOpen(true); setQuery(""); setHighlight(0); }
            return;
          }
          if (e.key === "ArrowDown") { e.preventDefault(); setHighlight((h) => Math.min(h + 1, filteredFlat.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setHighlight((h) => Math.max(h - 1, 0)); }
          else if (e.key === "Enter") { e.preventDefault(); const opt = filteredFlat[highlight]; if (opt) pick(opt); }
          else if (e.key === "Escape") { e.preventDefault(); setOpen(false); setQuery(""); }
        }}
      />
      {open && filtered.length > 0 && (
        <div role="listbox" className="absolute z-10 mt-1 w-full max-h-72 overflow-y-auto rounded-[var(--radius-control)] border border-(--border) bg-(--surface)" style={{ boxShadow: "var(--shadow-lg)" }}>
          {filtered.map((g) => (
            <div key={g.group}>
              <p className="px-3.5 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-(--muted)">{g.group}</p>
              {g.options.map((o) => {
                const idx = filteredFlat.indexOf(o);
                return (
                  <button key={o.value} type="button" role="option" aria-selected={idx === highlight}
                    onMouseDown={(e) => { e.preventDefault(); pick(o); }}
                    onMouseEnter={() => setHighlight(idx)}
                    className="w-full text-left px-4 py-2 text-sm transition-colors border-b border-(--border) last:border-b-0"
                    style={{ background: idx === highlight ? "var(--bg-secondary)" : undefined }}>
                    {o.label}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
      {open && query.trim() && filtered.length === 0 && (
        <p className="text-xs text-(--muted) mt-1 px-1">{noMatchLabel ?? `No matches for “${query}”.`}</p>
      )}
    </div>
  );
}
