import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Consistent "nothing here" block — replaces ~100 bare "No …" strings and emoji cards. */
export default function EmptyState({ icon, title, description, action, size = "md", className }: {
  icon?: ReactNode; title: ReactNode; description?: ReactNode; action?: ReactNode; size?: "sm" | "md"; className?: string;
}) {
  return (
    <div className={cn("text-center rounded-[var(--radius-card)] border border-dashed border-(--border) bg-(--surface)",
        size === "sm" ? "px-4 py-6" : "px-6 py-10", className)}>
      {icon && (
        <div className="mx-auto mb-3 w-11 h-11 rounded-xl flex items-center justify-center text-xl"
          style={{ background: "var(--bg-secondary)", color: "var(--muted)" }}>{icon}</div>
      )}
      <p className="text-sm font-semibold text-(--text)">{title}</p>
      {description && <p className="text-sm text-(--muted) mt-1 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
