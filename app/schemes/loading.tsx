import { SkeletonPageHeader } from "@/components/ui/Skeleton";
import { SkeletonList } from "@/components/ui/LoadingState";

export default function Loading() {
  return <div className="space-y-6"><SkeletonPageHeader /><SkeletonList rows={6} /></div>;
}
