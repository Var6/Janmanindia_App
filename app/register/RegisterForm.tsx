"use client";

import { FormEvent, ReactNode, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, EyeOff, FileText, Mic, Paperclip, UserPlus, X } from "lucide-react";
import Field, { Input, Select, Textarea } from "@/components/ui/Field";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Alert from "@/components/ui/Alert";
import IconButton from "@/components/ui/IconButton";
import VoiceRecorder from "@/components/shared/VoiceRecorder";
import AuthShell from "@/components/public/AuthShell";
import { useT } from "@/components/i18n/LanguageProvider";
import { CASE_ISSUES, JANMAN_DISTRICTS } from "@/lib/case-issues";
import { cn } from "@/lib/cn";

type Mode = "enquiry" | "account";

interface Props {
  /** Set when a valid session cookie is already present. */
  signedIn?: { name: string; dashboardHref: string } | null;
}

/**
 * Public create-account screen. Two ways in, one API:
 *  - "I need legal help": the Case Enquiry form (name + mobile mandatory,
 *    everything else optional, voice and documents welcome). A login is
 *    optional — tick the box to add a password.
 *  - "Just create an account": name, mobile, password (email optional). The
 *    member lands in /community and can file an enquiry from there.
 * Both POST to /api/auth/register, which already handles the two shapes.
 */
