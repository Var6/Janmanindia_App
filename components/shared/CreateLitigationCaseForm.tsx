"use client";

/**
 * Litigation-side case creation. Court-type-aware (Supreme / High Court /
 * District / Other), captures parties, strategic subject notes, and either
 * a court-assigned case number OR a filing-status fallback for matters
 * still going through registry scrutiny. Also collects additional
 * litigation members so the case can be shared at creation time.
 *
 * Sister of `CreateCaseForm` — that one is used by SW / director and stays
 * intentionally minimal. This is the heavy form for the lawyers. It opens in
 * a right-hand drawer (or inline on /cases/new) with a numbered section
 * stepper that doubles as a jump-nav.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useT } from "@/components/i18n/LanguageProvider";
import { useRouter } from "next/navigation";
import { Lock, Plus, Search } from "lucide-react";
import {
  COURT_TYPES, INDIAN_STATES, HIGH_COURTS, DISTRICT_COURTS,
  CASE_NUMBER_HINTS, FILING_STATUSES, REPORTING_STATUSES, LITIGATION_STATUSES,
  hasDistrictCourtList,
  type CourtType,
} from "@/lib/courts";
import { CASE_TYPES, lookupCaseType } from "@/lib/case-types";
import { caseTypesForCourt, lookupECourtType, type ECourtCaseType } from "@/lib/ecourts-case-types";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Drawer from "@/components/ui/Drawer";
import Alert from "@/components/ui/Alert";
import Stepper from "@/components/ui/Stepper";
import Field, { Input, Select, Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/ToastProvider";
import { Spinner } from "@/components/ui/LoadingState";

/** Friendly group headers for the cascaded case-type dropdown. */
const FLOW_LABELS: Record<ECourtCaseType["flow"], string> = {
  criminal: "Criminal",
  family: "Family Court",
  civil: "Civil / Other",
  writ: "Writ & Appeals",
};

type Community = { _id: string; name: string; email: string; phone?: string };
type Lawyer    = { _id: string; name: string; email: string };

/** Build the human display title from the parties array.
 *
 *   1 vs 1 → "A vs B"
 *   2 vs 1 → "A & B vs C"
 *   3+ vs 1 → "A & 2 others vs C"
 *   N vs M (M>1, M<3) → ... (mirrored)
 *   3+ vs 3+ → "A & 2 others vs X & 2 others"
 */
function buildPartyTitle(petitioners: string[], respondents: string[]): string {
  const fmt = (xs: string[]): string => {
    const cleaned = xs.map(s => s.trim()).filter(Boolean);
    if (cleaned.length === 0) return "";
    if (cleaned.length === 1) return cleaned[0];
    if (cleaned.length === 2) return `${cleaned[0]} & ${cleaned[1]}`;
    return `${cleaned[0]} & ${cleaned.length - 1} others`;
  };
  const left  = fmt(petitioners);
  const right = fmt(respondents);
  if (!left && !right) return "";
  if (!right) return left;
  if (!left)  return `vs ${right}`;
  return `${left} vs ${right}`;
}

const STEPS = [
  { id: "court",    label: "Court" },
  { id: "parties",  label: "Parties" },
  { id: "subject",  label: "Subject" },
  { id: "contacts", label: "Contacts" },
  { id: "type",     label: "Type & number" },
  { id: "status",   label: "Status" },
  { id: "people",   label: "Client & team" },
];

