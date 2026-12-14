"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { TONE_STYLE, toneFor, labelFor, type Tone, type StatusDomain } from "@/lib/status-tones";
import { useT } from "@/components/i18n/LanguageProvider";

interface BadgeProps {
  tone?: Tone;
  size?: "sm" | "md";
  /** Leading status dot. */
  dot?: boolean;
  className?: string;
  children: ReactNode;
}

/** Pill with a semantic tone. Use <StatusBadge> for domain statuses. */
export function Badge({ tone = "neutral", size = "sm", dot, className, children }: BadgeProps) {
  const s = TONE_STYLE[tone];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap border",
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-sm", className)}
      style={{ background: s.background, color: s.color, borderColor: s.border }}>
      {dot && <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: "currentColor" }} aria-hidden />}
      {children}
    </span>
  );
}

/** Status pill driven by lib/status-tones — same status, same look, everywhere. */
export function StatusBadge({ domain, value, size, dot, className }: { domain: StatusDomain; value: string | undefined | null; size?: "sm" | "md"; dot?: boolean; className?: string }) {
  const t = useT();
  return <Badge tone={toneFor(domain, value)} size={size} dot={dot} className={className}>{t(labelFor(domain, value))}</Badge>;
}

export default Badge;
