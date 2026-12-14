"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastProvider";
import { useT } from "@/components/i18n/LanguageProvider";

/** Advocate confirm / decline for an appointment a social worker handed over
 *  (status "approved_sw"). Same PATCH payloads as /appointments. */
export default function AppointmentConfirmActions({ id }: { id: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const t = useT();
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);

  async function decide(decision: "approve" | "reject") {
    setBusy(decision);
    try {
      const res = await fetch("/api/appointments", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ appointmentId: id, action: decision === "approve" ? "confirm_litigation" : "reject_litigation" }),
      });
      if (!res.ok) { const d = await res.json().catch(() => ({})); toast(d.error ?? t("Could not update the appointment."), "error"); return; }
      toast(decision === "approve" ? t("Appointment confirmed.") : t("Appointment declined."), "success");
      router.refresh();
    } finally { setBusy(null); }
  }

  return (
    <div className="flex gap-1.5">
      <Button size="sm" onClick={() => decide("approve")} loading={busy === "approve"} disabled={!!busy}>{t("Confirm")}</Button>
      <Button size="sm" variant="dangerSoft" onClick={() => decide("reject")} loading={busy === "reject"} disabled={!!busy}>{t("Decline")}</Button>
    </div>
  );
}
