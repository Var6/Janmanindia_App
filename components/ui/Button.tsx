import Link from "next/link";
import type { ReactNode, ButtonHTMLAttributes, AnchorHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { Spinner } from "./LoadingState";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "dangerSoft" | "link";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANT: Record<ButtonVariant, string> = {
  primary:    "bg-(--accent) text-(--accent-contrast) hover:bg-(--accent-hover) shadow-[var(--shadow-xs)]",
  secondary:  "bg-(--bg-secondary) text-(--text) hover:bg-(--surface-2) border border-transparent",
  outline:    "bg-(--surface) text-(--text) border border-(--border) hover:border-(--accent) hover:text-(--accent)",
  ghost:      "bg-transparent text-(--text) hover:bg-(--bg-secondary)",
  danger:     "bg-(--error) text-white hover:brightness-95",
  dangerSoft: "bg-(--error-bg) text-(--error-text) hover:brightness-95",
  link:       "bg-transparent text-(--accent) underline-offset-2 hover:underline h-auto px-0",
};
const SIZE: Record<ButtonSize, string> = {
  sm: "h-[var(--control-sm)] px-3 text-xs gap-1.5",
  md: "h-[var(--control-md)] px-4 text-sm gap-2",
  lg: "h-[var(--control-lg)] px-5 text-base gap-2",
};

interface Common {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  /** Stretch to the container width (handy for mobile CTAs). */
  full?: boolean;
  className?: string;
  children?: ReactNode;
}
type AsButton = Common & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & { href?: undefined };
type AsLink   = Common & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "className" | "children" | "href"> & { href: string };
export type ButtonProps = AsButton | AsLink;

/**
 * The one button. Replaces the 14 hand-rolled primary recipes and 500+ raw
 * <button>s. Renders a Next <Link> when `href` is given. `type` defaults to
 * "button" so buttons inside forms never submit by accident.
 */
export default function Button(props: ButtonProps) {
  const { variant = "primary", size = "md", loading = false, leftIcon, rightIcon, full, className, children, ...rest } = props as Common & Record<string, unknown>;
  const cls = cn(
    "inline-flex items-center justify-center font-semibold whitespace-nowrap select-none",
    "rounded-[var(--radius-control)] transition-[background-color,border-color,color,box-shadow,filter] duration-150",
    "disabled:opacity-50 disabled:cursor-not-allowed aria-busy:cursor-progress",
    VARIANT[variant], variant === "link" ? "text-sm" : SIZE[size], full && "w-full", className
  );
  const inner = (
    <>
      {loading ? <Spinner size={size === "lg" ? 18 : 14} /> : leftIcon}
      {children && <span className="truncate">{children}</span>}
      {!loading && rightIcon}
    </>
  );
  if ("href" in props && typeof props.href === "string") {
    const { href, ...a } = rest as unknown as AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };
    return <Link href={href} className={cls} {...a}>{inner}</Link>;
  }
  const { type = "button", disabled, ...b } = rest as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button type={type} className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...b}>
      {inner}
    </button>
  );
}
