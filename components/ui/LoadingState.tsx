import { Skeleton, SkeletonRow } from "./Skeleton";
import { cn } from "@/lib/cn";

/** Small inline spinner (currentColor). */
export function Spinner({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden className={cn("animate-spin shrink-0", className)} fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Shape-specific skeletons so loading states look like the content they precede. */
export function SkeletonList({ rows = 5, withBadges = true }: { rows?: number; withBadges?: boolean }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-(--border) bg-(--surface) divide-y divide-(--border)">
      {Array.from({ length: rows }).map((_, i) => <SkeletonRow key={i} trailing={withBadges} className="px-5 py-3.5" />)}
    </div>
  );
}

export function SkeletonForm({ fields = 6 }: { fields?: number }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-(--border) bg-(--surface) p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
      {Array.from({ length: fields }).map((_, i) => (
        <div key={i} className="space-y-2"><Skeleton w="35%" h={10} /><Skeleton h={38} rounded={10} /></div>
      ))}
    </div>
  );
}

/** Centered block for client-side fetches (not route transitions). */
export function LoadingBlock({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-(--muted)" role="status" aria-live="polite">
      <Spinner />{label}
    </div>
  );
}
