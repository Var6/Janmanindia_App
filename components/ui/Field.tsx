import React from "react";

interface Props {
  label: string;
  hint?: string;
  /** Shown as small italic helper under the input ("e.g. …"). Use to give a
   *  realistic value the user can pattern-match against — not a generic
   *  description. Bad: "your full name". Good: "Priya Sharma". */
  example?: string;
  required?: boolean;
  children: React.ReactNode;
  error?: string;
  /** Optional id wired up to the input — `htmlFor` on the label and used for
   *  the aria-describedby chain on the helper text. */
  htmlFor?: string;
}

/** Labelled form field with helper text — designed for community users in
 *  Bihar who may need extra hand-holding. Surfaces label, hint, AND example
 *  so the user always knows what to type. */
export default function Field({ label, hint, example, required, children, error, htmlFor }: Props) {
  const hintId    = hint    && htmlFor ? `${htmlFor}-hint`    : undefined;
  const errorId   = error   && htmlFor ? `${htmlFor}-error`   : undefined;
  const exampleId = example && htmlFor ? `${htmlFor}-example` : undefined;

  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor}
        className="flex items-center gap-1.5 text-sm font-semibold text-(--text)">
        {label}
        {required && (
          <span aria-hidden style={{ color: "var(--error, #dc2626)" }}>*</span>
        )}
        {required && <span className="sr-only"> (required)</span>}
      </label>
      {hint && <p id={hintId} className="text-xs text-(--muted) leading-relaxed">{hint}</p>}
      {children}
      {example && (
        <p id={exampleId} className="text-[12px] text-(--muted) italic">
          e.g. <span className="not-italic font-mono text-(--text-2)">{example}</span>
        </p>
      )}
      {error && (
        <p id={errorId} role="alert"
          className="flex items-center gap-1.5 text-xs font-medium"
          style={{ color: "var(--error-text)" }}>
          <span aria-hidden>⚠</span>
          {error}
        </p>
      )}
    </div>
  );
}

/** Visual primitives. Polished focus states, hover feedback, disabled
 *  styling, and a uniform ring colour across input/textarea/select. */
const BASE_INPUT = `
  w-full px-3.5 py-2.5 rounded-[var(--radius-control)]
  border border-(--border) bg-(--bg) text-(--text) text-base sm:text-sm
  aria-invalid:border-(--error) aria-invalid:ring-2 aria-invalid:ring-(--error)/20
  placeholder:text-(--muted)/60 placeholder:italic
  hover:border-(--muted-2)
  focus:outline-none focus:border-(--accent) focus:ring-2 focus:ring-(--accent)/25
  disabled:opacity-50 disabled:cursor-not-allowed
  transition-all duration-150
`.trim().replace(/\s+/g, " ");

/** Extra control props shared by Input / Textarea / Select. */
type ControlExtras = { /** Error styling + aria-invalid */ invalid?: boolean; controlSize?: "sm" | "md" };
const SIZE_CLS = { sm: "py-1.5 text-sm", md: "" } as const;

interface InputWithIconProps extends React.InputHTMLAttributes<HTMLInputElement>, ControlExtras {
  /** Optional icon glyph rendered inside the input on the left (e.g. an emoji
   *  or a small inline SVG). Adds left padding automatically. */
  leftIcon?: React.ReactNode;
}

/** Pre-styled <input> matching Field. Supports an optional leftIcon for the
 *  search / search-with-magnifier pattern. */
export function Input({ leftIcon, className, invalid, controlSize = "md", ...rest }: InputWithIconProps) {
  const cls = `${BASE_INPUT} ${SIZE_CLS[controlSize]} ${leftIcon ? "pl-10" : ""} ${className ?? ""}`.trim();
  if (!leftIcon) return <input {...rest} aria-invalid={invalid || undefined} className={cls} />;
  return (
    <div className="relative">
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-(--muted) pointer-events-none">{leftIcon}</span>
      <input {...rest} aria-invalid={invalid || undefined} className={cls} />
    </div>
  );
}

export function Textarea({ invalid, controlSize = "md", className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & ControlExtras) {
  return <textarea {...props} aria-invalid={invalid || undefined} className={`${BASE_INPUT} ${SIZE_CLS[controlSize]} resize-y min-h-20 ${className ?? ""}`.trim()} />;
}

export function Select({ invalid, controlSize = "md", className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & ControlExtras) {
  return <select {...props} aria-invalid={invalid || undefined} className={`${BASE_INPUT} ${SIZE_CLS[controlSize]} pr-9 cursor-pointer ${className ?? ""}`.trim()} />;
}
