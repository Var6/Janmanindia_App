import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const COLS: Record<number, string> = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5", 6: "lg:grid-cols-6" };

/** Responsive KPI grid: 2 columns on phones, 3 on tablets, `cols` on desktop. */
export default function StatGrid({ cols = 4, children, className }: { cols?: 3 | 4 | 5 | 6; children: ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4", COLS[cols], className)}>{children}</div>;
}
