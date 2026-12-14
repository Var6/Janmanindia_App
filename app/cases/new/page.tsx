import { FilePlus2 } from "lucide-react";
import AppShell from "@/components/shared/AppShell";
import CreateCaseForm from "@/components/shared/CreateCaseForm";
import CreateLitigationCaseForm from "@/components/shared/CreateLitigationCaseForm";
import CreateClientButton from "@/components/shared/CreateClientButton";
import PageHeader from "@/components/ui/PageHeader";
import { getSessionFromCookies } from "@/lib/auth";
import { getServerT } from "@/lib/i18n-server";

const STAFF = ["socialworker", "litigation", "hr", "finance", "administrator", "director", "superadmin"];

/**
 * Staff-facing "file a new case" page. Any logged-in staff role can open a case
 * here (community members use /community/file-case). Every case still requires
 * the mandatory reporter name + mobile + point of contact, enforced by the form
 * and re-checked by POST /api/cases.
 *
 * Litigation gets the full court-aware form (the same one as on /litigation/
 * cases); everyone else gets the short intake. After creation the user lands
 * on the new case when their role has a case detail route.
 */
export default async function NewCasePage() {
  const t = await getServerT();
  const session = await getSessionFromCookies();
  const role = session?.role ?? "";
  const detailHrefBase =
    role === "socialworker" ? "/socialworker/cases"
    : role === "director" || role === "superadmin" ? "/director/cases"
    : undefined;

  return (
    <AppShell allow={STAFF}>
      <div className="max-w-3xl mx-auto space-y-4">
        <PageHeader icon={<FilePlus2 size={24} />} title={t("File a New Case")}
          subtitle={t("Open a case for a victim/client. Name, mobile and a point of contact are required.")}>
          <CreateClientButton />
        </PageHeader>
        {role === "litigation"
          ? <CreateLitigationCaseForm defaultOpen />
          : <CreateCaseForm defaultOpen detailHrefBase={detailHrefBase} />}
      </div>
    </AppShell>
  );
}
