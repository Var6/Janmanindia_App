import { SkeletonPageHeader } from "@/components/ui/Skeleton";
import { SkeletonForm } from "@/components/ui/LoadingState";

export default function Loading() {
  return <div className="space-y-6"><SkeletonPageHeader /><SkeletonForm fields={8} /></div>;
}
