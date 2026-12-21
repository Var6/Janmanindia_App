"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FilePlus2, Paperclip } from "lucide-react";
import Field, { Input, Textarea, Select } from "@/components/ui/Field";
import Button from "@/components/ui/Button";
import Alert from "@/components/ui/Alert";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import VoiceRecorder from "@/components/shared/VoiceRecorder";
import { CASE_TYPES, lookupCaseType } from "@/lib/case-types";
import { CASE_ISSUES, JANMAN_DISTRICTS } from "@/lib/case-issues";
import { useT } from "@/components/i18n/LanguageProvider";

type Me = {
  _id: string;
  name: string;
  phone?: string;
  role: string;
};

type CommunityMember = {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
};

/** Filing scope: am I the victim, or am I filing for someone else? */
type FilingFor = "self" | "existing" | "new";

export default function FileCasePage() {
  const t = useT();
  const router = useRouter();

  const [me, setMe] = useState<Me | null>(null);

  /* Filing scope */
  const [filingFor, setFilingFor]   = useState<FilingFor>("self");
  /* Existing-member picker */
  const [memberQuery, setMemberQuery]     = useState("");
  const [memberResults, setMemberResults] = useState<CommunityMember[]>([]);
  const [memberSearching, setMemberSearching] = useState(false);
  const [pickedMember, setPickedMember]   = useState<CommunityMember | null>(null);
  /* New-member stub */
  const [newMember, setNewMember] = useState({
    name: "",
    phone: "",
    email: "",
    district: "",
    village: "",
  });

  /* Filer fields (auto-filled from session) */
  const [filerName, setFilerName]   = useState("");
  const [filerPhone, setFilerPhone] = useState("");
  const [relationship, setRelationship] = useState(""); // "self" / "father" / "advocate" / etc.

  /* Victim fields */
  const [victimName, setVictimName]       = useState("");
  const [victimAddress, setVictimAddress] = useState("");
  const [victimContact, setVictimContact] = useState("");

  /* Point of contact (mandatory) — who the team should call about the matter */
  const [pocName, setPocName]       = useState("");
  const [pocPhone, setPocPhone]     = useState("");
  const [pocAddress, setPocAddress] = useState("");

  /* Case basics */
  const [caseTitle, setCaseTitle] = useState("");
  const [caseType, setCaseType]   = useState("");
  const [district, setDistrict]   = useState("");

  /* Issues multi-select */
  const [issues, setIssues] = useState<string[]>([]);
  const [otherIssue, setOtherIssue] = useState("");

  /* Relevant documents */
  const [docs, setDocs] = useState<string[]>([]);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  /* Incident facts */
  const [facts, setFacts]                       = useState("");
  const [incidentDateTime, setIncidentDateTime] = useState("");
  const [placeOfOccurrence, setPlaceOfOccurrence] = useState("");
  const [policeStation, setPoliceStation]       = useState("");
  const [firNumber, setFirNumber]               = useState("");
  const [accusedNames, setAccusedNames]         = useState("");
  const [accusedCount, setAccusedCount]         = useState<string>("");

  /* Voice + state */
  const [voiceUrl, setVoiceUrl]           = useState<string | null>(null);
  const [voiceDuration, setVoiceDuration] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");
  const [success, setSuccess] = useState(false);

  /* Pull session user so filer fields are pre-filled and the relationship
     defaults to "self" when the community filer is also the victim. */
  useEffect(() => {
    fetch("/api/users/me")
      .then(r => r.json())
      .then((d: { user?: Me }) => {
        if (d.user) {
          setMe(d.user);
          setFilerName(d.user.name);
          setFilerPhone(d.user.phone ?? "");
          // Default the point of contact to the filer — they can change it.
          setPocName(prev => prev || d.user!.name);
          setPocPhone(prev => prev || (d.user!.phone ?? ""));
          if (d.user.role === "community") {
            setRelationship("self");
            setVictimName(d.user.name);
          }
        }
      })
      .catch(() => {});
  }, []);

  /* Reset victim/filer scoping when the radio changes so stale picks don't
     leak into the next submission. Done in the change handler (not an effect)
     so the resets happen once, on the user's action. */
  function changeFilingFor(next: FilingFor) {
    setFilingFor(next);
    setMemberResults([]);
    if (next === "self") {
      setRelationship("self");
      setVictimName(me?.name ?? "");
      setVictimAddress("");
      setPickedMember(null);
      setMemberQuery("");
    } else {
      // Filer is filing on behalf of someone else — clear "self" defaults so
      // they have to enter the victim's actual name/address.
      setRelationship((r) => (r === "self" ? "" : r));
      setVictimName("");
    }
  }

  /* Mirror the picked member into the victim name. The user can still edit it —
     useful when the victim's name on record differs from what the filer wants
     to record (e.g. matronymic vs father's name). */
  function pickMember(u: CommunityMember) {
    setPickedMember(u);
    setMemberQuery("");
    setMemberResults([]);
    setVictimName((prev) => prev || u.name);
  }

  /* Debounced existing-member search. Only enabled when filing for an
     existing member, which keeps the noisy effect off the self/new paths. */
  useEffect(() => {
    if (filingFor !== "existing" || pickedMember || memberQuery.trim().length < 2) return;
    const t = setTimeout(async () => {
      setMemberSearching(true);
      try {
        const res = await fetch(`/api/users/search?q=${encodeURIComponent(memberQuery)}&role=community`);
        const data = await res.json();
        setMemberResults(data.users ?? []);
      } catch {
        setMemberResults([]);
      } finally {
        setMemberSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [memberQuery, filingFor, pickedMember]);

  function toggleIssue(value: string) {
    setIssues(prev => prev.includes(value) ? prev.filter(v => v !== value) : [...prev, value]);
  }

  async function uploadDoc(file: File) {
    setUploadingDoc(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? t("Document upload failed.")); return; }
      setDocs(prev => [...prev, data.url]);
      setError("");
    } finally {
      setUploadingDoc(false);
    }
  }

  /** Resolve the case's `community` ObjectId based on filing scope. May
   *  trigger a stub-user creation for the "new" path. Returns null on error
   *  (with `setError` already populated). */
  async function resolveCommunityId(): Promise<string | null> {
    if (filingFor === "self") return me?._id ?? null;
    if (filingFor === "existing") {
      if (!pickedMember) {
        setError(t("Pick the victim/client you're filing for, or switch to creating a new one."));
        return null;
      }
      return pickedMember._id;
    }
    // "new" → create a stub community account
    if (!newMember.name.trim()) {
      setError(t("Enter the victim's name so we can create their community profile."));
      return null;
    }
    if (!newMember.phone.trim() && !newMember.email.trim()) {
      setError(t("Add a phone number or email for the new victim/client so the social worker can reach them."));
      return null;
    }
    const res = await fetch("/api/community/lite-create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newMember),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? t("Could not create the victim/client profile."));
      return null;
    }
    return data.user._id;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    // Only name, mobile and a point of contact are mandatory — everything else
    // is optional so the form stays quick to file. The server fills in a title
    // and a default workflow path when they aren't provided.
    if (!filerName.trim())  { setError(t("Enter your name.")); return; }
    if (!filerPhone.trim()) { setError(t("Enter your mobile number.")); return; }
    if (!pocName.trim() || !pocPhone.trim()) {
      setError(t("Add a point of contact — name and phone number."));
      return;
    }
    const meta = caseType ? lookupCaseType(caseType) : null;
    if (caseType && !meta) { setError(t("That case type isn't recognised.")); return; }

    setLoading(true);
    try {
      const communityId = await resolveCommunityId();
      if (!communityId) { setLoading(false); return; }

      // "Other" issue free-text is folded into the facts (issues is a
      // controlled vocabulary).
      const factsCombined = [facts.trim(), otherIssue.trim() ? `Other: ${otherIssue.trim()}` : ""]
        .filter(Boolean).join("\n");

      const enquiry = {
        filerName: filerName.trim() || undefined,
        filerPhone: filerPhone.trim() || undefined,
        relationshipWithVictim: relationship.trim() || undefined,
        victimName: victimName.trim() || undefined,
        victimAddress: victimAddress.trim() || undefined,
        victimContact: victimContact.trim() || undefined,
        issues,
        accusedNames: accusedNames.trim() || undefined,
        accusedCount: accusedCount.trim() ? Number(accusedCount) : undefined,
        factsOfTheCase: factsCombined || undefined,
        firNumber: firNumber.trim() || undefined,
        policeStation: policeStation.trim() || undefined,
        placeOfOccurrence: placeOfOccurrence.trim() || undefined,
        incidentDateTime: incidentDateTime || undefined,
      };

      const body = {
        ...(caseTitle.trim() ? { caseTitle: caseTitle.trim() } : {}),
        ...(caseType ? { caseType } : {}),
        ...(meta ? { path: meta.path } : {}),
        communityId,
        district: district || undefined,
        enquiry,
        pointOfContact: { name: pocName.trim(), phone: pocPhone.trim(), address: pocAddress.trim() || undefined },
        ...(docs.length ? { attachments: docs.map((url) => ({ url, label: "Relevant document" })) } : {}),
        ...(voiceUrl ? { voiceAttachment: { url: voiceUrl, durationSec: voiceDuration } } : {}),
      };

      const res = await fetch("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? t("Failed to file case. Please try again."));
        return;
      }

      setSuccess(true);
      setTimeout(() => router.push("/community/case-tracker"), 1500);
    } catch {
      setError(t("Network error. Please check your connection."));
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div className="max-w-2xl mx-auto">
        <Card padding="lg" className="text-center" style={{ borderColor: "color-mix(in srgb, var(--success) 35%, transparent)" }}>
          <span className="mx-auto mb-3 w-14 h-14 rounded-full flex items-center justify-center" style={{ background: "var(--success-bg)", color: "var(--success-text)" }}>
            <CheckCircle2 size={28} aria-hidden />
          </span>
          <p className="font-semibold text-lg" style={{ color: "var(--success-text)" }}>{t("Case enquiry submitted!")}</p>
          <p className="text-sm text-(--muted) mt-1">
            {t("A social worker will review and reach out within 48 hours. Redirecting to your case tracker…")}
          </p>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <PageHeader
        icon={<FilePlus2 size={24} />}
        eyebrow={t("Case Enquiry")}
        title={t("File a New Case Enquiry")}
        subtitle={t("Capture the facts so a social worker can review and assign a lawyer within 48 hours. You can file for yourself or on behalf of someone else.")}
      />

      <form onSubmit={handleSubmit} className="bg-(--surface) rounded-[var(--radius-card)] border border-(--border) p-5 sm:p-6 space-y-6">
        {error && <Alert tone="error">{error}</Alert>}

        {/* ─── Filing scope ───────────────────────────────────────────── */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-(--muted)">{t("Who is this enquiry for?")}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {([
              { v: "self",     label: t("Myself"),                   hint: t("I am the victim") },
              { v: "existing", label: t("Existing victim/client"), hint: t("Someone already on Janman") },
              { v: "new",      label: t("New victim/client"),      hint: t("Create their profile too") },
            ] as { v: FilingFor; label: string; hint: string }[]).map(opt => (
              <label key={opt.v}
                className="flex items-start gap-2.5 cursor-pointer rounded-xl border px-3 py-2.5 transition-colors"
                style={{ borderColor: filingFor === opt.v ? "var(--accent)" : "var(--border)", background: "var(--bg)" }}>
                <input type="radio" name="filingFor" checked={filingFor === opt.v}
                  onChange={() => changeFilingFor(opt.v)} className="mt-0.5 accent-(--accent) cursor-pointer" />
                <span>
                  <p className="text-sm font-medium text-(--text)">{opt.label}</p>
                  <p className="text-[12px] text-(--muted) mt-0.5">{opt.hint}</p>
                </span>
              </label>
            ))}
          </div>

          {filingFor === "existing" && (
            <div>
              {pickedMember ? (
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border"
                  style={{ background: "var(--bg)", borderColor: "var(--accent)" }}>
                  <div>
                    <p className="text-sm font-medium text-(--text)">{pickedMember.name}</p>
                    <p className="text-xs text-(--muted)">{pickedMember.email}{pickedMember.phone ? ` · ${pickedMember.phone}` : ""}</p>
                  </div>
                  <Button type="button" variant="link" size="sm" onClick={() => { setPickedMember(null); setMemberQuery(""); setMemberResults([]); }}>
                    {t("Change")}
                  </Button>
                </div>
              ) : (
                <div className="relative">
                  <Input value={memberQuery}
                    onChange={(e) => { const v = e.target.value; setMemberQuery(v); if (v.trim().length < 2) setMemberResults([]); }}
                    placeholder={t("Search by name or email…")} />
                  {memberSearching && (
                    <p className="text-[12px] text-(--muted) mt-1">{t("Searching…")}</p>
                  )}
                  {memberResults.length > 0 && (
                    <div className="absolute z-10 mt-1 w-full rounded-xl border shadow-lg overflow-hidden"
                      style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                      {memberResults.map((u) => (
                        <button key={u._id} type="button"
                          onClick={() => pickMember(u)}
                          className="w-full text-left px-4 py-3 text-sm hover:bg-(--bg-secondary)"
                          style={{ borderBottom: "1px solid var(--border)" }}>
                          <p className="font-medium text-(--text)">{u.name}</p>
                          <p className="text-xs text-(--muted)">{u.email}{u.phone ? ` · ${u.phone}` : ""}</p>
                        </button>
                      ))}
                    </div>
                  )}
                  {memberQuery.length >= 2 && !memberSearching && memberResults.length === 0 && (
                    <p className="text-[12px] text-(--muted) mt-1">
                      {t("No member matches")} &ldquo;{memberQuery}&rdquo;. {t('Switch to "New victim/client" to create their profile.')}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {filingFor === "new" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border p-3"
              style={{ background: "var(--bg)", borderColor: "var(--border)" }}>
              <Field label={t("Their name")} required>
                <Input value={newMember.name} onChange={(e) => setNewMember(s => ({ ...s, name: e.target.value }))}
                  placeholder="Priya Sharma" />
              </Field>
              <Field label={t("Phone")}>
                <Input value={newMember.phone} onChange={(e) => setNewMember(s => ({ ...s, phone: e.target.value }))}
                  placeholder="+91 98765 43210" inputMode="tel" />
              </Field>
              <Field label={t("Email (optional)")}>
                <Input value={newMember.email} onChange={(e) => setNewMember(s => ({ ...s, email: e.target.value }))}
                  placeholder="priya@example.com" type="email" />
              </Field>
              <Field label={t("District")}>
                <Select value={newMember.district} onChange={(e) => setNewMember(s => ({ ...s, district: e.target.value }))}>
                  <option value="">{t("Select…")}</option>
                  {JANMAN_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
                </Select>
              </Field>
              <Field label={t("Village / Area")}>
                <Input value={newMember.village} onChange={(e) => setNewMember(s => ({ ...s, village: e.target.value }))}
                  placeholder="Khajanchi Hat" />
              </Field>
              <p className="text-[12px] text-(--muted) sm:col-span-2 -mt-1">
                {t("We'll create a basic community profile for them. They can claim the account later by registering with the same email/phone.")}
              </p>
            </div>
          )}
        </section>

        {/* ─── Filer / victim ─────────────────────────────────────────── */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-(--muted)">{t("Filer & victim")}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("Your name (filer)")} required>
              <Input value={filerName} onChange={(e) => setFilerName(e.target.value)} required placeholder={t("Your name")} />
            </Field>
            <Field label={t("Your mobile")} required>
              <Input value={filerPhone} onChange={(e) => setFilerPhone(e.target.value)} required placeholder="+91 98765 43210" inputMode="tel" />
            </Field>
            <Field label={t("Relationship with victim")}
              hint={t("self · father · sister · neighbour · advocate · paralegal volunteer")}>
              <Input value={relationship} onChange={(e) => setRelationship(e.target.value)} placeholder={t("self / father / advocate")} />
            </Field>
            <Field label={t("Victim's name")}>
              <Input value={victimName} onChange={(e) => setVictimName(e.target.value)} placeholder={t("Victim's full name")} />
            </Field>
            <Field label={t("Victim / relative contact")}
              hint={t("Phone or email the lawyer can reach the victim or their family on (if different from your phone above)")}>
              <Input value={victimContact} onChange={(e) => setVictimContact(e.target.value)}
                placeholder="+91 98765 43210 or relative@example.com" />
            </Field>
            <div className="sm:col-span-2">
              <Field label={t("Victim's address")}>
                <Textarea value={victimAddress} onChange={(e) => setVictimAddress(e.target.value)} rows={2}
                  placeholder={t("House / lane, village, block, district, PIN")} />
              </Field>
            </div>
          </div>
        </section>

        {/* ─── Point of contact (mandatory) ───────────────────────────── */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-(--muted)">{t("Point of contact")}</h2>
          <p className="text-xs text-(--muted)">{t("Who should the team call about this matter? Defaults to you — change it if someone else should be contacted.")}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("Contact name")} required>
              <Input value={pocName} onChange={(e) => setPocName(e.target.value)} required placeholder={t("Who should we call?")} />
            </Field>
            <Field label={t("Contact mobile")} required>
              <Input value={pocPhone} onChange={(e) => setPocPhone(e.target.value)} required placeholder="+91 98765 43210" inputMode="tel" />
            </Field>
            <div className="sm:col-span-2">
              <Field label={t("Contact address")}>
                <Input value={pocAddress} onChange={(e) => setPocAddress(e.target.value)} placeholder={t("optional")} />
              </Field>
            </div>
          </div>
        </section>

        {/* ─── Issues multi-select ────────────────────────────────────── */}
        <section className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-(--muted)">{t("Issues / what happened")}</h2>
          <p className="text-xs text-(--muted)">{t("Pick all that apply — these describe what the victim feels happened (separate from legal procedure).")}</p>
          <div className="flex flex-wrap gap-2">
            {CASE_ISSUES.map(issue => {
              const on = issues.includes(issue.value);
              return (
                <button key={issue.value} type="button" onClick={() => toggleIssue(issue.value)}
                  className="text-xs px-3 py-1.5 rounded-full border transition-colors"
                  style={{
                    background: on ? "var(--accent)" : "var(--bg)",
                    color: on ? "var(--accent-contrast)" : "var(--text)",
                    borderColor: on ? "var(--accent)" : "var(--border)",
                  }}>
                  {issue.value}{issue.hi ? ` · ${issue.hi}` : ""}
                </button>
              );
            })}
          </div>
          <Input value={otherIssue} onChange={(e) => setOtherIssue(e.target.value)}
            placeholder={t("Other (describe)…")} />
        </section>

        {/* ─── Case basics ────────────────────────────────────────────── */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-(--muted)">{t("Case basics")}</h2>
          <Field label={t("One-line case title")} example={t("Police refused to file FIR for theft on April 18")}>
            <Input value={caseTitle} onChange={(e) => setCaseTitle(e.target.value)} maxLength={200}
              placeholder={t("Optional — we'll generate one from the facts if left blank")} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("Type of case (legal procedure)")}
              hint={t("Optional — pick the closest match; your social worker will reclassify if needed.")}>
              <Select value={caseType} onChange={(e) => setCaseType(e.target.value)}>
                <option value="">{t("Choose a case type…")}</option>
                {CASE_TYPES.map((g) => (
                  <optgroup key={g.group} label={g.group}>
                    {g.types.map((t) => (
                      <option key={t.code + g.group} value={t.code}>
                        {t.code} — {t.name}{t.hi ? ` · ${t.hi}` : ""}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </Select>
            </Field>
            <Field label={t("District")}>
              <Select value={district} onChange={(e) => setDistrict(e.target.value)}>
                <option value="">{t("Select…")}</option>
                {JANMAN_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
              </Select>
            </Field>
          </div>
        </section>

        {/* ─── Incident facts ─────────────────────────────────────────── */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-(--muted)">{t("Incident facts")}</h2>
          <Field label={t("Facts of the case")}
            hint={t("What we know from first interactive enquiry — who, when, where, what, how.")}>
            <Textarea value={facts} onChange={(e) => setFacts(e.target.value)} rows={6}
              placeholder={t("On 18 April around 7pm, two men forced their way into our shop in Purnia and demanded money…")} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("Date and time of incident")}>
              <Input type="datetime-local" value={incidentDateTime}
                onChange={(e) => setIncidentDateTime(e.target.value)} />
            </Field>
            <Field label={t("Place of occurrence")}>
              <Input value={placeOfOccurrence} onChange={(e) => setPlaceOfOccurrence(e.target.value)}
                placeholder="Khajanchi Hat market, Purnia" />
            </Field>
            <Field label={t("Police station")}>
              <Input value={policeStation} onChange={(e) => setPoliceStation(e.target.value)}
                placeholder="Khajanchi Hat PS" />
            </Field>
            <Field label={t("FIR number (if filed)")}>
              <Input value={firNumber} onChange={(e) => setFirNumber(e.target.value)} placeholder="123/2026" />
            </Field>
            <div className="sm:col-span-2">
              <Field label={t("Name(s) of accused")}>
                <Textarea value={accusedNames} onChange={(e) => setAccusedNames(e.target.value)} rows={2}
                  placeholder="Ramesh Kumar, Suresh Kumar (brothers, residents of Khajanchi Hat)…" />
              </Field>
            </div>
            <Field label={t("Total number of accused")}>
              <Input type="number" min={0} value={accusedCount}
                onChange={(e) => setAccusedCount(e.target.value)} placeholder="2" />
            </Field>
          </div>
        </section>

        {/* ─── Relevant documents ─────────────────────────────────────── */}
        <section className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-(--muted)">{t("Relevant documents, if available")}</h2>
          <input ref={docInputRef} type="file" accept="image/*,application/pdf" className="hidden" disabled={uploadingDoc}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadDoc(f); e.target.value = ""; }} />
          <Button type="button" variant="outline" size="sm" loading={uploadingDoc} leftIcon={<Paperclip size={14} aria-hidden />}
            onClick={() => docInputRef.current?.click()}>
            {uploadingDoc ? t("Uploading…") : t("Attach a document (PDF / image)")}
          </Button>
          {docs.length > 0 && (
            <ul className="space-y-1">
              {docs.map((u, i) => (
                <li key={u} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs"
                  style={{ background: "var(--success-bg)", color: "var(--success-text)" }}>
                  <span>✓ {t("Document")} {i + 1}</span>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setDocs(prev => prev.filter(x => x !== u))}>
                    {t("Remove")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ─── Voice ──────────────────────────────────────────────────── */}
        <section className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-(--muted)">{t("Voice description (optional)")}</h2>
          <p className="text-xs text-(--muted)">
            {t("Tap the mic to record. Useful when typing the full story is hard.")} <span className="font-normal">हिंदी या आपकी भाषा में</span>
          </p>
          {voiceUrl ? (
            <div className="rounded-xl border p-3 flex items-center gap-3"
              style={{ background: "var(--success-bg)", borderColor: "color-mix(in srgb, var(--success) 30%, transparent)" }}>
              <span className="text-xl">🎤</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold" style={{ color: "var(--success-text)" }}>{t("Voice recorded")} ({voiceDuration}s)</p>
                <audio controls preload="metadata" src={voiceUrl} className="block w-full mt-1" />
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={() => { setVoiceUrl(null); setVoiceDuration(0); }}>
                {t("Re-record")}
              </Button>
            </div>
          ) : (
            <VoiceRecorder onUploaded={(url, dur) => { setVoiceUrl(url); setVoiceDuration(dur); }} />
          )}
        </section>

        <Alert tone="warning" title={t("About supporting documents")}>
          {t("You don't need to upload anything now. After review, your social worker will tell you exactly which documents to send (FIR copy, photos, ID proof, etc.).")}
        </Alert>

        <Button type="submit" size="lg" full loading={loading}>
          {loading ? t("Filing your enquiry…") : t("Submit Enquiry")}
        </Button>

        <p className="text-[12px] text-center text-(--muted)">
          {t("Your enquiry is private. Only your assigned social worker and lawyer can see it.")}
        </p>
      </form>
    </div>
  );
}
