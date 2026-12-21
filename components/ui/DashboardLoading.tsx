import { Skeleton, SkeletonRow } from "@/components/ui/Skeleton";

const CARD = "rounded-[var(--radius-card)] border border-(--border) bg-(--surface)";

/**
 * Loading fallback for the role dashboards. Mirrors the redesigned layout
 * block for block — hero page header, "awaiting you" KPI tiles, the 2×2
 * Trends charts and two work queues — so the page settles into place instead
 * of jumping from a table-shaped placeholder to cards and charts.
 */
export default function DashboardLoading({ stats = 6, charts = 4 }: { stats?: number; charts?: number }) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      {/* PageHeader hero */}
      <div className="page-hero px-5 sm:px-6 py-5 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4 min-w-0">
          <Skeleton w={48} h={48} rounded={16} />
          <div className="space-y-2">
            <Skeleton w={220} h={20} />
            <Skeleton w={300} h={11} />
          </div>
        </div>
        <Skeleton w={132} h={40} rounded="var(--radius-control)" />
      </div>

      {/* Awaiting you — StatGrid */}
      <section className="space-y-3">
        <Skeleton w={120} h={11} />
        <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 ${stats >= 6 ? "lg:grid-cols-6" : stats === 5 ? "lg:grid-cols-5" : stats === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
          {Array.from({ length: stats }).map((_, i) => (
            <div key={i} className={`${CARD} p-4 space-y-3`} style={{ boxShadow: "var(--shadow-sm)" }}>
              <div className="flex items-center justify-between gap-2">
                <Skeleton w="60%" h={10} />
                <Skeleton w={36} h={36} rounded={12} />
              </div>
              <Skeleton w={44} h={28} />
            </div>
          ))}
        </div>
      </section>

      {/* Trends — 2×2 chart cards */}
      <section className="space-y-3">
        <Skeleton w={80} h={11} />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {Array.from({ length: charts }).map((_, i) => (
            <div key={i} className={`${CARD} p-5`} style={{ boxShadow: "var(--shadow-sm)" }}>
              <div className="space-y-1.5">
                <Skeleton w="40%" h={14} />
                <Skeleton w="60%" h={10} />
              </div>
              {i % 2 === 0 ? (
                <div className="mt-5 flex items-center gap-6">
                  <Skeleton w={140} h={140} rounded="full" className="shrink-0" />
                  <div className="flex-1 space-y-2.5">
                    {Array.from({ length: 4 }).map((_, j) => <SkeletonRow key={j} withAvatar={false} />)}
                  </div>
                </div>
              ) : (
                <div className="mt-5 h-[160px] flex items-end gap-2">
                  {[55, 80, 40, 95, 65, 75, 50, 85, 60, 70, 45, 90].map((h, j) => (
                    <Skeleton key={j} h={`${h}%`} className="flex-1" rounded={4} />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Work queues */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {Array.from({ length: 2 }).map((_, i) => (
          <section key={i} className={`${CARD} overflow-hidden`} style={{ boxShadow: "var(--shadow-sm)" }}>
            <header className="px-4 sm:px-5 py-3 border-b border-(--border) flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Skeleton w={110} h={12} />
                <Skeleton w={28} h={18} rounded="full" />
              </div>
              <Skeleton w={56} h={10} />
            </header>
            <div className="divide-y divide-(--border)">
              {Array.from({ length: 5 }).map((_, j) => (
                <div key={j} className="px-4 sm:px-5 py-3"><SkeletonRow /></div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
