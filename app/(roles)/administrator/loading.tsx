import DashboardLoading from "@/components/ui/DashboardLoading";

/** Mirrors the administrator dashboard: 4 KPI tiles, 4 chart cards, two queues. */
export default function Loading() {
  return <DashboardLoading stats={4} charts={4} />;
}
