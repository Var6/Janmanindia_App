"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type ToastKind = "success" | "error" | "info" | "warning";
interface ToastOptions { kind?: ToastKind; /** ms; default 5000 */ duration?: number; action?: { label: string; onClick: () => void } }
interface Toast extends Required<Pick<ToastOptions, "kind" | "duration">> { id: number; message: string; action?: ToastOptions["action"] }

interface ToastContextValue {
  /** toast("Saved") · toast("Failed", "error") · toast("Sent", { kind: "success", action: { label: "Undo", onClick } }) */
  toast: (message: string, kindOrOpts?: ToastKind | ToastOptions) => void;
}
const ToastContext = createContext<ToastContextValue>({ toast: () => {} });
export function useToast(): ToastContextValue { return useContext(ToastContext); }

const ACCENT: Record<ToastKind, string> = { success: "var(--success)", error: "var(--error)", info: "var(--info)", warning: "var(--warning)" };
const ICON: Record<ToastKind, string> = { success: "✓", error: "✕", info: "i", warning: "!" };
const MAX_VISIBLE = 4;

export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const timers = useRef<Map<number, { t: ReturnType<typeof setTimeout>; left: number; started: number }>>(new Map());

  const dismiss = useCallback((id: number) => {
    const tm = timers.current.get(id); if (tm) clearTimeout(tm.t); timers.current.delete(id);
    setToasts((prev) => prev.filter((x) => x.id !== id));
  }, []);
  const arm = useCallback((id: number, ms: number) => {
    timers.current.set(id, { t: setTimeout(() => dismiss(id), ms), left: ms, started: Date.now() });
  }, [dismiss]);
  const pause = (id: number) => { const tm = timers.current.get(id); if (!tm) return; clearTimeout(tm.t); tm.left = Math.max(800, tm.left - (Date.now() - tm.started)); };
  const resume = (id: number) => { const tm = timers.current.get(id); if (tm) arm(id, tm.left); };

  const toast = useCallback((message: string, kindOrOpts: ToastKind | ToastOptions = "info") => {
    const opts: ToastOptions = typeof kindOrOpts === "string" ? { kind: kindOrOpts } : kindOrOpts;
    const id = nextId.current++;
    const item: Toast = { id, message, kind: opts.kind ?? "info", duration: opts.duration ?? 5000, action: opts.action };
    setToasts((prev) => [...prev, item].slice(-MAX_VISIBLE));
    arm(id, item.duration);
  }, [arm]);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div aria-live="polite" aria-atomic="false"
        className="fixed z-[9999] flex flex-col gap-2 pointer-events-none inset-x-3 bottom-3 sm:inset-x-auto sm:bottom-auto sm:top-4 sm:right-4 sm:w-[360px]">
        {toasts.map((t) => (
          <div key={t.id} role={t.kind === "error" ? "alert" : "status"} className="toast-ribbon pointer-events-auto flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium"
            style={{ background: "var(--surface)", borderColor: "var(--border)", borderLeft: `4px solid ${ACCENT[t.kind]}`, boxShadow: "var(--shadow-md)", color: "var(--text)" }}
            onMouseEnter={() => pause(t.id)} onMouseLeave={() => resume(t.id)}>
            <span className="shrink-0 w-[18px] h-[18px] rounded-full text-[11px] font-bold flex items-center justify-center" style={{ background: ACCENT[t.kind], color: "white" }} aria-hidden>{ICON[t.kind]}</span>
            <span className="min-w-0 flex-1">{t.message}</span>
            {t.action && (
              <button type="button" onClick={() => { t.action?.onClick(); dismiss(t.id); }} className="shrink-0 text-xs font-bold underline-offset-2 hover:underline" style={{ color: "var(--accent)" }}>{t.action.label}</button>
            )}
            <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss" className="shrink-0 text-(--muted) hover:text-(--text) px-1">✕</button>
          </div>
        ))}
      </div>
      <style>{`.toast-ribbon{animation:toast-in .18s ease-out}@keyframes toast-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}@media(min-width:640px){@keyframes toast-in{from{opacity:0;transform:translateY(-8px) translateX(8px)}to{opacity:1;transform:none}}}`}</style>
    </ToastContext.Provider>
  );
}
