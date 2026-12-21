import { redirect } from "next/navigation";
import { getSessionFromCookies } from "@/lib/auth";
import ResourceDirectory from "@/components/resources/ResourceDirectory";
import ResourceHubTabs from "@/components/resources/ResourceHubTabs";

export default async function LivelihoodPage() {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");
  return (
    <div className="space-y-5">
      <ResourceHubTabs />
      <ResourceDirectory kind="livelihood" />
    </div>
  );
}