export default function CreateLitigationCaseForm({ defaultOpen = false }: { defaultOpen?: boolean } = {}) {
  const router = useRouter();
  const t = useT();
  const { toast } = useToast();

  const [open, setOpen] = useState(defaultOpen);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState("court");
  const formRef = useRef<HTMLFormElement>(null);

  /* ── Private case — visible ONLY to me (the creating lawyer) ─────── */
  const [isPrivate, setIsPrivate] = useState(false);

  /* ── Court selection ─────────────────────────────────────────────── */
  const [courtType, setCourtType]     = useState<CourtType>("highcourt");
  const [highCourt, setHighCourt]     = useState("");
  const [state, setState]             = useState("");
  const [districtCourt, setDistrictCourt] = useState("");
  const [districtOther, setDistrictOther] = useState("");
  const [otherCourtName, setOtherCourtName] = useState("");

  /* ── Parties ─────────────────────────────────────────────────────── */
  const [petitioners, setPetitioners] = useState<string[]>([]);
  const [respondents, setRespondents] = useState<string[]>([]);
  const [petitionerDraft, setPetitionerDraft] = useState("");
  const [respondentDraft, setRespondentDraft] = useState("");
  const [titleOverride, setTitleOverride] = useState("");

  const autoTitle = useMemo(() => buildPartyTitle(petitioners, respondents), [petitioners, respondents]);
  const finalTitle = titleOverride.trim() || autoTitle;

  /* ── Subject ─────────────────────────────────────────────────────── */
  const [subjectCourtThey, setSubjectCourtThey] = useState("");
  const [subjectOurPoints, setSubjectOurPoints] = useState("");
  const [eCourtLink,       setECourtLink]       = useState("");

  /* ── Janman district (where the case is filed) ───────────────────── */
  const [district, setDistrict] = useState("");

  /* ── Project (grant / programme, e.g. GBV, Fellowship) ───────────── */
  const [projects, setProjects] = useState<{ _id: string; name: string; code?: string; phases?: { name: string }[] }[]>([]);
  const [projectId, setProjectId] = useState("");
  const [projectPhase, setProjectPhase] = useState("");
  useEffect(() => {
    fetch("/api/projects")
      .then((r) => (r.ok ? r.json() : { projects: [] }))
      .then((d) => setProjects(d.projects ?? []))
      .catch(() => {});
  }, []);

  /* ── Reporter (mandatory) — who reported this matter ─────────────── */
  const [reporterName,  setReporterName]  = useState("");
  const [reporterPhone, setReporterPhone] = useState("");

  /* ── Point of contact for this case (mandatory) ──────────────────── */
  const [pocName,    setPocName]    = useState("");
  const [pocPhone,   setPocPhone]   = useState("");
  const [pocAddress, setPocAddress] = useState("");

  /* ── Case-type (workflow path) ───────────────────────────────────── */
  const [caseType, setCaseType] = useState("");

  // Case types cascade off the selected court level. Each option's value is its
  // short code when the portal gives one, else its name. Grouped by flow for
  // readability. "Other" courts have no fixed list → fall back to the legacy
  // grouped catalog below.
  const availableTypes = useMemo(() => caseTypesForCourt(courtType), [courtType]);
  const typeValue = (ct: ECourtCaseType) => ct.code ?? ct.name;
  const typesByFlow = useMemo(() => {
    const order: ECourtCaseType["flow"][] = ["criminal", "family", "civil", "writ"];
    return order
      .map((flow) => ({ flow, types: availableTypes.filter((ct) => ct.flow === flow) }))
      .filter((g) => g.types.length > 0);
  }, [availableTypes]);

  // When the court level changes, drop a case type that no longer belongs to
  // the new list so we never submit a mismatched (court, type) pair.
  useEffect(() => {
    if (availableTypes.length === 0) return; // "other" — keep whatever's chosen
    if (caseType && !availableTypes.some((ct) => typeValue(ct) === caseType)) {
      setCaseType("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courtType]);

  /* ── Numbering: assigned vs in-progress ──────────────────────────── */
  const [hasNumber, setHasNumber] = useState(true);
  // Assigned-number fields
  const [courtCaseNumber, setCourtCaseNumber] = useState("");
  const [firNumber, setFirNumber]             = useState("");
  const [policeStation, setPoliceStation]     = useState("");
  const [relevantSections, setRelevantSections] = useState("");
  // In-progress fields
  const [filingStatus, setFilingStatus] = useState<"drafting" | "filing" | "filed">("drafting");
  const [reportingStatus, setReportingStatus] = useState<"pending" | "success" | "conflict">("pending");
  const [defectNote, setDefectNote]           = useState("");
  const [defectDeadline, setDefectDeadline]   = useState("");

  /* ── Status ──────────────────────────────────────────────────────── */
  const [caseStatus, setCaseStatus] = useState<"Pending" | "Disposal" | "Withdrawn">("Pending");

  /* ── Community member ────────────────────────────────────────────── */
  const [community, setCommunity] = useState<Community | null>(null);
  const [communityQuery, setCommunityQuery] = useState("");
  const [communityResults, setCommunityResults] = useState<Community[]>([]);
  const [communitySearching, setCommunitySearching] = useState(false);
  const communityDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!communityQuery || communityQuery.length < 2 || community) { setCommunityResults([]); return; }
    if (communityDebounce.current) clearTimeout(communityDebounce.current);
    communityDebounce.current = setTimeout(async () => {
      setCommunitySearching(true);
      try {
        const r = await fetch(`/api/users/search?q=${encodeURIComponent(communityQuery)}&role=community`);
        const d = await r.json();
        setCommunityResults(d.users ?? []);
      } catch { setCommunityResults([]); }
      finally { setCommunitySearching(false); }
    }, 300);
  }, [communityQuery, community]);

  /* ── Additional litigation members ───────────────────────────────── */
  const [shareWith, setShareWith] = useState<Lawyer[]>([]);
  const [lawyerQuery, setLawyerQuery] = useState("");
  const [lawyerResults, setLawyerResults] = useState<Lawyer[]>([]);
  const [lawyerSearching, setLawyerSearching] = useState(false);
  const lawyerDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!lawyerQuery || lawyerQuery.length < 2) { setLawyerResults([]); return; }
    if (lawyerDebounce.current) clearTimeout(lawyerDebounce.current);
    lawyerDebounce.current = setTimeout(async () => {
      setLawyerSearching(true);
      try {
        const r = await fetch(`/api/users/search?q=${encodeURIComponent(lawyerQuery)}&role=litigation,director`);
        const d = await r.json();
        setLawyerResults((d.users ?? []).filter((u: Lawyer) => !shareWith.some(s => s._id === u._id)));
      } catch { setLawyerResults([]); }
      finally { setLawyerSearching(false); }
    }, 300);
  }, [lawyerQuery, shareWith]);

  /* ── Resolved court name ─────────────────────────────────────────── */
  const resolvedCourtName = useMemo(() => {
    if (courtType === "supreme")   return "Supreme Court of India";
    if (courtType === "highcourt") return highCourt;
    if (courtType === "district") {
      if (districtCourt && districtCourt !== "Other (specify)") return districtCourt;
      return districtOther.trim();
    }
    return otherCourtName.trim();
  }, [courtType, highCourt, districtCourt, districtOther, otherCourtName]);

  /* ── Section scroll-spy for the stepper ──────────────────────────── */
  useEffect(() => {
    if (!open) return;
    const els = STEPS.map((s) => document.getElementById(`lit-${s.id}`)).filter(Boolean) as HTMLElement[];
    if (els.length === 0) return;
    const io = new IntersectionObserver((entries) => {
      const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (hit) setStep(hit.target.id.replace("lit-", ""));
    }, { rootMargin: "-15% 0px -70% 0px", threshold: 0 });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [open, isPrivate]);

  function jump(id: string) {
    setStep(id);
    document.getElementById(`lit-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function clearForm() {
    setCourtType("highcourt");
    setHighCourt(""); setState(""); setDistrictCourt(""); setDistrictOther(""); setOtherCourtName("");
    setPetitioners([]); setRespondents([]); setPetitionerDraft(""); setRespondentDraft(""); setTitleOverride("");
    setSubjectCourtThey(""); setSubjectOurPoints(""); setECourtLink("");
    setDistrict(""); setReporterName(""); setReporterPhone(""); setPocName(""); setPocPhone(""); setPocAddress("");
    setProjectId(""); setProjectPhase("");
    setCaseType("");
    setHasNumber(true);
    setCourtCaseNumber(""); setFirNumber(""); setPoliceStation(""); setRelevantSections("");
    setFilingStatus("drafting"); setReportingStatus("pending"); setDefectNote(""); setDefectDeadline("");
    setCaseStatus("Pending");
    setCommunity(null); setCommunityQuery(""); setCommunityResults([]);
    setShareWith([]); setLawyerQuery(""); setLawyerResults([]);
    setIsPrivate(false);
    setError("");
    setStep("court");
  }
  function reset() { setOpen(defaultOpen); clearForm(); }

  function commitChip(side: "petitioners" | "respondents") {
    const draft = side === "petitioners" ? petitionerDraft : respondentDraft;
    const v = draft.trim();
    if (!v) return;
    if (side === "petitioners") {
      if (!petitioners.includes(v)) setPetitioners([...petitioners, v]);
      setPetitionerDraft("");
    } else {
      if (!respondents.includes(v)) setRespondents([...respondents, v]);
      setRespondentDraft("");
    }
  }

  function fail(msg: string) {
    setError(msg);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (!finalTitle.trim()) { fail(t("Add at least one petitioner and one respondent — the case title is built from these.")); return; }
    if (!caseType) { fail(t("Pick a case type so we can route the workflow (criminal vs civil/HC).")); return; }
    // Private cases skip the intake gate — no reporter / point of contact.
    if (!isPrivate) {
      if (!reporterName.trim() || !reporterPhone.trim()) { fail(t("Reporter name and mobile number are required.")); return; }
      if (!pocName.trim() || !pocPhone.trim()) { fail(t("A point of contact (name and phone) is required.")); return; }
    }

    if (courtType === "highcourt" && !highCourt) { fail(t("Select the High Court.")); return; }
    if (courtType === "district") {
      if (!state) { fail(t("Select the state for the district court.")); return; }
      if (!districtCourt) { fail(t("Select the district court (or pick \"Other (specify)\" and type the name).")); return; }
      if (districtCourt === "Other (specify)" && !districtOther.trim()) {
        fail(t("Type the court name in the \"Other\" box.")); return;
      }
    }
    if (courtType === "other" && !otherCourtName.trim()) {
      fail(t("Type the tribunal / forum name.")); return;
    }

    if (hasNumber && !courtCaseNumber.trim()) {
      fail(t("Enter the court case / registration number, or switch to \"Filing in progress\" if it's not assigned yet."));
      return;
    }
    if (!hasNumber && reportingStatus === "conflict" && !defectDeadline) {
      fail(t("A defect deadline is required when reporting status is \"Conflict / defect\"."));
      return;
    }

    // Resolve the workflow path from the eCourts catalog first (court-cascaded
    // types), then fall back to the legacy grouped catalog (used for "Other"
    // courts and older codes).
    const meta = lookupECourtType(caseType) ?? lookupCaseType(caseType);
    if (!meta) { fail(t("That case type isn't recognised.")); return; }

    setSubmitting(true);
    try {
      const body: Record<string, unknown> = {
        // Core
        caseTitle: finalTitle.trim(),
        caseType,
        path: meta.path,
        communityId: community?._id,
        status: caseStatus,
        // Court taxonomy
        courtType,
        ...(courtType === "district" ? { state } : {}),
        ...(resolvedCourtName ? { courtName: resolvedCourtName } : {}),
        // Parties + cause title
        parties: { petitioners, respondents },
        causeTitle: autoTitle || undefined,
        // Subject + e-Court
        subject: {
          courtThey: subjectCourtThey.trim() || undefined,
          ourPoints: subjectOurPoints.trim() || undefined,
        },
        ...(eCourtLink.trim() ? { eCourtLink: eCourtLink.trim() } : {}),
        // Janman district (where filed)
        ...(district.trim() ? { district: district.trim() } : {}),
        // Point of contact + reporter — mandatory on every non-private case.
        ...(isPrivate ? { isPrivate: true } : {
          pointOfContact: { name: pocName.trim(), phone: pocPhone.trim(), address: pocAddress.trim() || undefined },
          enquiry: { filerName: reporterName.trim(), filerPhone: reporterPhone.trim() },
        }),
        // Project attribution — keeps each programme's finances separate.
        ...(projectId ? { project: projectId, ...(projectPhase ? { projectPhase } : {}) } : {}),
        // Sharing
        ...(shareWith.length ? { litigationMemberIds: shareWith.map(l => l._id) } : {}),
      };

      if (hasNumber) {
        body.courtCaseNumber  = courtCaseNumber.trim();
        body.relevantSections = relevantSections.trim() || undefined;
        // Pre-existing matter — flag it so the dashboard knows we're tracking, not filing.
        body.isExistingCase = true;
        body.filingStatus = "filed";
        const extra: Record<string, string> = {};
        if (firNumber.trim())     extra.firNumber     = firNumber.trim();
        if (policeStation.trim()) extra.policeStation = policeStation.trim();
        if (body.enquiry) Object.assign(body.enquiry as Record<string, string>, extra);
        else if (Object.keys(extra).length) body.enquiry = extra;
      } else {
        body.filingStatus = filingStatus;
        body.reportingStatus = {
          status: reportingStatus,
          ...(reportingStatus === "conflict" && defectNote.trim() ? { defectNote: defectNote.trim() } : {}),
          ...(reportingStatus === "conflict" && defectDeadline ? { defectDeadline } : {}),
        };
      }

      const res = await fetch("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        fail(data.error ?? t("Failed to create case."));
        return;
      }
      toast(`${t("Case created")}${data?.case?.caseNumber ? ` · ${data.case.caseNumber}` : ""}`, "success");
      reset();
      router.refresh();
      // Hop straight to the new case so the lawyer can start logging.
      const id = data?.case?._id;
      if (id) router.push(`/litigation/cases/${id}`);
    } catch {
      fail(t("Network error."));
    } finally {
      setSubmitting(false);
    }
  }

  const stepItems = STEPS.map((s) => ({ id: s.id, label: t(s.label) }));

  const body = (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-7 scroll-mt-20">
      <div className={defaultOpen ? "" : "sticky top-0 z-10 -mx-4 sm:-mx-5 px-4 sm:px-5 py-2 bg-(--surface) border-b border-(--border)"}>
        <Stepper steps={stepItems} current={step} onSelect={jump} />
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {/* Private-case toggle — the lawyer's own confidential matter. */}
      <ChoiceCard checked={isPrivate} onChange={setIsPrivate} type="checkbox"
        label={<span className="inline-flex items-center gap-1.5"><Lock size={14} aria-hidden />{t("Private case — visible only to me")}</span>}
        description={t("Nobody else — not even directors — can see this case. The intake form (reporter / point of contact) is skipped since it's your own confidential matter.")} />

      {/* ─── 1. Court ────────────────────────────────────────────── */}
      <FormSection id="court" n={1} title={t("Court")} subtitle={t("Where the matter is registered.")}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {COURT_TYPES.map(opt => (
            <ChoiceCard key={opt.value} name="courtType" checked={courtType === opt.value} onChange={() => setCourtType(opt.value)}
              label={t(opt.label)} description={opt.description} />
          ))}
        </div>

        {courtType === "highcourt" && (
          <Field label={t("Which High Court")} required>
            <Select value={highCourt} onChange={e => setHighCourt(e.target.value)} required>
              <option value="" disabled>{t("Select…")}</option>
              {HIGH_COURTS.map(hc => <option key={hc} value={hc}>{hc}</option>)}
            </Select>
          </Field>
        )}

        {courtType === "district" && (
          <>
            <Field label={t("State")} required>
              <Select value={state} onChange={e => { setState(e.target.value); setDistrictCourt(""); }} required>
                <option value="" disabled>{t("Select state…")}</option>
                {INDIAN_STATES.map(s => <option key={s} value={s}>{s}</option>)}
              </Select>
            </Field>
            {state && hasDistrictCourtList(state) && (
              <Field label={t("District / Civil Court")} required>
                <Select value={districtCourt} onChange={e => setDistrictCourt(e.target.value)} required>
                  <option value="" disabled>{t("Select…")}</option>
                  {DISTRICT_COURTS[state].map(dc => <option key={dc} value={dc}>{dc}</option>)}
                </Select>
              </Field>
            )}
            {state && !hasDistrictCourtList(state) && (
              <Field label={t("District / Civil Court")} required hint={t("No curated list for this state — type the court name.")}>
                <Input value={districtOther} onChange={e => { setDistrictOther(e.target.value); setDistrictCourt("Other (specify)"); }}
                  required placeholder={t("e.g. District Court, Cuttack")} />
              </Field>
            )}
            {state && hasDistrictCourtList(state) && districtCourt === "Other (specify)" && (
              <Field label={t("Court name")} required>
                <Input value={districtOther} onChange={e => setDistrictOther(e.target.value)} required
                  placeholder={t("Type the actual court name")} />
              </Field>
            )}
          </>
        )}

        {courtType === "other" && (
          <Field label={t("Tribunal / Forum name")} required
            hint={t("e.g. National Green Tribunal, NCDRC, NCLT Mumbai, State Human Rights Commission")}>
            <Input value={otherCourtName} onChange={e => setOtherCourtName(e.target.value)} required
              placeholder={t("Type the body's full name")} />
          </Field>
        )}
      </FormSection>

      {/* ─── 2. Parties ──────────────────────────────────────────── */}
      <FormSection id="parties" n={2} title={t("Parties")} subtitle={t("Petitioners & respondents — the case title is built from these.")}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <ChipInput label={t("Petitioner(s)")} required values={petitioners} draft={petitionerDraft}
            onDraftChange={setPetitionerDraft}
            onCommit={() => commitChip("petitioners")}
            onRemove={(i) => setPetitioners(petitioners.filter((_, idx) => idx !== i))}
            placeholder={t("Type a name and press Enter")} />
          <ChipInput label={t("Respondent(s)")} required values={respondents} draft={respondentDraft}
            onDraftChange={setRespondentDraft}
            onCommit={() => commitChip("respondents")}
            onRemove={(i) => setRespondents(respondents.filter((_, idx) => idx !== i))}
            placeholder={t("Type a name and press Enter")} />
        </div>
        {autoTitle && (
          <div className="rounded-[var(--radius-control)] px-3 py-2.5" style={{ background: "var(--bg-secondary)" }}>
            <p className="text-[11px] font-semibold text-(--muted) uppercase tracking-wide">{t("Auto-generated title")}</p>
            <p className="text-sm text-(--text) font-mono mt-0.5">{autoTitle}</p>
          </div>
        )}
        <Field label={t("Custom case title (optional)")} hint={t("Leave blank to use the auto-generated one above.")}>
          <Input value={titleOverride} onChange={e => setTitleOverride(e.target.value)}
            placeholder={autoTitle || "e.g. Rishabh vs State of Bihar"} maxLength={200} />
        </Field>
      </FormSection>

      {/* ─── 3. Subject ──────────────────────────────────────────── */}
      <FormSection id="subject" n={3} title={t("Subject of the case")} subtitle={t("Key angles the team agrees on early — keeps strategy crisp.")}>
        <div className="grid grid-cols-1 gap-3">
          <Field label={t("Subject of the court")} hint={t("What the court is hearing — the opposing stand and any orders so far.")}>
            <Textarea rows={2} value={subjectCourtThey} onChange={e => setSubjectCourtThey(e.target.value)}
              placeholder={t("State argues petitioner has no locus; matter already heard by HC…")} />
          </Field>
          <Field label={t("Our points")} hint={t("Our reading + the arguments we'll make.")}>
            <Textarea rows={2} value={subjectOurPoints} onChange={e => setSubjectOurPoints(e.target.value)}
              placeholder={t("Locus is established by Art. 32; HC ruling didn't address compensation question…")} />
          </Field>
          <Field label={t("District (where filed)")} hint={t("The district this case belongs to — used to filter cases by place.")}>
            <Input value={district} onChange={e => setDistrict(e.target.value)}
              placeholder="Katihar / Purnia / Patna / Malda…" />
          </Field>
          <Field label={t("e-Courts / SC services link (optional)")}>
            <Input value={eCourtLink} onChange={e => setECourtLink(e.target.value)}
              placeholder="https://services.ecourts.gov.in/…" type="url" />
          </Field>
        </div>
      </FormSection>

      {/* ─── 4. Contacts: reporter + point of contact + project ──── */}
      <FormSection id="contacts" n={4} title={t("Contacts & project")}
        subtitle={isPrivate ? t("Private case — reporter and point of contact are skipped.") : t("Who reported this matter and who we call about it — required on every case.")}>
        {!isPrivate && (
          <>
            <p className="text-xs font-semibold uppercase tracking-wide text-(--muted)">{t("Reporter")} <span style={{ color: "var(--error)" }}>*</span></p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={t("Reporter name")} required>
                <Input value={reporterName} onChange={e => setReporterName(e.target.value)} placeholder={t("Full name")} />
              </Field>
              <Field label={t("Reporter mobile")} required>
                <Input value={reporterPhone} onChange={e => setReporterPhone(e.target.value)} placeholder={t("10-digit mobile")} type="tel" inputMode="tel" />
              </Field>
            </div>
            <p className="text-xs font-semibold uppercase tracking-wide text-(--muted) pt-2">{t("Point of contact")} <span style={{ color: "var(--error)" }}>*</span></p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={t("Contact name")} required>
                <Input value={pocName} onChange={e => setPocName(e.target.value)} placeholder={t("Full name")} />
              </Field>
              <Field label={t("Contact phone")} required>
                <Input value={pocPhone} onChange={e => setPocPhone(e.target.value)} placeholder={t("10-digit mobile")} type="tel" inputMode="tel" />
              </Field>
              <div className="sm:col-span-2">
                <Field label={t("Contact address")}>
                  <Textarea rows={2} value={pocAddress} onChange={e => setPocAddress(e.target.value)}
                    placeholder={t("Village / town, police station, district")} />
                </Field>
              </div>
            </div>
          </>
        )}
        <p className="text-xs font-semibold uppercase tracking-wide text-(--muted) pt-2">{t("Project")}</p>
        <p className="text-xs text-(--muted) -mt-2">{t("Which programme / grant is this case taken under (e.g. GBV — Gender Based Violence, Fellowship)? Keeps each project's cases and finances separate.")}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label={t("Project")}>
            <Select value={projectId} onChange={e => { setProjectId(e.target.value); setProjectPhase(""); }}>
              <option value="">{t("Not linked to a project")}</option>
              {projects.map(pr => (
                <option key={pr._id} value={pr._id}>{pr.code ? `${pr.code} — ` : ""}{pr.name}</option>
              ))}
            </Select>
          </Field>
          {(projects.find(pr => pr._id === projectId)?.phases?.length ?? 0) > 0 && (
            <Field label={t("Funding phase")}>
              <Select value={projectPhase} onChange={e => setProjectPhase(e.target.value)}>
                <option value="">{t("Choose phase…")}</option>
                {(projects.find(pr => pr._id === projectId)?.phases ?? []).map(ph => (
                  <option key={ph.name} value={ph.name}>{ph.name}</option>
                ))}
              </Select>
            </Field>
          )}
        </div>
      </FormSection>

      {/* ─── 5. Type + numbering ─────────────────────────────────── */}
      <FormSection id="type" n={5} title={t("Type of case & number")}
        subtitle={t("Case types shown match the court selected above (eCourts catalog). Picks which workflow graph drives the case page.")}>
        <Field label={t("Type of case")} required>
          <Select value={caseType} onChange={e => setCaseType(e.target.value)} required>
            <option value="" disabled>{t("Choose a case type…")}</option>
            {/* Cascaded list for Supreme / High Court / District — grouped by flow. */}
            {typesByFlow.map(g => (
              <optgroup key={g.flow} label={t(FLOW_LABELS[g.flow])}>
                {g.types.map(ct => (
                  <option key={typeValue(ct)} value={typeValue(ct)}>
                    {ct.code ? `${ct.code} — ${ct.name}` : ct.name}
                  </option>
                ))}
              </optgroup>
            ))}
            {/* Fallback grouped catalog for "Other" courts (tribunals etc.). */}
            {availableTypes.length === 0 && CASE_TYPES.map(g => (
              <optgroup key={g.group} label={g.group}>
                {g.types.map(ct => (
                  <option key={ct.code + g.group} value={ct.code}>{ct.code} — {ct.name}</option>
                ))}
              </optgroup>
            ))}
          </Select>
        </Field>

        <div className="pt-2">
          <p className="text-sm font-semibold text-(--text)">{t("Case number")}</p>
          <p className="text-xs text-(--muted) mt-0.5">{CASE_NUMBER_HINTS[courtType]}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <ChoiceCard name="hasNumber" checked={hasNumber} onChange={() => setHasNumber(true)} label={t("Number assigned")} description={t("The court has already registered this matter.")} />
          <ChoiceCard name="hasNumber" checked={!hasNumber} onChange={() => setHasNumber(false)} label={t("Filing in progress")} description={t("Still being drafted, filed or scrutinised by the registry.")} />
        </div>

        {hasNumber ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("Court Case / Registration No.")} required>
              <Input value={courtCaseNumber} onChange={e => setCourtCaseNumber(e.target.value)} required
                placeholder="GR 456/2026 · WP(C) 1234/2026" maxLength={120} />
            </Field>
            <Field label={t("FIR No. / Complaint Case No.")} hint={t("If a criminal trial — leave blank for HC writs / civil suits.")}>
              <Input value={firNumber} onChange={e => setFirNumber(e.target.value)}
                placeholder="123/2026" maxLength={120} />
            </Field>
            <Field label={t("Police Station")}>
              <Input value={policeStation} onChange={e => setPoliceStation(e.target.value)}
                placeholder={t("Khajanchi Hat PS")} maxLength={200} />
            </Field>
            <Field label={t("Relevant Sections")}>
              <Input value={relevantSections} onChange={e => setRelevantSections(e.target.value)}
                placeholder="BNS 64, 351 r/w POCSO §6" maxLength={300} />
            </Field>
          </div>
        ) : (
          <div className="space-y-4">
            <Field label={t("Filing status")} required>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {FILING_STATUSES.map(opt => (
                  <ChoiceCard key={opt.value} name="filingStatus" compact checked={filingStatus === opt.value}
                    onChange={() => setFilingStatus(opt.value)} label={t(opt.label)} description={opt.description} />
                ))}
              </div>
            </Field>
            <Field label={t("Reporting / scrutiny status")} required hint={t("Stamp report from the registry.")}>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {REPORTING_STATUSES.map(opt => (
                  <ChoiceCard key={opt.value} name="reportingStatus" compact checked={reportingStatus === opt.value}
                    onChange={() => setReportingStatus(opt.value)} label={t(opt.label)} description={opt.description} />
                ))}
              </div>
            </Field>
            {reportingStatus === "conflict" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-[var(--radius-card)] p-3 border"
                style={{ background: "var(--warning-bg)", borderColor: "color-mix(in srgb, var(--warning) 35%, transparent)" }}>
                <Field label={t("Defect note")} required>
                  <Input value={defectNote} onChange={e => setDefectNote(e.target.value)} required
                    placeholder={t("e.g. Court fee insufficient — short by ₹200")} />
                </Field>
                <Field label={t("Last date to cure")} required>
                  <Input type="date" value={defectDeadline} onChange={e => setDefectDeadline(e.target.value)} required />
                </Field>
                <p className="sm:col-span-2 text-[12px]" style={{ color: "var(--warning-text)" }}>
                  {t("We'll surface a banner on the dashboard 3 days before this date.")}
                </p>
              </div>
            )}
          </div>
        )}
      </FormSection>

      {/* ─── 6. Status ──────────────────────────────────────────── */}
      <FormSection id="status" n={6} title={t("Case status")} subtitle={t("What state the matter is in right now.")}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {LITIGATION_STATUSES.map(opt => (
            <ChoiceCard key={opt.value} name="caseStatus" compact checked={caseStatus === opt.value}
              onChange={() => setCaseStatus(opt.value)} label={t(opt.label)} description={opt.description} />
          ))}
        </div>
      </FormSection>

      {/* ─── 7. Community member + share ────────────────────────── */}
      <FormSection id="people" n={7} title={t("Victim / Client & team")} subtitle={t("Whose case is this? Optional — you can link the beneficiary later.")}>
        {community ? (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[var(--radius-control)] border"
            style={{ background: "var(--accent-subtle)", borderColor: "var(--accent-muted)" }}>
            <div className="min-w-0">
              <p className="text-sm font-medium text-(--text) truncate">{community.name}</p>
              <p className="text-xs text-(--muted) truncate">{community.email}{community.phone ? ` · ${community.phone}` : ""}</p>
            </div>
            <Button variant="link" size="sm" onClick={() => { setCommunity(null); setCommunityQuery(""); }}>{t("Change")}</Button>
          </div>
        ) : (
          <div className="relative">
            <Input value={communityQuery} onChange={e => setCommunityQuery(e.target.value)} autoComplete="off"
              leftIcon={communitySearching ? <Spinner size={14} /> : <Search size={14} aria-hidden />}
              placeholder={t("Search by name or email…")} />
            {communityResults.length > 0 && (
              <SearchResults>
                {communityResults.map(u => (
                  <ResultButton key={u._id} title={u.name} meta={`${u.email}${u.phone ? ` · ${u.phone}` : ""}`}
                    onClick={() => {
                      setCommunity(u); setCommunityQuery(""); setCommunityResults([]);
                      setReporterName(p => p || u.name);
                      setReporterPhone(p => p || (u.phone ?? ""));
                      setPocName(p => p || u.name);
                      setPocPhone(p => p || (u.phone ?? ""));
                    }} />
                ))}
              </SearchResults>
            )}
            {communityQuery.length >= 2 && !communitySearching && communityResults.length === 0 && (
              <p className="text-[12px] text-(--muted) mt-1">{t("No victims/clients match")} &ldquo;{communityQuery}&rdquo;.</p>
            )}
          </div>
        )}

        <div className="pt-3 border-t border-(--border)">
          <p className="text-sm font-semibold text-(--text)">{t("Share with other litigation members")}</p>
          <p className="text-xs text-(--muted) mt-0.5 mb-2">{t("They'll see this case as theirs. You stay the lead.")}</p>
          {shareWith.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2">
              {shareWith.map(l => (
                <span key={l._id} className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full"
                  style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
                  {l.name}
                  <button type="button" onClick={() => setShareWith(shareWith.filter(s => s._id !== l._id))}
                    className="hover:underline" aria-label={`${t("Remove")} ${l.name}`}>×</button>
                </span>
              ))}
            </div>
          )}
          <div className="relative">
            <Input value={lawyerQuery} onChange={e => setLawyerQuery(e.target.value)} autoComplete="off"
              leftIcon={lawyerSearching ? <Spinner size={14} /> : <Search size={14} aria-hidden />}
              placeholder={t("Search lawyer by name or email…")} />
            {lawyerResults.length > 0 && (
              <SearchResults>
                {lawyerResults.map(u => (
                  <ResultButton key={u._id} title={u.name} meta={u.email}
                    onClick={() => { setShareWith([...shareWith, u]); setLawyerQuery(""); setLawyerResults([]); }} />
                ))}
              </SearchResults>
            )}
          </div>
        </div>
      </FormSection>

      <div className={defaultOpen ? "pt-1" : "sticky bottom-0 -mx-4 sm:-mx-5 px-4 sm:px-5 py-3 border-t border-(--border) bg-(--surface)"}>
        <Button type="submit" full size="lg" loading={submitting}>{t("Create case")}</Button>
      </div>
    </form>
  );

  if (defaultOpen) {
    return <Card padding="lg">{body}</Card>;
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} leftIcon={<Plus size={16} aria-hidden />}>{t("Add new case")}</Button>
      <Drawer open={open} onClose={() => setOpen(false)} side="right" widthClass="max-w-2xl" title={t("Add new case")}>
        <div className="px-4 sm:px-5 pb-2">
          <div className="flex items-center justify-between gap-3 py-2">
            <p className="text-xs text-(--muted)">{t("Fill what you have. Anything not yet known can be added later from the case page.")}</p>
            <Button variant="link" size="sm" onClick={clearForm}>{t("Clear form")}</Button>
          </div>
          {body}
        </div>
      </Drawer>
    </>
  );
}

/* ── Local layout helpers ───────────────────────────────────────────────── */
function FormSection({ id, n, title, subtitle, children }: { id: string; n: number; title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section id={`lit-${id}`} className="space-y-3 scroll-mt-20">
      <div className="flex items-start gap-3">
        <span className="w-7 h-7 rounded-full bg-(--accent-subtle) text-(--accent) text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">{n}</span>
        <div>
          <h3 className="text-base font-bold text-(--text) leading-tight">{title}</h3>
          {subtitle && <p className="text-xs text-(--muted) mt-0.5">{subtitle}</p>}
        </div>
      </div>
      <div className="space-y-3 sm:pl-10">{children}</div>
    </section>
  );
}

/** Radio / checkbox rendered as a selectable card. */
function ChoiceCard({ checked, onChange, name, label, description, type = "radio", compact }: {
  checked: boolean; onChange: (v: boolean) => void; name?: string; label: ReactNode; description?: string; type?: "radio" | "checkbox"; compact?: boolean;
}) {
  return (
    <label className={`flex items-start gap-2.5 cursor-pointer rounded-[var(--radius-control)] border transition-colors ${compact ? "px-3 py-2" : "px-3.5 py-2.5"}`}
      style={{ borderColor: checked ? "var(--accent)" : "var(--border)", background: checked ? "var(--accent-subtle)" : "var(--bg)" }}>
      <input type={type} name={name} checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 accent-(--accent) cursor-pointer" />
      <span className="min-w-0">
        <span className={`block font-semibold text-(--text) ${compact ? "text-xs" : "text-sm"}`}>{label}</span>
        {description && <span className={`block text-(--muted) mt-0.5 ${compact ? "text-[11px]" : "text-[12px]"}`}>{description}</span>}
      </span>
    </label>
  );
}

function SearchResults({ children }: { children: ReactNode }) {
  return (
    <div className="absolute z-10 mt-1 w-full rounded-[var(--radius-control)] border border-(--border) bg-(--surface) overflow-hidden" style={{ boxShadow: "var(--shadow-lg)" }}>
      {children}
    </div>
  );
}
function ResultButton({ title, meta, onClick }: { title: string; meta: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="w-full text-left px-4 py-2.5 text-sm hover:bg-(--bg-secondary) border-b border-(--border) last:border-b-0 transition-colors">
      <p className="font-medium text-(--text)">{title}</p>
      <p className="text-xs text-(--muted)">{meta}</p>
    </button>
  );
}

function ChipInput({ label, required, values, draft, onDraftChange, onCommit, onRemove, placeholder }: {
  label: string; required?: boolean; values: string[]; draft: string;
  onDraftChange: (s: string) => void;
  onCommit: () => void;
  onRemove: (i: number) => void;
  placeholder?: string;
}) {
  return (
    <Field label={label} required={required}>
      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {values.map((v, i) => (
            <span key={i} className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full"
              style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
              {v}
              <button type="button" onClick={() => onRemove(i)} className="hover:underline" aria-label={`Remove ${v}`}>×</button>
            </span>
          ))}
        </div>
      )}
      <Input value={draft} onChange={e => onDraftChange(e.target.value)}
        placeholder={placeholder}
        onKeyDown={e => {
          if (e.key === "Enter" || e.key === ",") { e.preventDefault(); onCommit(); }
        }}
        onBlur={() => { if (draft.trim()) onCommit(); }} />
    </Field>
  );
}
