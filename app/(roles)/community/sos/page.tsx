"use client";

import { useState } from "react";
import { CheckCircle2, Siren } from "lucide-react";
import CrisisPanel from "@/components/shared/CrisisPanel";
import CommunityContactPanel from "@/components/shared/CommunityContactPanel";
import { detectsDistress } from "@/lib/crisis";
import Field, { Input, Textarea } from "@/components/ui/Field";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Alert from "@/components/ui/Alert";
import { CommunityHelpTabs } from "@/components/community/SectionTabs";
import PlvSosQueue from "@/components/sos/PlvSosQueue";
import { useT } from "@/components/i18n/LanguageProvider";

const AFTER_STEPS = [
  "A nearby Para-Legal Volunteer (PLV) is alerted first and confirms the emergency.",
  "They escalate to your social worker, who steps in.",
  "The litigation team is informed and may open a case.",
];

export default function SosPage() {
  const t = useT();
  const [step, setStep] = useState<"idle" | "form" | "sent">("idle");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [distress, setDistress] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const fd = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/sos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location: fd.get("location"),
          description: fd.get("description"),
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? t("Failed to send SOS. Please try again."));
      } else {
        setStep("sent");
      }
    } catch {
      setError(t("Network error. Please check your connection."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <CommunityHelpTabs />

      {/* SOS first — and sticky under the 56 px top bar, so the button never
          scrolls out of reach while the member reads the contact ladder. */}
      {step === "idle" && (
        <div className="sticky top-14 z-10 py-2" style={{ background: "color-mix(in srgb, var(--bg) 88%, transparent)", backdropFilter: "blur(8px)" }}>
          <button
            type="button"
            onClick={() => setStep("form")}
            className="w-full rounded-[var(--radius-card)] px-5 py-5 sm:py-7 text-left text-white flex items-center gap-4 transition-transform active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--error)"
            style={{
              background: "linear-gradient(135deg, var(--error), color-mix(in srgb, var(--error) 70%, black))",
              boxShadow: "0 12px 32px color-mix(in srgb, var(--error) 35%, transparent)",
            }}
          >
            <span className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0" style={{ background: "rgba(255,255,255,0.16)" }}>
              <Siren size={30} aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-xl sm:text-2xl font-black tracking-wide leading-tight">{t("TAP TO SEND SOS")}</span>
              <span className="block text-sm mt-1" style={{ opacity: 0.9 }}>{t("Your social worker is paged immediately.")}</span>
            </span>
          </button>
        </div>
      )}

      <div className="px-1">
        <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: "var(--error-text)" }}>{t("Emergency")}</p>
        <h1 className="text-2xl font-bold text-(--text) leading-tight">{t("Send an SOS")}</h1>
        <p className="text-sm text-(--muted) mt-1 leading-relaxed">
          {t("Use this only when something is happening right now — danger, ongoing crime, abuse, or police misconduct. Your social worker is paged immediately.")}
        </p>
        {step === "idle" && (
          <p className="text-xs text-(--muted-2) mt-2">{t("Only use in a real emergency. False alerts may suspend your account.")}</p>
        )}
      </div>

      {step === "form" && (
        <Card padding="lg" style={{ borderColor: "color-mix(in srgb, var(--error) 40%, transparent)" }}>
          <form onSubmit={handleSubmit} className="space-y-5">
            <Alert tone="error" title={t("This alert is sent immediately. Don't use it for non-urgent things.")} />
            {error && <Alert tone="error">{error}</Alert>}

            <Field
              label={t("Where are you right now?")}
              required
              hint={t("Be specific so help can find you. Include landmark or building name if possible.")}
              example={t("Khajanchi Hat market, Purnia — outside Sharma Provision Store")}>
              <Input name="location" required autoFocus placeholder={t("District, town, and a landmark")} />
            </Field>

            <Field
              label={t("What is happening?")}
              required
              hint={t("Tell us what's wrong, who's involved, and what you need. Keep it short — every second matters.")}
              example={t("Two men are threatening my brother outside our shop. They have weapons. We need police help.")}>
              <Textarea name="description" required rows={4}
                onChange={(e) => setDistress(detectsDistress(e.currentTarget.value))}
                placeholder={t("What is happening? Who is there?")} />
            </Field>

            <div className="flex flex-col-reverse sm:flex-row gap-3">
              <Button type="button" variant="secondary" size="lg" className="sm:flex-1" onClick={() => setStep("idle")}>
                {t("Cancel")}
              </Button>
              <Button type="submit" variant="danger" size="lg" className="sm:flex-1" loading={loading} leftIcon={<Siren size={18} aria-hidden />}>
                {loading ? t("Sending…") : t("Send SOS Now")}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {step === "sent" && (
        <Card padding="lg" className="text-center" style={{ borderColor: "color-mix(in srgb, var(--success) 35%, transparent)" }}>
          <span className="mx-auto mb-3 w-14 h-14 rounded-full flex items-center justify-center" style={{ background: "var(--success-bg)", color: "var(--success-text)" }}>
            <CheckCircle2 size={28} aria-hidden />
          </span>
          <p className="font-bold text-lg" style={{ color: "var(--success-text)" }}>{t("SOS Alert Sent")}</p>
          <p className="text-sm text-(--muted) mt-1">{t("Your social worker has been notified. Stay where you are if it's safe — help is on the way.")}</p>
          <Button variant="outline" className="mt-4" onClick={() => { setStep("idle"); setDistress(false); }}>
            {t("Send another alert")}
          </Button>
        </Card>
      )}

      {/* Approved PLVs are the first SOS responders — they see this triage
          queue; basic community members don't (it renders nothing for them). */}
      <PlvSosQueue />

      {distress ? <CrisisPanel urgent nationalOnly /> : <CommunityContactPanel />}

      <Card>
        <h2 className="font-bold text-(--text) text-sm mb-3">{t("What happens after you send SOS?")}</h2>
        <ol className="space-y-3">
          {AFTER_STEPS.map((s, i) => (
            <li key={s} className="flex gap-3 text-sm text-(--muted)">
              <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
                {i + 1}
              </span>
              <span>{t(s)}</span>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
