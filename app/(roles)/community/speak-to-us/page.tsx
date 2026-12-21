"use client";

import { useEffect, useState } from "react";
import { Mic, Send } from "lucide-react";
import VoiceRecorder from "@/components/shared/VoiceRecorder";
import { SkeletonRow } from "@/components/ui/Skeleton";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Alert from "@/components/ui/Alert";
import Field, { Textarea } from "@/components/ui/Field";
import { Badge } from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import Section from "@/components/ui/Section";
import PageHeader from "@/components/ui/PageHeader";
import { toneFor } from "@/lib/status-tones";
import { CommunityHelpTabs } from "@/components/community/SectionTabs";
import { useT } from "@/components/i18n/LanguageProvider";

type Msg = {
  _id: string;
  audioUrl: string;
  durationSec?: number;
  message?: string;
  status: "new" | "heard" | "responded";
  responseNote?: string;
  createdAt: string;
};

function fmt(sec?: number) {
  if (!sec) return "";
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** Member-facing wording for the voice-message status (tones come from lib/status-tones). */
const STATUS_LABEL: Record<string, string> = {
  new:       "Sent — awaiting review",
  heard:     "Heard by team",
  responded: "Team responded",
};

export default function SpeakToUsPage() {
  const t = useT();
  const [audioUrl, setAudioUrl]     = useState("");
  const [duration, setDuration]     = useState(0);
  const [text, setText]             = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess]       = useState("");
  const [error, setError]           = useState("");
  const [history, setHistory]       = useState<Msg[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  useEffect(() => {
    fetch("/api/community/voice-message")
      .then(r => r.json())
      .then(d => setHistory(d.messages ?? []))
      .catch(() => {})
      .finally(() => setLoadingHistory(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!audioUrl) { setError(t("Please record a voice message first.")); return; }
    setSubmitting(true); setError("");
    try {
      const res = await fetch("/api/community/voice-message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioUrl, durationSec: duration || undefined, message: text.trim() || undefined }),
      });
      const d = await res.json();
      if (!res.ok) { setError(d.error ?? t("Failed to send.")); return; }
      setHistory(prev => [d.voiceMessage, ...prev]);
      setAudioUrl(""); setDuration(0); setText("");
      setSuccess(t("Your message has been sent! Our team will listen and reach out to you."));
      setTimeout(() => setSuccess(""), 6000);
    } catch {
      setError(t("Network error — please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <CommunityHelpTabs />

      <PageHeader
        icon={<Mic size={24} />}
        title={t("Speak to Us")}
        subtitle={t("Can't type? No problem — record your voice and we'll listen. Our team will reach out to you. You don't need a verified account to send a message.")}
      />

      <Card padding="lg">
        <form onSubmit={handleSubmit} className="space-y-5">
          <h2 className="font-semibold text-(--text)">{t("Send a Voice Message")}</h2>

          {success && <Alert tone="success">{success}</Alert>}
          {error && <Alert tone="error">{error}</Alert>}

          {audioUrl ? (
            <div className="rounded-[var(--radius-control)] border border-(--border) bg-(--bg) p-4 space-y-2">
              <p className="text-sm font-medium text-(--text)">
                {t("Recording ready")} {duration ? `· ${fmt(duration)}` : ""}
              </p>
              <audio controls src={audioUrl} className="w-full h-9" />
              <Button type="button" variant="link" size="sm" style={{ color: "var(--error-text)" }}
                onClick={() => { setAudioUrl(""); setDuration(0); }}>
                {t("Remove — record again")}
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm font-medium text-(--text)">{t("Step 1 — Record your message")}</p>
              <VoiceRecorder
                onUploaded={(url, sec) => { setAudioUrl(url); setDuration(sec); setError(""); }}
                disabled={submitting}
              />
            </div>
          )}

          <Field label={t("Add a note")} hint={t("(optional — type in Hindi or English)")}>
            <Textarea value={text} onChange={e => setText(e.target.value)} rows={3}
              placeholder={t("जो बात आप बताना चाहते हैं वो यहाँ लिखें… / Write what you want us to know…")} />
          </Field>

          <Button type="submit" size="lg" full loading={submitting} disabled={!audioUrl} leftIcon={<Send size={16} aria-hidden />}>
            {submitting ? t("Sending…") : t("Send to Janman Team")}
          </Button>
        </form>
      </Card>

      <Section
        title={t("Your sent messages")}
        badge={!loadingHistory && history.length > 0 ? <Badge>{history.length}</Badge> : undefined}>
        {loadingHistory ? (
          <Card padding="none" className="divide-y divide-(--border)">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="px-5 py-4"><SkeletonRow trailing={false} /></div>
            ))}
          </Card>
        ) : history.length === 0 ? (
          <EmptyState
            icon={<Mic size={20} />}
            title={t("No messages sent yet.")}
            description={t("Your recordings and the team's replies will appear here.")}
          />
        ) : (
          <ul className="space-y-3">
            {history.map(m => (
              <li key={m._id}>
                <Card className="space-y-3">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <p className="text-xs text-(--muted) tabular-nums">
                      {new Date(m.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                      {m.durationSec ? ` · ${fmt(m.durationSec)}` : ""}
                    </p>
                    <Badge tone={toneFor("speakToUs", m.status)}>{t(STATUS_LABEL[m.status] ?? STATUS_LABEL.new)}</Badge>
                  </div>
                  <audio controls src={m.audioUrl} className="w-full h-9" />
                  {m.message && (
                    <p className="text-sm text-(--text) px-3 py-2 rounded-[var(--radius-control)] bg-(--bg)">{m.message}</p>
                  )}
                  {m.responseNote && <Alert tone="info" title={t("Team note:")}>{m.responseNote}</Alert>}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
