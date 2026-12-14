"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

export interface Step { id: string; label: string; }

/**
 * Numbered horizontal steps for long forms. Steps before the current one are
 * ticked; clicking a step calls `onSelect` (used as a jump-nav for the
 * single-page litigation intake). In narrow containers only the active
 * step keeps its label (the rest collapse to numbers) so all steps stay
 * visible without sideways scrolling.
 */
export default function Stepper({ steps, current, onSelect, className }: {
  steps: Step[]; current: string; onSelect?: (id: string) => void; className?: string;
}) {
  const idx = Math.max(0, steps.findIndex((s) => s.id === current));
  return (
    <ol className={cn("@container flex items-center gap-1 overflow-x-auto py-1", className)} aria-label="Form sections">
      {steps.map((s, i) => {
        const done = i < idx, active = i === idx;
        const circle = (
          <span className={cn("w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 border transition-colors",
              active ? "bg-(--accent) text-(--accent-contrast) border-(--accent)"
              : done ? "bg-(--success-bg) text-(--success-text) border-transparent"
              : "bg-(--bg-secondary) text-(--muted) border-(--border)")}>
            {done ? <Check size={12} aria-hidden /> : i + 1}
          </span>
        );
        const label = <span className={cn("text-xs font-semibold whitespace-nowrap", active ? "text-(--text)" : "text-(--muted) hidden @4xl:inline")}>{s.label}</span>;
        return (
          <li key={s.id} className="flex items-center gap-1 shrink-0" aria-current={active ? "step" : undefined}>
            {onSelect ? (
              <button type="button" onClick={() => onSelect(s.id)} title={s.label} className="flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-(--bg-secondary) transition-colors">
                {circle}{label}
              </button>
            ) : (
              <span className="flex items-center gap-1.5 px-2 py-1">{circle}{label}</span>
            )}
            {i < steps.length - 1 && <span className="w-4 h-px bg-(--border) shrink-0" aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
