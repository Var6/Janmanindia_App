import DashboardLoading from "@/components/ui/DashboardLoading";

/** Mirrors the community dashboard: 4 KPI tiles, 2 chart cards, two queues. */
export default function Loading() {
  return <DashboardLoading stats={4} charts={2} />;
}
