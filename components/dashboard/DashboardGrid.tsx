import type { ReactNode } from "react";

/** Dashboard body: work queues in the wide column, personal widgets in the rail (stacked below on <lg). */
export default function DashboardGrid({ main, rail }: { main: ReactNode; rail?: ReactNode }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem] items-start">
      <div className="space-y-6 min-w-0">{main}</div>
      {rail && <aside className="space-y-6 min-w-0" aria-label="Personal widgets">{rail}</aside>}
    </div>
  );
}
