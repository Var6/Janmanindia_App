"use client";

import { useEffect, useState } from "react";
import { Mail, Phone, PhoneCall } from "lucide-react";
import { NATIONAL_EMERGENCY } from "@/lib/helplines";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { SkeletonRow } from "@/components/ui/Skeleton";
import { useT } from "@/components/i18n/LanguageProvider";

interface SW { _id: string; name: string; phone: string | null; email: string | null }
interface Helpline {
  _id: string; district: string;
  primaryName: string; primaryPhone: string;
  secondaryName?: string; secondaryPhone?: string; notes?: string;
}

const tel = (n: string) => `tel:${n.replace(/[^\d+]/g, "")}`;

/**
 * Three-tier contact ladder for community members:
 *   1. Assigned Social Worker (always shown first)
 *   2. District helpline — revealed only after the user clicks "SW not reachable"
 *   3. National emergency — always available below
 */
export default function CommunityContactPanel() {
  const t = useT();
  const [sw, setSw] = useState<SW | null>(null);
  const [helpline, setHelpline] = useState<Helpline | null>(null);
  const [district, setDistrict] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [showFallback, setShowFallback] = useState(false);

  useEffect(() => {
    fetch("/api/community/contacts")
      .then((r) => r.json())
      .then((d) => {
        setSw(d.assignedSocialWorker);
        setHelpline(d.districtHelpline);
        setDistrict(d.district);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  if (!loaded) {
    return <Card aria-busy="true"><SkeletonRow trailing={false} /></Card>;
  }

  return (
    <div className="space-y-4">
      {/* Assigned SW — primary contact */}
      <Card style={{ background: "var(--accent-subtle)", borderColor: "var(--accent-muted)" }}>
        <p className="text-xs font-bold uppercase tracking-wide mb-1" style={{ color: "var(--accent)" }}>
          {t("Your Social Worker")} · {t("First point of contact")}
        </p>
        {sw ? (
          <>
            <p className="font-semibold text-(--text)">{sw.name}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {sw.phone ? (
                <Button href={tel(sw.phone)} leftIcon={<Phone size={16} aria-hidden />}>{sw.phone}</Button>
              ) : (
                <p className="text-xs text-(--muted)">{t("No phone on file.")}</p>
              )}
              {sw.email && (
                <Button href={`mailto:${sw.email}`} variant="outline" leftIcon={<Mail size={16} aria-hidden />}>{t("Email")}</Button>
              )}
            </div>
            {!showFallback && (
              <Button variant="link" className="mt-3" onClick={() => setShowFallback(true)}>
                {t("Social Worker not reachable? Show district helpline →")}
              </Button>
            )}
          </>
        ) : (
          <>
            <p className="text-sm text-(--text)">{t("No social worker assigned yet.")}</p>
            <p className="text-xs text-(--muted) mt-1">{t("Use the district helpline below in the meantime.")}</p>
          </>
        )}
      </Card>

      {/* District helpline — gated unless no SW or user clicked the fallback link */}
      {(showFallback || !sw) && (
        helpline ? (
          <Card>
            <p className="text-xs font-bold uppercase tracking-wide text-(--muted) mb-1">
              {t("District Helpline")} · {helpline.district}
            </p>
            <p className="font-semibold text-(--text)">{helpline.primaryName}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button href={tel(helpline.primaryPhone)} leftIcon={<PhoneCall size={16} aria-hidden />}>{helpline.primaryPhone}</Button>
              {helpline.secondaryPhone && (
                <Button href={tel(helpline.secondaryPhone)} variant="outline">{t("Alt:")} {helpline.secondaryPhone}</Button>
              )}
            </div>
            {helpline.notes && <p className="text-xs text-(--muted) mt-2">{helpline.notes}</p>}
          </Card>
        ) : (
          <Card className="text-center">
            <p className="text-sm text-(--muted)">
              {district
                ? `${t("No district helpline configured yet for")} ${district}.`
                : t("District not set on your profile — HR can configure helplines per district.")}
            </p>
          </Card>
        )
      )}

      {/* National emergency — always shown */}
      <Card>
        <p className="text-xs font-bold uppercase tracking-wide text-(--muted) mb-2">
          {t("National Emergency")} · {t("always available")}
        </p>
        <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {NATIONAL_EMERGENCY.map((h) => (
            <li key={h.number}>
              <a href={tel(h.number)}
                className="block rounded-[var(--radius-control)] border border-(--border) px-3 py-2 hover:border-(--accent) transition-colors">
                <p className="text-xs text-(--muted) truncate">{t(h.name)}</p>
                <p className="text-sm font-mono font-semibold" style={{ color: "var(--accent)" }}>{h.number}</p>
              </a>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
