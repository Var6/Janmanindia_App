"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, CheckCircle2, MapPin, Phone } from "lucide-react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { Badge } from "@/components/ui/Badge";
import { SkeletonRow } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/ToastProvider";
import type { Tone } from "@/lib/status-tones";
import { useT } from "@/components/i18n/LanguageProvider";

interface SosAlert {
  _id: string;
  location: string;
  description: string;
  status: string;
  stage?: string;
  createdAt: string;
  raisedBy?: { name?: string; phone?: string } | null;
}

const STAGE_LABEL: Record<string, string> = {
  plv: "With PLVs", socialworker: "With Social Worker", litigation: "With Litigation", resolved: "Resolved",
};
const STAGE_TONE: Record<string, Tone> = {
  plv: "warning", socialworker: "error", litigation: "accent", resolved: "success",
};

/** Reusable SOS queue for any responder tier (PLV / social worker / litigation
 *  / director). Fetches /api/sos — which already returns only the alerts this
 *  role may act on — and offers Escalate / Resolve (the API enforces who can do
 *  what at each stage). */
export default function SosQueuePanel({
  title, subtitle, escalateLabel, allowEscalate = true, emptyText,
}: {
  title: string;
  subtitle?: string;
  escalateLabel: string;
  allowEscalate?: boolean;
  emptyText: string;
}) {
  const t = useT();
  const { toast } = useToast();
  const [alerts, setAlerts] = useState<SosAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/sos").then((r) => r.json()).then((d) => setAlerts(d.alerts ?? [])).catch(() => {}).finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function act(alertId: string, action: "escalate" | "resolve") {
    setBusy(alertId);
    try {
      const res = await fetch("/api/sos", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alertId, action }),
      });
      if (res.ok) {
        load();
        toast(action === "resolve" ? t("Alert marked resolved") : t("Alert escalated"), "success");
      } else {
        const d = await res.json().catch(() => ({}));
        toast(d.error ?? t("Could not update the alert."), "error");
      }
    } finally { setBusy(null); }
  }

  return (
    <section className="space-y-3">
      <div>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: "var(--error)" }} aria-hidden />
          <h2 className="font-semibold text-(--text)">{title}</h2>
          <Badge tone={alerts.length ? "error" : "neutral"}>{alerts.length}</Badge>
        </div>
        {subtitle && <p className="text-xs text-(--muted) mt-1">{subtitle}</p>}
      </div>

      {loading ? (
        <Card padding="none" className="divide-y divide-(--border)" aria-busy="true">
          {[0, 1].map((i) => <div key={i} className="px-5 py-4"><SkeletonRow /></div>)}
        </Card>
      ) : alerts.length === 0 ? (
        <EmptyState size="sm" icon={<CheckCircle2 size={20} />} title={emptyText} />
      ) : (
        <ul className="space-y-3">
          {alerts.map((a) => {
            const stage = a.stage ?? "socialworker";
            return (
              <li key={a._id}>
                <Card style={{ background: "color-mix(in srgb, var(--error) 5%, var(--surface))", borderColor: "color-mix(in srgb, var(--error) 30%, var(--border))" }}>
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="min-w-0">
                      <p className="font-semibold text-(--text)">{a.raisedBy?.name ?? t("Unknown")}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-(--muted) mt-1">
                        {a.raisedBy?.phone && (
                          <a href={`tel:${a.raisedBy.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 hover:underline" style={{ color: "var(--accent)" }}>
                            <Phone size={12} aria-hidden />{a.raisedBy.phone}
                          </a>
                        )}
                        <span className="inline-flex items-center gap-1"><MapPin size={12} aria-hidden />{a.location}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <Badge tone={STAGE_TONE[stage] ?? "neutral"}>{t(STAGE_LABEL[stage] ?? "With Social Worker")}</Badge>
                      <p className="text-xs text-(--muted) mt-1 tabular-nums">
                        {new Date(a.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-(--text) mt-3 whitespace-pre-line">{a.description}</p>
                  <div className="flex flex-wrap gap-2 mt-4">
                    {allowEscalate && a.stage !== "litigation" && (
                      <Button variant="danger" size="sm" loading={busy === a._id} leftIcon={<ArrowUpRight size={14} aria-hidden />} onClick={() => act(a._id, "escalate")}>
                        {escalateLabel}
                      </Button>
                    )}
                    <Button variant="outline" size="sm" disabled={busy === a._id} leftIcon={<CheckCircle2 size={14} aria-hidden />} onClick={() => act(a._id, "resolve")}>
                      {t("Mark Resolved")}
                    </Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
