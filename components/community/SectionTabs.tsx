"use client";

import type { ReactNode } from "react";
import { Calendar, FolderOpen, MessageCircle, Mic, Siren } from "lucide-react";
import Tabs from "@/components/ui/Tabs";
import { useT } from "@/components/i18n/LanguageProvider";

interface Tab {
  href: string;
  label: string;
  icon?: ReactNode;
}

interface Props {
  tabs: Tab[];
  /** Optional sub-heading shown under the tab strip. */
  description?: string;
}

/** A horizontal tab strip used by the community side of the app to group
 *  several pages under a single sidebar entry — Speak to Us / SOS / Chat under
 *  "Help & Support", Case Tracker / Appointments under "Cases & Appointments".
 *  Link-based (the shared Tabs primitive in href mode) so each underlying page
 *  keeps its own data-fetching logic. */
export default function SectionTabs({ tabs, description }: Props) {
  return (
    <div className="space-y-2">
      <Tabs items={tabs.map((tab) => ({ id: tab.href, href: tab.href, label: tab.label, icon: tab.icon }))} />
      {description && <p className="text-xs text-(--muted) px-1">{description}</p>}
    </div>
  );
}

/** Help & Support — Speak to Us / SOS / Chat. */
export function CommunityHelpTabs() {
  const t = useT();
  return (
    <SectionTabs
      tabs={[
        { href: "/community/speak-to-us", label: t("Speak to us"), icon: <Mic size={16} aria-hidden /> },
        { href: "/community/sos",         label: t("SOS"),         icon: <Siren size={16} aria-hidden /> },
        { href: "/chat",                  label: t("Chat"),        icon: <MessageCircle size={16} aria-hidden /> },
      ]}
      description={t("Reach out for help — record a voice message, raise an emergency alert, or chat with your social worker.")}
    />
  );
}

/** Cases & Appointments — case tracking and appointment booking. */
export function CommunityCasesTabs() {
  const t = useT();
  return (
    <SectionTabs
      tabs={[
        { href: "/community/case-tracker", label: t("Case tracker"), icon: <FolderOpen size={16} aria-hidden /> },
        { href: "/community/appointments", label: t("Appointments"), icon: <Calendar size={16} aria-hidden /> },
      ]}
      description={t("Track your cases and book meetings with your team.")}
    />
  );
}
