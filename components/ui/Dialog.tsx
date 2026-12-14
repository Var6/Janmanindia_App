"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";
import Button from "./Button";
import { useT } from "@/components/i18n/LanguageProvider";

/* ── Core modal ──────────────────────────────────────────────────────────── */
export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  size?: "sm" | "md" | "lg";
  footer?: ReactNode;
  children?: ReactNode;
  /** Prevent closing via backdrop / Esc (e.g. while submitting). */
  locked?: boolean;
}

const SIZE = { sm: "max-w-sm", md: "max-w-lg", lg: "max-w-2xl" };
const FOCUSABLE = 'a[href],button:not([disabled]),textarea,input,select,[tabindex]:not([tabindex="-1"])';

/** Accessible modal: portal, backdrop, Esc, focus trap + restore, scroll lock, internal scroll. */
export function Dialog({ open, onClose, title, description, size = "md", footer, children, locked }: DialogProps) {
  const [mounted, setMounted] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const restore = useRef<HTMLElement | null>(null);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    restore.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const first = panel.current?.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? panel.current)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !locked) { e.stopPropagation(); onClose(); }
      if (e.key === "Tab" && panel.current) {
        const els = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
        if (!els.length) return;
        const [a, z] = [els[0], els[els.length - 1]];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prevOverflow; restore.current?.focus?.(); };
  }, [open, locked, onClose]);

  if (!mounted || !open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4" role="presentation">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={() => !locked && onClose()} aria-hidden />
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={title ? "dlg-title" : undefined} tabIndex={-1}
        className={cn("relative w-full flex flex-col outline-none border border-(--border) bg-(--surface) text-(--text)",
          "rounded-t-[var(--radius-card)] sm:rounded-[var(--radius-card)] max-h-[92dvh] sm:max-h-[85vh]", SIZE[size])}
        style={{ boxShadow: "var(--shadow-xl)" }}>
        {(title || description) && (
          <div className="px-5 pt-5 pb-3">
            {title && <h2 id="dlg-title" className="text-lg font-bold leading-tight">{title}</h2>}
            {description && <p className="text-sm text-(--muted) mt-1">{description}</p>}
          </div>
        )}
        <div className="px-5 pb-5 overflow-y-auto min-h-0 flex-1">{children}</div>
        {footer && <div className="px-5 py-3 border-t border-(--border) flex items-center justify-end gap-2 flex-wrap bg-(--bg-secondary)/60 rounded-b-[var(--radius-card)]">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

/* ── Confirm ─────────────────────────────────────────────────────────────── */
export interface ConfirmOptions {
  title: ReactNode;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button for destructive actions. */
  danger?: boolean;
}

export function ConfirmDialog({ open, onCancel, onConfirm, busy, title, description, confirmLabel, cancelLabel, danger }: ConfirmOptions & { open: boolean; onCancel: () => void; onConfirm: () => void; busy?: boolean }) {
  const t = useT();
  return (
    <Dialog open={open} onClose={onCancel} title={title} description={description} size="sm" locked={busy}
      footer={<>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>{cancelLabel ?? t("Cancel")}</Button>
        <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} loading={busy}>{confirmLabel ?? t("Confirm")}</Button>
      </>} />
  );
}

/* ── Reason (replaces window.prompt for rejections) ──────────────────────── */
export interface ReasonOptions extends ConfirmOptions { placeholder?: string; required?: boolean; }

export function ReasonDialog({ open, onCancel, onSubmit, busy, title, description, confirmLabel, cancelLabel, danger, placeholder, required = true }: ReasonOptions & { open: boolean; onCancel: () => void; onSubmit: (reason: string) => void; busy?: boolean }) {
  const t = useT();
  const [value, setValue] = useState("");
  useEffect(() => { if (open) setValue(""); }, [open]);
  const ok = !required || value.trim().length > 0;
  return (
    <Dialog open={open} onClose={onCancel} title={title} description={description} size="sm" locked={busy}
      footer={<>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>{cancelLabel ?? t("Cancel")}</Button>
        <Button variant={danger ? "danger" : "primary"} onClick={() => onSubmit(value.trim())} disabled={!ok} loading={busy}>{confirmLabel ?? t("Submit")}</Button>
      </>}>
      <textarea autoFocus rows={3} value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder ?? t("Add a reason…")}
        className="w-full rounded-[var(--radius-control)] border border-(--border) bg-(--bg) px-3 py-2 text-base sm:text-sm resize-y" />
    </Dialog>
  );
}

/* ── Promise-based hooks: const ok = await confirm({...}); const why = await reason({...}) ── */
type Pending =
  | { kind: "confirm"; opts: ConfirmOptions; resolve: (v: boolean) => void }
  | { kind: "reason";  opts: ReasonOptions;  resolve: (v: string | null) => void };

const DialogCtx = createContext<{ confirm: (o: ConfirmOptions) => Promise<boolean>; reason: (o: ReasonOptions) => Promise<string | null> }>({
  confirm: async () => false, reason: async () => null,
});

export function DialogProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const confirm = useCallback((opts: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ kind: "confirm", opts, resolve })), []);
  const reason  = useCallback((opts: ReasonOptions)  => new Promise<string | null>((resolve) => setPending({ kind: "reason",  opts, resolve })), []);
  const settle = (v: boolean | string | null) => { if (!pending) return; (pending.resolve as (x: unknown) => void)(v); setPending(null); };
  return (
    <DialogCtx.Provider value={{ confirm, reason }}>
      {children}
      {pending?.kind === "confirm" && <ConfirmDialog open {...pending.opts} onCancel={() => settle(false)} onConfirm={() => settle(true)} />}
      {pending?.kind === "reason"  && <ReasonDialog  open {...pending.opts} onCancel={() => settle(null)}  onSubmit={(r) => settle(r)} />}
    </DialogCtx.Provider>
  );
}
export function useConfirm() { return useContext(DialogCtx).confirm; }
export function useReason()  { return useContext(DialogCtx).reason; }

export default Dialog;
