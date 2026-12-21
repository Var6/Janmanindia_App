"use client";

import { useEffect, useState } from "react";
import { Award } from "lucide-react";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Alert from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import Field, { Textarea } from "@/components/ui/Field";
import { toneFor } from "@/lib/status-tones";
import { useT } from "@/components/i18n/LanguageProvider";

type PlvStatus = "none" | "requested" | "approved" | "rejected";

type Profile = {
  role: string;
  communityProfile?: {
    plvStatus?: PlvStatus;
    plvMotivation?: string;
    plvRequestedAt?: string;
    plvDecidedAt?: string;
    plvRejectionReason?: string;
  };
};

const STATUS_LABEL: Record<PlvStatus, string> = {
  none:      "Not yet requested",
  requested: "Awaiting social worker review",
  approved:  "Approved Para Legal Volunteer",
  rejected:  "Application not accepted",
};

export default function PlvSection() {
  const t = useT();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [motivation, setMotivation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function load() {
    try {
      const res = await fetch("/api/users/me");
      const data = await res.json();
      if (res.ok && data.user) setProfile(data.user as Profile);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  if (loading || !profile || profile.role !== "community") return null;

  const status = (profile.communityProfile?.plvStatus ?? "none") as PlvStatus;
  const decidedAt = profile.communityProfile?.plvDecidedAt;
  const rejectionReason = profile.communityProfile?.plvRejectionReason;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (motivation.trim().length < 20) {
      setError(t("Please write at least 20 characters about your motivation."));
      return;
    }
    setBusy(true); setError(""); setSuccess(false);
    try {
      const res = await fetch("/api/users/me/plv-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motivation: motivation.trim() }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? t("Request failed")); return; }
      setSuccess(true);
      setMotivation("");
      load();
    } finally {
      setBusy(false);
    }
  }

  const canApply = status === "none" || status === "rejected";

  return (
    <Card padding="lg" className="space-y-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
            <Award size={20} aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold text-(--text)">{t("Become a Para Legal Volunteer (PLV)")}</h2>
            <p className="text-xs text-(--muted) mt-1 max-w-md leading-relaxed">
              {t("PLVs are trained community members who help neighbours navigate FIRs, RTIs, and entitlements. You'll get free training and join a network of grassroots legal first-responders.")}
            </p>
          </div>
        </div>
        <Badge tone={toneFor("plv", status)} className="shrink-0">{t(STATUS_LABEL[status])}</Badge>
      </div>

      {status === "approved" && (
        <Alert tone="success" title={t("You're an approved PLV. Welcome to the team.")}>
          {decidedAt && <>{t("Approved on")} {new Date(decidedAt).toLocaleDateString("en-IN")}. </>}
          {t("Watch your dashboard for upcoming PLV training sessions and field assignments.")}
        </Alert>
      )}

      {status === "requested" && (
        <Alert tone="warning" title={t("Your application is with the social worker team.")}>
          {t("You'll be notified once a decision is made — usually within 7 days.")}
          {profile.communityProfile?.plvMotivation && (
            <p className="mt-2 italic">“{profile.communityProfile.plvMotivation}”</p>
          )}
        </Alert>
      )}

      {status === "rejected" && rejectionReason && (
        <Alert tone="error" title={t("Your previous application was not accepted.")}>
          <span className="font-medium">{t("Reason:")} </span>{rejectionReason}
          <span className="block mt-1 opacity-80">{t("You can re-apply below with updated context.")}</span>
        </Alert>
      )}

      {canApply && (
        <form onSubmit={submit} className="space-y-3">
          {error && <Alert tone="error">{error}</Alert>}
          {success && <Alert tone="success">{t("Request submitted — your social worker will review it shortly.")}</Alert>}
          <Field label={t("Why do you want to become a PLV?")} hint={`${motivation.length} / 20+ ${t("characters")}`}>
            <Textarea value={motivation} onChange={e => setMotivation(e.target.value)} required minLength={20} rows={4}
              placeholder={t("Tell us about your community, what kind of cases you've helped with informally, languages you speak, hours you can volunteer per week…")} />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" loading={busy} disabled={motivation.trim().length < 20}>
              {busy ? t("Submitting…") : t("Request to become a PLV")}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
