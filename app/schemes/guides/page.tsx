import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { BookOpenCheck, Briefcase, ExternalLink, FileSearch, GraduationCap, HeartPulse, Home, Phone, PiggyBank } from "lucide-react";
import { getSessionFromCookies } from "@/lib/auth";
import { getServerT } from "@/lib/i18n-server";
import { SCHEME_GUIDES } from "@/lib/scheme-guides";
import ResourceHubTabs from "@/components/resources/ResourceHubTabs";
import PageHeader from "@/components/ui/PageHeader";
import Card from "@/components/ui/Card";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

const CATEGORY_ICON: Record<string, ReactNode> = {
  "Right to Information": <FileSearch size={18} aria-hidden />,
  Employment: <Briefcase size={18} aria-hidden />,
  Housing: <Home size={18} aria-hidden />,
  Health: <HeartPulse size={18} aria-hidden />,
  Pension: <PiggyBank size={18} aria-hidden />,
  Education: <GraduationCap size={18} aria-hidden />,
};

/** Static "how to apply" guides — the old /community/rtps content, now a tab of /schemes. */
export default async function SchemeGuidesPage() {
  const session = await getSessionFromCookies();
  if (!session) redirect("/login");
  const t = await getServerT();
  const isCommunity = session.role === "community";

  return (
    <div className="space-y-5">
      <ResourceHubTabs />
      <PageHeader
        icon={<BookOpenCheck size={24} />}
        title={t("Government Schemes & Rights")}
        subtitle={t("Know your entitlements. Click any scheme to apply on the official government portal.")}
      />

      <Alert
        tone="info"
        title={t("Need help applying?")}
        action={isCommunity ? <Button size="sm" variant="outline" href="/community/appointments">{t("Request an appointment")}</Button> : undefined}
      >
        {t("Your social worker can assist you with the application process. Request an appointment from the Appointments section.")}
      </Alert>

      <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SCHEME_GUIDES.map((g) => (
          <li key={g.id} id={g.id} className="scroll-mt-20 min-w-0">
            <Card className="h-full flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
                  {CATEGORY_ICON[g.category] ?? <BookOpenCheck size={18} aria-hidden />}
                </span>
                <div className="min-w-0 flex-1">
                  <Badge tone="accent">{t(g.category)}</Badge>
                  <h2 className="font-bold text-(--text) mt-1.5 leading-snug">{t(g.title)}</h2>
                  <p className="text-xs text-(--muted) lang-hi">{g.hi}</p>
                </div>
              </div>

              <p className="text-sm text-(--muted) leading-relaxed">{t(g.description)}</p>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-(--muted) mb-2">{t("How to apply:")}</p>
                <ol className="space-y-1.5">
                  {g.steps.map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-(--text)">
                      <span className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 mt-px" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
                        {i + 1}
                      </span>
                      <span>{t(step)}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                <Button size="sm" variant="outline" href={g.link} target="_blank" rel="noopener noreferrer" rightIcon={<ExternalLink size={14} aria-hidden />}>
                  {t("Apply at")} {new URL(g.link).hostname}
                </Button>
                {g.helpline && (
                  <Button size="sm" variant="ghost" href={`tel:${g.helpline.replace(/[^\d+]/g, "")}`} leftIcon={<Phone size={14} aria-hidden />}>
                    {g.helpline}
                  </Button>
                )}
              </div>
            </Card>
          </li>
        ))}
      </ul>

      <Card className="text-center">
        <p className="text-sm text-(--muted)">
          {t("Don't see the scheme you need?")}{" "}
          <a href="https://services.india.gov.in" target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline underline-offset-2" style={{ color: "var(--accent)" }}>
            {t("Browse all schemes on India.gov.in")}
          </a>
        </p>
      </Card>
    </div>
  );
}
