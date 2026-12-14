import type { ReactNode, ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** The glyph (any node — inline SVG, lucide icon, emoji). */
  icon: ReactNode;
  /** Required accessible name; also shown as a styled tooltip. */
  label: string;
  size?: "sm" | "md";
  variant?: "ghost" | "outline" | "solid";
  /** Small numeric badge (e.g. unread count). Hidden when 0/undefined. */
  badge?: number;
  /** Hide the tooltip (e.g. when a visible label sits next to the button). */
  noTip?: boolean;
}

/** Square icon-only button with a mandatory accessible label. */
export default function IconButton({ icon, label, size = "md", variant = "ghost", badge, noTip, className, type = "button", ...rest }: Props) {
  const v = {
    ghost:   "text-(--muted) hover:text-(--text) hover:bg-(--bg-secondary)",
    outline: "text-(--text) border border-(--border) bg-(--surface) hover:border-(--accent)",
    solid:   "text-(--accent-contrast) bg-(--accent) hover:bg-(--accent-hover)",
  }[variant];
  return (
    <button type={type} aria-label={label} data-tip={noTip ? undefined : label}
      className={cn("relative inline-flex items-center justify-center shrink-0 rounded-[var(--radius-control)] transition-colors",
        size === "sm" ? "w-[var(--control-sm)] h-[var(--control-sm)]" : "w-[var(--control-md)] h-[var(--control-md)]",
        "disabled:opacity-50 disabled:cursor-not-allowed", v, className)}
      {...rest}>
      {icon}
      {badge ? (
        <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full text-[10px] font-bold leading-4 text-center"
          style={{ background: "var(--error)", color: "white" }}>{badge > 99 ? "99+" : badge}</span>
      ) : null}
    </button>
  );
}
