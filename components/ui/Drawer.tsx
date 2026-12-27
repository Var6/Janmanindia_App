"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

const subscribeNoop = () => () => {};

/** Off-canvas panel (mobile nav, create flows, mobile filters). Portal + backdrop + Esc + scroll lock. */
export default function Drawer({ open, onClose, side = "right", title, children, widthClass, className }: {
  open: boolean; onClose: () => void; side?: "left" | "right" | "bottom"; title?: ReactNode; children: ReactNode;
  /** e.g. "max-w-sm" (default) — ignored for side="bottom". */ widthClass?: string; className?: string;
}) {
  // True only in the browser (the portal needs document.body).
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const panel = useRef<HTMLDivElement>(null);
  // Callers pass an inline `onClose`, so its identity changes on every parent
  // render (i.e. on every keystroke in a form inside the drawer). Keep the
  // latest one in a ref so the open/focus effect below runs only when the
  // drawer actually opens — otherwise it re-focused the panel after each
  // character, pulling focus out of the field being typed in.
  const onCloseRef = useRef(onClose);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onCloseRef.current(); };
    document.addEventListener("keydown", onKey); panel.current?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open]);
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
