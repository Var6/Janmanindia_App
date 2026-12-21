import DashboardLoading from "@/components/ui/DashboardLoading";

/** Mirrors the director dashboard: 6 KPI tiles, 4 chart cards, two queues. */
export default function Loading() {
  return <DashboardLoading stats={6} charts={4} />;
}
