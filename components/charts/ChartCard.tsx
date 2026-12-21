import type { ReactNode } from "react";
import { BarChart3 } from "lucide-react";
import Card, { CardHeader } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";

/**
 * Surface for one dashboard chart: h3 title, optional description/action and
 * the plot. Server component — pass translated strings in.
 *
 * `empty` short-circuits to a small EmptyState (never a broken plot) when the
 * data behind the chart is all zero. Every chart primitive carries its own
 * text labels and values, so no separate table is needed.
 */
export default function ChartCard({ title, description, action, empty, emptyTitle, children, className }: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  /** True when there is nothing to plot. */
  empty: boolean;
  emptyTitle: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader title={title} description={description} action={action} />
      {empty ? <EmptyState size="sm" icon={<BarChart3 size={18} aria-hidden />} title={emptyTitle} /> : children}
    </Card>
  );
}
