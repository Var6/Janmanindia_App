import Link from "next/link";
import type { ReactNode, HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Padding = "none" | "sm" | "md" | "lg";
const PAD: Record<Padding, string> = { none: "", sm: "p-4", md: "p-5", lg: "p-6 sm:p-7" };

interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  variant?: "default" | "inset" | "hero";
  padding?: Padding;
  /** Hover lift + accent border; implied when `href` is set. */
  interactive?: boolean;
  href?: string;
  children: ReactNode;
}

/** The one surface. Replaces ~230 hand-rolled rounded-2xl/border/surface cards. */
export function Card({ variant = "default", padding = "md", interactive, href, className, children, ...rest }: CardProps) {
  const cls = cn(
    "rounded-[var(--radius-card)] border",
    variant === "inset" ? "bg-(--bg-secondary) border-(--border-2)" : "bg-(--surface) border-(--border)",
    variant === "hero" && "page-hero",
    (interactive || href) && "card-lift block",
    PAD[padding], className
  );
  const style = variant === "default" ? { boxShadow: "var(--shadow-sm)" } : undefined;
  if (href) return <Link href={href} className={cls} style={style}>{children}</Link>;
  return <div className={cls} style={style} {...rest}>{children}</div>;
}

/** Title row for a card: title, optional count chip, description and a right-hand action. */
export function CardHeader({ title, description, count, action, className }: { title: ReactNode; description?: ReactNode; count?: number; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-3 mb-3", className)}>
      <div className="min-w-0">
        <h3 className="text-base font-bold text-(--text) leading-tight flex items-center gap-2">
          <span className="truncate">{title}</span>
          {typeof count === "number" && (
            <span className="text-xs font-semibold px-1.5 py-0.5 rounded-full" style={{ background: "var(--bg-secondary)", color: "var(--muted)" }}>{count}</span>
          )}
        </h3>
        {description && <p className="text-sm text-(--muted) mt-0.5">{description}</p>}
      </div>
      {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
    </div>
  );
}

export function CardFooter({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mt-4 pt-3 border-t border-(--border) flex items-center justify-between gap-3 flex-wrap", className)}>{children}</div>;
}

export default Card;
