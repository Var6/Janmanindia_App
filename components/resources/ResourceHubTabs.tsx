"use client";

import { BookOpenCheck, ScrollText, Wallet } from "lucide-react";
import Tabs from "@/components/ui/Tabs";
import { useT } from "@/components/i18n/LanguageProvider";

/**
 * Schemes · Livelihood · Guides — one strip on the three resource pages so
 * community members (one sidebar entry) and staff (two) move between them
 * without going back to the sidebar.
 */
export default function ResourceHubTabs() {
  const t = useT();
  return (
    <Tabs
      ariaLabel={t("Resources")}
      items={[
        { id: "schemes",    href: "/schemes",        exact: true, label: t("Schemes"),    icon: <ScrollText size={16} aria-hidden /> },
        { id: "livelihood", href: "/livelihood",     label: t("Livelihood"), icon: <Wallet size={16} aria-hidden /> },
        { id: "guides",     href: "/schemes/guides", label: t("Guides"),     icon: <BookOpenCheck size={16} aria-hidden /> },
      ]}
    />
  );
}
