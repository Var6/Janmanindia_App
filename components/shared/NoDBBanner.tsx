"use client";
import Alert from "@/components/ui/Alert";
import { useT } from "@/components/i18n/LanguageProvider";

export default function NoDBBanner() {
  const t = useT();
  return (
    <Alert tone="warning" title={t("Database not connected — showing empty state")}>
      {t("Add")} <code className="rounded px-1 py-0.5 font-mono text-xs" style={{ background: "rgba(0,0,0,0.08)" }}>MONGODB_URI</code> {t("to")}{" "}
      <code className="rounded px-1 py-0.5 font-mono text-xs" style={{ background: "rgba(0,0,0,0.08)" }}>.env.local</code> {t("and restart the server.")}
    </Alert>
  );
}