export default function RegisterForm({ signedIn = null }: Props) {
  const t = useT();
  const [mode, setMode] = useState<Mode>("enquiry");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  // ── Mandatory ────────────────────────────────────────────────────────────
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("");

  // ── Enquiry facts (all optional) ─────────────────────────────────────────
  const [relationship, setRelationship] = useState("");
  const [victimName, setVictimName] = useState("");
  const [victimAddress, setVictimAddress] = useState("");
  const [issues, setIssues] = useState<string[]>([]);
  const [otherIssue, setOtherIssue] = useState("");
  const [facts, setFacts] = useState("");
  const [incidentDateTime, setIncidentDateTime] = useState("");
  const [placeOfOccurrence, setPlaceOfOccurrence] = useState("");
  const [firNumber, setFirNumber] = useState("");
  const [policeStation, setPoliceStation] = useState("");
  const [accusedNames, setAccusedNames] = useState("");
  const [accusedCount, setAccusedCount] = useState("");

  const [docs, setDocs] = useState<string[]>([]);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const docFileRef = useRef<HTMLInputElement>(null);
  const [voiceUrl, setVoiceUrl] = useState("");
  const [voiceDur, setVoiceDur] = useState(0);

  // ── Point of contact (optional) ──────────────────────────────────────────
  const [showPoc, setShowPoc] = useState(false);
  const [pocName, setPocName] = useState("");
  const [pocPhone, setPocPhone] = useState("");
  const [pocAddress, setPocAddress] = useState("");

  // ── Login ────────────────────────────────────────────────────────────────
  const [wantLogin, setWantLogin] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const loginRequested = mode === "account" || wantLogin;

  function toggleIssue(value: string) {
    setIssues((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
  }

  async function uploadDoc(file: File) {
    setUploadingDoc(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? t("Document upload failed.")); return; }
      setDocs((prev) => [...prev, data.url]);
      setError(null);
    } catch {
      setError(t("Document upload failed."));
    } finally {
      setUploadingDoc(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!name.trim())  { setError(t("Name is required.")); return; }
    if (!phone.trim()) { setError(t("Mobile number is required.")); return; }
    if (loginRequested && password.length < 8) { setError(t("Password must be at least 8 characters.")); return; }

    setLoading(true);

    // "Other" issue free-text is folded into the facts since the issue list is
    // a controlled vocabulary on the case enquiry.
    const factsCombined = [facts.trim(), otherIssue.trim() ? `Other: ${otherIssue.trim()}` : ""]
      .filter(Boolean).join("\n");

    const payload: Record<string, unknown> = {
      name: name.trim(),
      phone: phone.trim(),
      district: district || undefined,
      ...(loginRequested ? { email: email.trim() || undefined, password } : {}),
    };

    if (mode === "enquiry") {
      if (pocName.trim() || pocPhone.trim()) {
        payload.pointOfContact = { name: pocName.trim() || undefined, phone: pocPhone.trim() || undefined, address: pocAddress.trim() || undefined };
      }
      if (voiceUrl) { payload.voiceIntroUrl = voiceUrl; payload.voiceIntroDurationSec = voiceDur; }
      if (docs.length) payload.intakeDocs = docs;
      payload.enquiry = {
        relationshipWithVictim: relationship.trim() || undefined,
        victimName: victimName.trim() || undefined,
        victimAddress: victimAddress.trim() || undefined,
        issues,
        accusedNames: accusedNames.trim() || undefined,
        accusedCount: accusedCount.trim() ? Number(accusedCount) : undefined,
        factsOfTheCase: factsCombined || undefined,
        firNumber: firNumber.trim() || undefined,
        policeStation: policeStation.trim() || undefined,
        placeOfOccurrence: placeOfOccurrence.trim() || undefined,
        incidentDateTime: incidentDateTime || undefined,
      };
    }

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json() as { error?: string; message?: string; redirectTo?: string; account?: string };
      if (!res.ok) {
        setError(data.error ?? t("Submission failed."));
        setLoading(false);
        return;
      }
      // Login account → land them inside /community. Passwordless enquiry →
      // show a confirmation since there's nothing to log into.
      if (data.account === "login" && data.redirectTo) {
        window.location.href = data.redirectTo;
        return;
      }
      setDone(data.message ?? t("Enquiry received. A social worker will reach out within 48 hours."));
      setLoading(false);
    } catch {
      setError(t("Network error — please try again."));
      setLoading(false);
    }
  }

  const isEnquiry = mode === "enquiry";

  return (
    <AuthShell
      width="lg"
      eyebrow={t("Free legal aid · Bihar")}
      title={t("Tell us what happened. We'll take it from there.")}
      subtitle={t("A trained social worker in your district reviews every enquiry and calls you back — usually within 48 hours. Free of cost, fully confidential.")}
      itemsAs="steps"
      items={[
        { icon: null, title: t("We receive your enquiry"),           body: t("A social worker in your district reviews your details — usually within 48 hours.") },
        { icon: null, title: t("A social worker calls you"),         body: t("They listen to your story (in your language), and confirm what kind of help you need.") },
        { icon: null, title: t("A lawyer is assigned to your case"), body: t("If your case needs court action, our District Legal Fellow takes it up — free of cost.") },
        { icon: null, title: t("You're never alone in the process"), body: t("Your social worker stays in touch — through the case, schemes, counselling, and follow-up.") },
      ]}
      panelFooter={
        <div className="rounded-[var(--radius-card)] border p-4 text-sm leading-relaxed"
          style={{ borderColor: "color-mix(in srgb, var(--accent) 25%, transparent)", background: "color-mix(in srgb, var(--accent) 7%, transparent)" }}>
          <p className="font-semibold text-(--text) flex items-center gap-2"><Mic size={14} aria-hidden /> {t("Can't read or write?")}</p>
          <p className="mt-1 text-(--muted)">{t("Tap “Record voice description” on the form and speak in Hindi, Maithili, Bhojpuri, Urdu or any language. A social worker will listen and call you back.")}</p>
          <p className="mt-1.5 lang-hi text-(--muted)">आप पढ़-लिख नहीं सकते? बस माइक का बटन दबाएँ और अपनी बात बोलें। एक सामाजिक कार्यकर्ता आपको वापस फ़ोन करेगा।</p>
        </div>
      }
      topLink={{ prompt: t("Already have an account?"), label: t("Sign in"), href: "/login" }}
    >
      {done ? (
        <Card padding="lg" className="text-center">
          <span className="mx-auto w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "var(--success-bg)", color: "var(--success)" }}>
            <CheckCircle2 size={24} aria-hidden />
          </span>
          <h2 className="font-display mt-4 text-2xl font-bold leading-tight">{t("Enquiry received")}</h2>
          <p className="mt-2 text-sm text-(--muted) leading-relaxed">{done}</p>
          <div className="mt-6 flex flex-col sm:flex-row gap-2 justify-center">
            <Button href="/" variant="outline">{t("Back to home")}</Button>
            <Button href="/jan-sahayak">{t("Know your rights")}</Button>
          </div>
        </Card>
      ) : (
        <div>
          {signedIn && (
            <Alert tone="info" className="mb-5"
              action={<Button size="sm" variant="outline" href={signedIn.dashboardHref}>{t("Open your dashboard")}</Button>}>
              {t("You're already signed in as")} <span className="font-semibold">{signedIn.name}</span>. {t("Continue only if you're filing for someone else.")}
            </Alert>
          )}

          <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: "var(--accent)" }}>{t("Get started")}</p>
          <h2 className="font-display mt-1.5 text-3xl sm:text-[2.125rem] font-bold leading-tight">
            {isEnquiry ? t("Tell us what happened") : t("Create your account")}
          </h2>
          <p className="mt-2 text-sm text-(--muted)">
            {isEnquiry
              ? t("Fields marked * are required. Everything else is optional — share what you can.")
              : t("Track your case, book appointments and reach your social worker from one place.")}
          </p>

          {/* Mode switch — same API, two shapes. */}
          <div role="group" aria-label={t("What would you like to do?")}
            className="mt-6 grid grid-cols-2 p-1 rounded-[var(--radius-card)] border border-(--border) bg-(--bg-secondary)">
            {([
              { id: "enquiry" as Mode, Icon: FileText, label: t("I need legal help"),       sub: t("File a case enquiry") },
              { id: "account" as Mode, Icon: UserPlus, label: t("Just create an account"),  sub: t("Enquire later from your dashboard") },
            ]).map(({ id, Icon, label, sub }) => {
              const active = mode === id;
              return (
                <button key={id} type="button" onClick={() => setMode(id)} aria-pressed={active}
                  className={cn("flex items-center gap-3 rounded-[calc(var(--radius-card)-4px)] px-3.5 py-3 text-left transition-colors",
                    active ? "bg-(--surface) shadow-[var(--shadow-sm)]" : "hover:bg-(--surface)/60")}>
                  <span className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={active ? { background: "var(--accent)", color: "var(--accent-contrast)" } : { background: "var(--surface)", color: "var(--muted)" }}>
                    <Icon size={18} aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className={cn("block text-sm font-semibold leading-tight", active ? "text-(--text)" : "text-(--muted)")}>{label}</span>
                    <span className="hidden sm:block text-xs text-(--muted) mt-0.5">{sub}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-8" noValidate>
            {/* ── 1. About you ─────────────────────────────────────────── */}
            <Section n={1} title={t("About you")}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("Full name")} required htmlFor="name" example="Priya Devi">
                  <Input id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder={t("Your full name")} />
                </Field>
                <Field label={t("Mobile number")} required htmlFor="phone" example="98765 43210"
                  hint={loginRequested ? t("You'll sign in with this number.") : t("We'll call this number.")}>
                  <Input id="phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
                </Field>
                <Field label={t("District")} htmlFor="district">
                  <Select id="district" value={district} onChange={(e) => setDistrict(e.target.value)}>
                    <option value="">{t("Choose…")}</option>
                    {JANMAN_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </Select>
                </Field>
                {isEnquiry && (
                  <Field label={t("Your relationship with the victim")} htmlFor="relationship" example={t("self · mother · brother · neighbour")}>
                    <Input id="relationship" value={relationship} onChange={(e) => setRelationship(e.target.value)} placeholder={t("optional")} />
                  </Field>
                )}
              </div>

              {!isEnquiry && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t("Email")} htmlFor="email" hint={t("Optional — lets you sign in with email too.")}>
                    <Input id="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none"
                      value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
                  </Field>
                  <PasswordField value={password} onChange={setPassword} show={showPw} onToggle={() => setShowPw((v) => !v)} t={t} />
                </div>
              )}
            </Section>

            {isEnquiry && (
              <>
                {/* ── 2. What happened ─────────────────────────────────── */}
                <Section n={2} title={t("What happened")} hint={t("Share what you can. A social worker will fill in the rest with you on the phone.")}>
                  <div>
                    <span className="block text-sm font-semibold text-(--text) mb-2">{t("Issues")}</span>
                    <div className="flex flex-wrap gap-2">
                      {CASE_ISSUES.map((iss) => {
                        const on = issues.includes(iss.value);
                        return (
                          <button key={iss.value} type="button" onClick={() => toggleIssue(iss.value)} aria-pressed={on}
                            className={cn("px-3 py-1.5 rounded-full border text-xs font-medium transition-colors",
                              on ? "border-(--accent) bg-(--accent-subtle) text-(--accent)" : "border-(--border) bg-(--surface) text-(--text) hover:border-(--muted-2)")}>
                            {iss.value}{iss.hi ? <span className="lang-hi text-(--muted)"> · {iss.hi}</span> : null}
                          </button>
                        );
                      })}
                    </div>
                    <Input className="mt-3" value={otherIssue} onChange={(e) => setOtherIssue(e.target.value)} placeholder={t("Other (describe)…")} aria-label={t("Other issue")} />
                  </div>

                  <Field label={t("Facts of the case")} htmlFor="facts" hint={t("What happened, to whom, and when — in your own words.")}>
                    <Textarea id="facts" rows={5} value={facts} onChange={(e) => setFacts(e.target.value)} placeholder={t("What happened? Tell us in your own words.")} />
                  </Field>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={t("Victim's name")} htmlFor="victimName">
                      <Input id="victimName" value={victimName} onChange={(e) => setVictimName(e.target.value)} placeholder={t("optional")} />
                    </Field>
                    <Field label={t("Victim's address")} htmlFor="victimAddress">
                      <Input id="victimAddress" value={victimAddress} onChange={(e) => setVictimAddress(e.target.value)} placeholder={t("Village / town, district")} />
                    </Field>
                    <Field label={t("Date and time of incident")} htmlFor="incidentDateTime">
                      <Input id="incidentDateTime" type="datetime-local" value={incidentDateTime} onChange={(e) => setIncidentDateTime(e.target.value)} />
                    </Field>
                    <Field label={t("Place of occurrence")} htmlFor="place">
                      <Input id="place" value={placeOfOccurrence} onChange={(e) => setPlaceOfOccurrence(e.target.value)} placeholder={t("optional")} />
                    </Field>
                    <Field label={t("FIR number (if filed)")} htmlFor="fir">
                      <Input id="fir" value={firNumber} onChange={(e) => setFirNumber(e.target.value)} placeholder={t("optional")} />
                    </Field>
                    <Field label={t("Police station")} htmlFor="ps">
                      <Input id="ps" value={policeStation} onChange={(e) => setPoliceStation(e.target.value)} placeholder={t("optional")} />
                    </Field>
                    <Field label={t("Names of accused")} htmlFor="accused">
                      <Input id="accused" value={accusedNames} onChange={(e) => setAccusedNames(e.target.value)} placeholder={t("optional")} />
                    </Field>
                    <Field label={t("Number of accused")} htmlFor="accusedCount">
                      <Input id="accusedCount" type="number" min={0} inputMode="numeric" value={accusedCount} onChange={(e) => setAccusedCount(e.target.value)} placeholder="0" />
                    </Field>
                  </div>
                </Section>

                {/* ── 3. Documents and voice ───────────────────────────── */}
                <Section n={3} title={t("Documents and voice")} hint={t("Both optional. A voice note is the easiest way to tell us everything.")}>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-[var(--radius-card)] border border-(--border) bg-(--surface) p-4 space-y-3">
                      <p className="text-sm font-semibold flex items-center gap-2"><Paperclip size={15} aria-hidden /> {t("Relevant documents, if available")}</p>
                      <input ref={docFileRef} type="file" accept="image/*,application/pdf" className="hidden"
                        onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadDoc(f); e.target.value = ""; }} />
                      <Button type="button" variant="outline" size="sm" loading={uploadingDoc} onClick={() => docFileRef.current?.click()}>
                        {uploadingDoc ? t("Uploading…") : t("Attach a document (PDF or image)")}
                      </Button>
                      {docs.length > 0 && (
                        <ul className="space-y-1.5">
                          {docs.map((u, i) => (
                            <li key={u} className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-[var(--radius-control)] text-xs"
                              style={{ background: "var(--success-bg)", color: "var(--success-text)" }}>
                              <span className="flex items-center gap-1.5"><CheckCircle2 size={13} aria-hidden /> {t("Document")} {i + 1}</span>
                              <IconButton size="sm" label={t("Remove")} icon={<X size={14} aria-hidden />}
                                onClick={() => setDocs((prev) => prev.filter((x) => x !== u))} />
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="rounded-[var(--radius-card)] border border-(--border) bg-(--surface) p-4 space-y-3">
                      <p className="text-sm font-semibold flex items-center gap-2"><Mic size={15} aria-hidden /> {t("Voice description")} <span className="lang-hi font-normal text-(--muted)">· आवाज़ में बताएँ</span></p>
                      {voiceUrl ? (
                        <div className="space-y-2">
                          <p className="text-xs font-semibold" style={{ color: "var(--success-text)" }}>{t("Voice recorded")} ({voiceDur}s)</p>
                          <audio controls preload="metadata" src={voiceUrl} className="block w-full" />
                          <Button type="button" variant="ghost" size="sm" onClick={() => { setVoiceUrl(""); setVoiceDur(0); }}>{t("Re-record")}</Button>
                        </div>
                      ) : (
                        <VoiceRecorder onUploaded={(url, dur) => { setVoiceUrl(url); setVoiceDur(dur); }} />
                      )}
                    </div>
                  </div>
                </Section>

                {/* ── 4. Point of contact (optional) ───────────────────── */}
                <Section n={4} title={t("Someone we can contact")} hint={t("Optional — if you'd rather we call a relative, friend or paralegal.")}>
                  {showPoc ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label={t("Contact name")} htmlFor="pocName">
                        <Input id="pocName" value={pocName} onChange={(e) => setPocName(e.target.value)} placeholder={t("Who should we call?")} />
                      </Field>
                      <Field label={t("Contact mobile")} htmlFor="pocPhone">
                        <Input id="pocPhone" type="tel" inputMode="tel" value={pocPhone} onChange={(e) => setPocPhone(e.target.value)} placeholder="+91 98765 43210" />
                      </Field>
                      <div className="sm:col-span-2">
                        <Field label={t("Contact address")} htmlFor="pocAddress">
                          <Input id="pocAddress" value={pocAddress} onChange={(e) => setPocAddress(e.target.value)} placeholder={t("optional")} />
                        </Field>
                      </div>
                    </div>
                  ) : (
                    <Button type="button" variant="outline" size="sm" onClick={() => setShowPoc(true)}>{t("Add a contact person")}</Button>
                  )}
                </Section>

                {/* ── 5. Optional login ────────────────────────────────── */}
                <Section n={5} title={t("Track your case online")} hint={t("Optional — add a password to sign in later with your mobile number.")}>
                  <label className={cn("flex items-start gap-3 cursor-pointer rounded-[var(--radius-card)] border px-4 py-3.5 transition-colors",
                    wantLogin ? "border-(--accent) bg-(--accent-subtle)" : "border-(--border) bg-(--surface)")}>
                    <input type="checkbox" checked={wantLogin} onChange={(e) => setWantLogin(e.target.checked)}
                      className="mt-1 w-4 h-4 accent-(--accent) cursor-pointer" />
                    <span>
                      <span className="block text-sm font-semibold text-(--text)">{t("I want to create a login to track my case")}</span>
                      <span className="block text-xs text-(--muted) mt-0.5">{t("See updates, hearing dates and messages from your social worker.")}</span>
                    </span>
                  </label>
                  {wantLogin && (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label={t("Email")} htmlFor="email" hint={t("Optional — lets you sign in with email too.")}>
                        <Input id="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none"
                          value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
                      </Field>
                      <PasswordField value={password} onChange={setPassword} show={showPw} onToggle={() => setShowPw((v) => !v)} t={t} />
                    </div>
                  )}
                </Section>
              </>
            )}

            {error && <Alert tone="error">{error}</Alert>}

            <div className="space-y-3">
              <Button type="submit" full size="lg" loading={loading} disabled={uploadingDoc}>
                {loading
                  ? (isEnquiry ? t("Submitting…") : t("Creating account…"))
                  : (isEnquiry ? t("Submit enquiry") : t("Create account"))}
              </Button>
              <p className="text-xs text-(--muted) text-center leading-relaxed">
                {t("By continuing you agree that a Janman social worker may contact you. Your information stays private.")}{" "}
                <Link href="/policies" className="underline underline-offset-2 hover:text-(--text)">{t("Read our policies")}</Link>
              </p>
            </div>
          </form>
        </div>
      )}
    </AuthShell>
  );
}

function Section({ n, title, hint, children }: { n: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <div className="flex items-start gap-3">
        <span className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-xs font-bold"
          style={{ background: "var(--accent)", color: "var(--accent-contrast)" }} aria-hidden>{n}</span>
        <div className="min-w-0 pt-0.5">
          <h3 className="text-base font-bold leading-tight">{title}</h3>
          {hint && <p className="mt-0.5 text-xs text-(--muted) leading-relaxed">{hint}</p>}
        </div>
      </div>
      <div className="sm:pl-10 space-y-4">{children}</div>
    </section>
  );
}

function PasswordField({ value, onChange, show, onToggle, t }: {
  value: string; onChange: (v: string) => void; show: boolean; onToggle: () => void; t: (s: string) => string;
}) {
  return (
    <Field label={t("Password")} required htmlFor="password" hint={t("At least 8 characters.")}>
      <div className="relative">
        <Input id="password" type={show ? "text" : "password"} autoComplete="new-password" minLength={8}
          value={value} onChange={(e) => onChange(e.target.value)} placeholder="••••••••" className="pr-12" />
        <span className="absolute right-1.5 top-1/2 -translate-y-1/2">
          <IconButton size="sm" noTip onClick={onToggle} aria-pressed={show}
            label={show ? t("Hide password") : t("Show password")}
            icon={show ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />} />
        </span>
      </div>
    </Field>
  );
}
