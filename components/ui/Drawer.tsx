"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

/** Off-canvas panel (mobile nav, create flows, mobile filters). Portal + backdrop + Esc + scroll lock. */
export default function Drawer({ open, onClose, side = "right", title, children, widthClass, className }: {
  open: boolean; onClose: () => void; side?: "left" | "right" | "bottom"; title?: ReactNode; children: ReactNode;
  /** e.g. "max-w-sm" (default) — ignored for side="bottom". */ widthClass?: string; className?: string;
}) {
  const [mounted, setMounted] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey); panel.current?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!mounted || !open) return null;
  const pos = side === "left" ? "inset-y-0 left-0 h-dvh" : side === "right" ? "inset-y-0 right-0 h-dvh" : "inset-x-0 bottom-0 max-h-[85dvh] rounded-t-[var(--radius-card)]";
  return createPortal(
    <div className="fixed inset-0 z-[90]" role="presentation">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} aria-hidden />
      <div ref={panel} role="dialog" aria-modal="true" tabIndex={-1}
        className={cn("absolute flex flex-col outline-none bg-(--surface) text-(--text) border-(--border)", pos,
          side === "bottom" ? "w-full border-t" : cn("w-[88vw]", widthClass ?? "max-w-sm", side === "left" ? "border-r" : "border-l"), className)}
        style={{ boxShadow: "var(--shadow-xl)" }}>
        {title && (
          <div className="flex items-center justify-between gap-3 px-4 h-14 border-b border-(--border) shrink-0">
            <h2 className="text-base font-bold truncate">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-lg hover:bg-(--bg-secondary) text-(--muted)">✕</button>
          </div>
        )}
        <div className="flex-1 min-h-0 overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body
  );
}
