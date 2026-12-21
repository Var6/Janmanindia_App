"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import Button from "@/components/ui/Button";
import { useT } from "@/components/i18n/LanguageProvider";

interface Props {
  /** Called once the recording has been uploaded — receives the public URL + duration in seconds. */
  onUploaded: (url: string, durationSec: number) => void;
  /** Optional CSS class to override the trigger button look. */
  className?: string;
  /** Compact mode: only mic icon, no labels. */
  compact?: boolean;
  /** Disable recording (e.g. when the parent is busy). */
  disabled?: boolean;
}

/**
 * Cross-browser voice recorder using MediaRecorder. Records as audio/webm by
 * default (Chrome/Firefox/Edge) or audio/mp4 (Safari), uploads via /api/upload,
 * and hands the URL back to the parent.
 *
 * Designed for community members who cannot read or write — single tap to
 * record, single tap to stop, automatic upload. Both modes (compact in chat,
 * full in forms) share the same recording logic.
 */
export default function VoiceRecorder({ onUploaded, className, compact, disabled }: Props) {
  const t = useT();
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed]     = useState(0);
  const [busy, setBusy]           = useState(false);
  const [error, setError]         = useState("");
  const mediaRef   = useRef<MediaRecorder | null>(null);
  const chunksRef  = useRef<Blob[]>([]);
  const streamRef  = useRef<MediaStream | null>(null);
  const startedAtRef = useRef<number>(0);
  const tickRef    = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    // Cleanup on unmount: stop tracks if still open
    streamRef.current?.getTracks().forEach(t => t.stop());
    if (tickRef.current) clearInterval(tickRef.current);
  }, []);

  function pickMimeType(): string {
    const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/mpeg"];
    for (const c of candidates) {
      if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(c)) return c;
    }
    return "";
  }

  async function start() {
    if (recording || busy) return;
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickMimeType();
      const mr = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = () => upload(mr.mimeType || "audio/webm");
      mr.start();
      mediaRef.current = mr;
      startedAtRef.current = Date.now();
      setElapsed(0);
      setRecording(true);
      tickRef.current = setInterval(() => setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000)), 250);
    } catch (e) {
      setError(e instanceof DOMException && e.name === "NotAllowedError"
        ? t("Microphone access denied. Allow it in your browser to record.")
        : t("Couldn't start recording."));
    }
  }

  function stop() {
    if (!recording) return;
    mediaRef.current?.stop();
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    if (tickRef.current) clearInterval(tickRef.current);
    setRecording(false);
  }

  async function upload(mimeType: string) {
    setBusy(true);
    try {
      const blob = new Blob(chunksRef.current, { type: mimeType });
      const ext = mimeType.includes("mp4") ? "m4a"
                : mimeType.includes("mpeg") ? "mp3"
                : mimeType.includes("wav") ? "wav"
                : "webm";
      const file = new File([blob], `voice-${Date.now()}.${ext}`, { type: mimeType });
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? t("Upload failed.")); return; }
      onUploaded(data.url, elapsed);
    } catch {
      setError(t("Upload failed."));
    } finally {
      setBusy(false);
      setElapsed(0);
    }
  }

  const minutes = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const seconds = String(elapsed % 60).padStart(2, "0");
  const clock = `${minutes}:${seconds}`;

  if (compact) {
    return (
      <div className={`inline-flex items-center gap-1.5 ${className ?? ""}`}>
        {!recording ? (
          <button type="button" onClick={start} disabled={disabled || busy}
            title={t("Record voice message")} aria-label={t("Record voice message")}
            className="w-8 h-8 rounded-full flex items-center justify-center transition-opacity hover:opacity-80 disabled:opacity-50"
            style={{ background: "var(--bg-secondary)", color: "var(--text)" }}>
            <Mic size={16} aria-hidden />
          </button>
        ) : (
          <button type="button" onClick={stop}
            title={t("Stop recording")} aria-label={t("Stop recording")}
            className="px-2.5 h-8 rounded-full flex items-center gap-1.5 text-xs font-bold tabular-nums animate-pulse"
            style={{ background: "var(--error-bg)", color: "var(--error-text)" }}>
            <Square size={10} fill="currentColor" aria-hidden /> {clock}
          </button>
        )}
        {busy && <span className="text-xs text-(--muted)">{t("uploading…")}</span>}
        {error && <span className="text-xs" style={{ color: "var(--error-text)" }}>{error}</span>}
      </div>
    );
  }

  return (
    <div className={`rounded-[var(--radius-control)] border border-(--border) bg-(--bg) p-3 ${className ?? ""}`}>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        {!recording ? (
          <Button type="button" onClick={start} disabled={disabled} loading={busy} leftIcon={<Mic size={16} aria-hidden />} className="shrink-0">
            {busy ? t("Uploading…") : t("Record Voice")}
          </Button>
        ) : (
          <Button type="button" variant="danger" onClick={stop} className="shrink-0 animate-pulse tabular-nums" leftIcon={<Square size={14} fill="currentColor" aria-hidden />}>
            {t("Stop")} · {clock}
          </Button>
        )}
        <p className="text-xs text-(--muted)">
          {t("Tap once to start, again to stop. We'll upload it for you — no need to type.")}
        </p>
      </div>
      {error && <p className="text-xs mt-2" style={{ color: "var(--error-text)" }}>{error}</p>}
    </div>
  );
}
