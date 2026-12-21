import DashboardLoading from "@/components/ui/DashboardLoading";

/** Mirrors the finance dashboard: 3 KPI tiles, 4 chart cards, two queues. */
export default function Loading() {
  return <DashboardLoading stats={3} charts={4} />;
}
