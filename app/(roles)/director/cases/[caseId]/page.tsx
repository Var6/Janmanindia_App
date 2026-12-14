import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SkeletonPage } from "@/components/ui/Skeleton";
import { getSessionFromCookies } from "@/lib/auth";
import CaseDetailPage from "@/components/shared/CaseDetailPage";
import { getServerT } from "@/lib/i18n-server";

export default async function AdminCaseDetailPage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const session = await getSessionFromCookies();
  if (!session || (session.role !== "director" && session.role !== "superadmin")) {
    redirect("/login");
  }

  const t = await getServerT();

  const { caseId } = await params;

  // Director and superadmin can edit cases — add documents, advance stages,
  // append diary entries — alongside the assigned litigation member.
  // Community members keep view-only access via /community/case-tracker.
  // useSearchParams (tab routing) needs a Suspense boundary above the client page.
  return (
    <Suspense fallback={<SkeletonPage />}>
      <CaseDetailPage
        caseId={caseId}
        canEdit={true}
        canManageCarePlan={true}
        backHref="/director/cases"
        backLabel={t("All Cases")}
        dashboardHref="/director"
      />
    </Suspense>
  );
}
