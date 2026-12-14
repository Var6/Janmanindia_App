"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { TONE_STYLE, type Tone } from "@/lib/status-tones";

/** Inline message band. `error` renders with role="alert" so screen readers announce it. */
export default function Alert({ tone = "info", title, children, action, dismissible, className }: {
  tone?: Exclude<Tone, "neutral" | "accent">; title?: ReactNode; children?: ReactNode; action?: ReactNode; dismissible?: boolean; className?: string;
}) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  const s = TONE_STYLE[tone];
  const glyph = { error: "✕", warning: "!", info: "i", success: "✓" }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"}
      className={cn("flex items-start gap-3 rounded-[var(--radius-control)] border px-3.5 py-3 text-sm", className)}
      style={{ background: s.background, color: s.color, borderColor: s.border }}>
      <span aria-hidden className="mt-0.5 w-5 h-5 rounded-full shrink-0 text-[11px] font-bold flex items-center justify-center"
        style={{ background: "currentColor" }}><span style={{ color: s.background }}>{glyph}</span></span>
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title ? "mt-0.5" : undefined, "opacity-90")}>{children}</div>}
      </div>
      {action}
      {dismissible && (
        <button type="button" onClick={() => setOpen(false)} aria-label="Dismiss" className="shrink-0 opacity-70 hover:opacity-100 px-1">✕</button>
      )}
    </div>
  );
}
