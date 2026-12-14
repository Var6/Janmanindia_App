"use client";

import Link from "next/link";
import { useRef } from "react";

interface Props {
  href?: string;
  icon?: React.ReactNode;
  title: string;
  description?: string;
  accent?: string;          // CSS color
  size?: "sm" | "md" | "lg";
  children?: React.ReactNode;
  onClick?: () => void;
}

/**
 * Bento-style card with cursor-tracking spotlight (Aceternity-inspired).
 * Wraps in <Link> when href is provided, otherwise renders a div / button.
 */
export default function BentoCard({
  href, icon, title, description,
  accent = "var(--accent)",
  size = "md", children, onClick,
}: Props) {
  const ref = useRef<HTMLDivElement | null>(null);

  const padding = size === "sm" ? "p-4" : size === "lg" ? "p-7" : "p-5";

  const inner = (
    <div ref={ref}
      className={`relative overflow-hidden rounded-2xl border card-lift ${padding} group`}
      style={{ background: "var(--surface)", borderColor: "var(--border)", boxShadow: "var(--shadow-sm)" }}>

      <div className="relative">
        {(icon || title) && (
          <div className="flex items-start gap-3 mb-2">
            {icon && (
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0"
                style={{ background: `color-mix(in srgb, ${accent} 12%, transparent)`, color: accent }}>
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h3 className="font-semibold text-(--text) leading-tight">{title}</h3>
              {description && <p className="text-xs text-(--muted) mt-0.5">{description}</p>}
            </div>
          </div>
        )}
        {children}
      </div>
    </div>
  );

  if (href) return <Link href={href} className="block">{inner}</Link>;
  if (onClick) return <button onClick={onClick} className="block w-full text-left">{inner}</button>;
  return inner;
}
