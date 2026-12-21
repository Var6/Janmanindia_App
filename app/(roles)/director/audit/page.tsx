import { redirect } from "next/navigation";
import { History } from "lucide-react";
import { getSessionFromCookies } from "@/lib/auth";
import { getServerT } from "@/lib/i18n-server";
import PageHeader from "@/components/ui/PageHeader";
import AuditLogClient from "@/components/audit/AuditLogClient";

export const dynamic = "force-dynamic";

/** Organisation audit log — director and superadmin only. */
export default async function AuditLogPage() {
  const session = await getSessionFromCookies();
  if (!session || (session.role !== "director" && session.role !== "superadmin")) redirect("/login");
  const t = await getServerT();
  return (
    <div className="space-y-6">
      <PageHeader icon={<History size={24} />} title={t("Audit log")}
        subtitle={t("Every create, edit, archive and restore across the organisation — which record, what changed, who did it and with which role.")} />
      <AuditLogClient role={session.role} />
    </div>
  );
}
