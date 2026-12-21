import DashboardLoading from "@/components/ui/DashboardLoading";

/** Mirrors the socialworker dashboard: 5 KPI tiles, 4 chart cards, two queues. */
export default function Loading() {
  return <DashboardLoading stats={5} charts={4} />;
}
