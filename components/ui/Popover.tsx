"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

type Pos = { top: number; left?: number; right?: number; maxHeight: number };

/**
 * Portal popover anchored to a trigger element. Because it renders on
 * document.body it is never clipped by an `overflow-hidden` card or table
 * (the advocate-picker bug). Flips above the trigger when there is no room
 * below, closes on outside click / Esc, and re-positions on scroll/resize.
 * Below the `sm` breakpoint it becomes a bottom sheet so pickers stay
 * thumb-reachable on phones.
 */
export default function Popover({ anchorRef, open, onClose, children, align = "end", widthClass = "w-64", title, className }: {
  anchorRef: RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Which edge of the trigger the panel lines up with. */
  align?: "start" | "end";
  widthClass?: string;
  /** Sheet heading on mobile (ignored on desktop). */
  title?: ReactNode;
  className?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Pos | null>(null);
  const [sheet, setSheet] = useState(false);

  useLayoutEffect(() => {
    if (!open) return;
    const GAP = 6, PAD = 8, PANEL = 320;
    const place = () => {
      const a = anchorRef.current;
      if (!a) return;
      const isSheet = window.innerWidth < 640;
      setSheet(isSheet);
      if (isSheet) return;
      const r = a.getBoundingClientRect();
      const below = window.innerHeight - r.bottom - GAP - PAD;
      const above = r.top - GAP - PAD;
      const flip = below < Math.min(PANEL, 200) && above > below;
      const maxHeight = Math.max(120, Math.min(PANEL, flip ? above : below));
      const top = flip ? Math.max(PAD, r.top - GAP - maxHeight) : r.bottom + GAP;
      setPos(align === "end"
        ? { top, right: Math.max(PAD, window.innerWidth - r.right), maxHeight }
        : { top, left: Math.max(PAD, r.left), maxHeight });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [open, align, anchorRef]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node;
      if (panel.current?.contains(t) || anchorRef.current?.contains(t)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, anchorRef]);

  if (!open || typeof document === "undefined") return null;

  if (sheet) {
    return createPortal(
      <div className="fixed inset-0 z-[95]" role="presentation">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden />
        <div ref={panel} role="dialog" aria-modal="true"
          className={cn("absolute inset-x-0 bottom-0 max-h-[70dvh] overflow-y-auto rounded-t-[var(--radius-card)] border-t border-(--border) bg-(--surface) text-(--text) p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]", className)}
          style={{ boxShadow: "var(--shadow-xl)" }}>
          <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-(--border)" aria-hidden />
          {title && <p className="px-3 pb-2 text-sm font-bold">{title}</p>}
          {children}
        </div>
      </div>,
      document.body,
    );
  }

  if (!pos) return null;
  return createPortal(
    <div ref={panel} role="dialog"
      className={cn("fixed z-[95] overflow-y-auto rounded-[var(--radius-control)] border border-(--border) bg-(--surface) text-(--text) p-1", widthClass, className)}
      style={{ top: pos.top, left: pos.left, right: pos.right, maxHeight: pos.maxHeight, boxShadow: "var(--shadow-lg)" }}>
      {children}
    </div>,
    document.body,
  );
}
