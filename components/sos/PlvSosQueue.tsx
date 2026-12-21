"use client";

import { useEffect, useState } from "react";
import Card from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { useT } from "@/components/i18n/LanguageProvider";
import SosQueuePanel from "@/components/sos/SosQueuePanel";

/** Shown on the community SOS page only when the signed-in member is an
 *  approved PLV (Para-Legal Volunteer). PLVs are the first tier of the SOS
 *  ladder: they triage incoming community alerts and escalate genuine ones to
 *  a social worker. */
export default function PlvSosQueue() {
  const t = useT();
  const [isPlv, setIsPlv] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/users/me")
      .then((r) => r.json())
      .then((d) => setIsPlv(d.user?.plvStatus === "approved"))
      .catch(() => setIsPlv(false));
  }, []);

  if (!isPlv) return null;

  return (
    <Card>
      <Badge tone="accent" className="mb-3 uppercase tracking-widest">{t("PLV")}</Badge>
      <SosQueuePanel
        title={t("Incoming SOS to triage")}
        subtitle={t("As a Para-Legal Volunteer, you're the first responder. Confirm genuine emergencies and escalate them to a social worker.")}
        escalateLabel={t("Escalate to social worker")}
        emptyText={t("No incoming SOS alerts right now.")}
      />
    </Card>
  );
}
