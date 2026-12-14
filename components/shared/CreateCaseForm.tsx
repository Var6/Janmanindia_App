"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { CASE_TYPES, lookupCaseType } from "@/lib/case-types";
import { useT } from "@/components/i18n/LanguageProvider";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Drawer from "@/components/ui/Drawer";
import Alert from "@/components/ui/Alert";
import Field, { Input, Select, Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/ToastProvider";
import { Spinner } from "@/components/ui/LoadingState";

type Community = { _id: string; name: string; email: string; phone?: string };

/**
 * Minimal staff intake (social worker / director). Opens in a right-hand
 * drawer from list pages, or inline on /cases/new (`defaultOpen`). After a
 * successful POST /api/cases the user is taken to the new case when the page
 * knows its detail route (`detailHrefBase`), otherwise the list refreshes.
 */
export default function CreateCaseForm({ defaultOpen = false, detailHrefBase }: { defaultOpen?: boolean; detailHrefBase?: string } = {}) {
  const router = useRouter();
  const t = useT();
  const { toast } = useToast();

  const [open, setOpen]           = useState(defaultOpen);
  const [query, setQuery]         = useState("");
  const [results, setResults]     = useState<Community[]>([]);
  const [searching, setSearching] = useState(false);
  const [community, setCommunity]     = useState<Community | null>(null);
  // Mandatory intake — every case needs who's reporting (name + mobile) and a
  // point of contact. Defaulted from the selected community member; editable.
  const [reporterName, setReporterName]   = useState("");
  const [reporterPhone, setReporterPhone] = useState("");
  const [pocName, setPocName]             = useState("");
  const [pocPhone, setPocPhone]           = useState("");
  const [caseTitle, setCaseTitle] = useState("");
  const [caseType, setCaseType]   = useState("");
  // Project (grant / programme, e.g. GBV, Fellowship) this case is taken under.
  const [projects, setProjects] = useState<{ _id: string; name: string; code?: string }[]>([]);
  const [projectId, setProjectId] = useState("");
  // Initial status + tracking fields. Default Open keeps the form one-click
  // for fresh cases; Pending / Escalated apply when registering one that's
  // already underway (police station, lower court, etc).
  const [caseStatus, setCaseStatus]   = useState<"Open" | "Pending" | "Escalated">("Open");
  const [isExisting, setIsExisting]   = useState(false);
  const [currentStep, setCurrentStep] = useState("");
  const [existingNotes, setExistingNotes] = useState("");
  // Court-side metadata for cases the lawyer is registering after the fact —
  // matters with an FIR / court case number already on record. Mapped to the
  // top-level Case fields (`courtCaseNumber`, `courtName`, `relevantSections`)
  // and to `enquiry.firNumber` / `enquiry.policeStation` on submission.
  const [courtCaseNumber, setCourtCaseNumber] = useState("");
  const [courtName, setCourtName]             = useState("");
  const [firNumber, setFirNumber]             = useState("");
  const [policeStation, setPoliceStation]     = useState("");
  const [relevantSections, setRelevantSections] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]         = useState("");
  const debounceRef               = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fetch("/api/projects")
      .then((r) => (r.ok ? r.json() : { projects: [] }))
      .then((d) => setProjects(d.projects ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!query || query.length < 2 || community) {
      setResults([]);
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res  = await fetch(`/api/users/search?q=${encodeURIComponent(query)}&role=community`);
        const data = await res.json();
        setResults(data.users ?? []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
  }, [query, community]);

  function clearForm() {
    setQuery("");
    setResults([]);
    setCommunity(null);
    setReporterName("");
    setReporterPhone("");
    setPocName("");
    setPocPhone("");
    setCaseTitle("");
    setCaseType("");
    setProjectId("");
    setCaseStatus("Open");
    setIsExisting(false);
    setCurrentStep("");
    setExistingNotes("");
    setCourtCaseNumber("");
    setCourtName("");
    setFirNumber("");
    setPoliceStation("");
    setRelevantSections("");
    setError("");
  }
  function reset() { setOpen(defaultOpen); clearForm(); }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!community) { setError(t("Please select a community member first.")); return; }
    if (!caseTitle.trim()) { setError(t("Case title is required.")); return; }
    if (!caseType) { setError(t("Pick a case type so we can route the workflow.")); return; }
    const meta = lookupCaseType(caseType);
    if (!meta) { setError(t("That case type isn't recognised — pick one from the list.")); return; }
    if (!reporterName.trim() || !reporterPhone.trim()) {
      setError(t("Reporter name and mobile number are required.")); return;
    }
    if (!pocName.trim() || !pocPhone.trim()) {
      setError(t("A point of contact (name and phone) is required.")); return;
    }
    setSubmitting(true);
    setError("");
    try {
      // Enquiry always carries the mandatory reporter name + mobile; FIR /
      // police station are added when supplied for an in-progress matter.
      const enquiry: Record<string, string> = {
        filerName: reporterName.trim(),
        filerPhone: reporterPhone.trim(),
      };
      if (firNumber.trim())     enquiry.firNumber     = firNumber.trim();
      if (policeStation.trim()) enquiry.policeStation = policeStation.trim();

      const res = await fetch("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseTitle: caseTitle.trim(),
          caseType,
          path: meta.path,
          communityId: community._id,
          status: caseStatus,
          isExistingCase: isExisting,
          currentStep:   currentStep.trim() || undefined,
          existingNotes: existingNotes.trim() || undefined,
          courtCaseNumber:  courtCaseNumber.trim() || undefined,
          courtName:        courtName.trim()       || undefined,
          relevantSections: relevantSections.trim() || undefined,
          enquiry,
          pointOfContact: { name: pocName.trim(), phone: pocPhone.trim() },
          ...(projectId ? { project: projectId } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? t("Failed to create case."));
      } else {
        const id = data?.case?._id as string | undefined;
        const num = data?.case?.caseNumber as string | undefined;
        toast(`${t("Case created")}${num ? ` · ${num}` : ""}`, "success");
        reset();
        if (detailHrefBase && id) router.push(`${detailHrefBase}/${id}`);
        else router.refresh();
      }
    } catch {
      setError(t("Network error."));
    } finally {
      setSubmitting(false);
    }
  }

  const canSubmit = !submitting && !!community && !!caseTitle.trim() && !!caseType && !!reporterName.trim() && !!reporterPhone.trim() && !!pocName.trim() && !!pocPhone.trim();

  const body = (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && <Alert tone="error">{error}</Alert>}

      {/* Community search */}
      <Field label={t("Search Victim/Client")} required hint={t("Pick the registered community member this case is for.")}>
        {community ? (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[var(--radius-control)] border"
            style={{ background: "var(--accent-subtle)", borderColor: "var(--accent-muted)" }}>
            <div className="min-w-0">
              <p className="text-sm font-medium text-(--text) truncate">{community.name}</p>
              <p className="text-xs text-(--muted) truncate">{community.email}</p>
            </div>
            <Button variant="link" size="sm" onClick={() => { setCommunity(null); setQuery(""); }}>{t("Change")}</Button>
          </div>
        ) : (
          <div className="relative">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Search by name or email…")}
              leftIcon={searching ? <Spinner size={14} /> : <Search size={14} aria-hidden />} autoComplete="off" />
            {results.length > 0 && (
              <div className="absolute z-10 mt-1 w-full rounded-[var(--radius-control)] border border-(--border) bg-(--surface) overflow-hidden" style={{ boxShadow: "var(--shadow-lg)" }}>
                {results.map((u) => (
                  <button key={u._id} type="button"
                    onClick={() => {
                      setCommunity(u); setQuery(""); setResults([]);
                      setReporterName((p) => p || u.name);
                      setReporterPhone((p) => p || (u.phone ?? ""));
                      setPocName((p) => p || u.name);
                      setPocPhone((p) => p || (u.phone ?? ""));
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-(--bg-secondary) border-b border-(--border) last:border-b-0">
                    <p className="font-medium text-(--text)">{u.name}</p>
                    <p className="text-xs text-(--muted)">{u.email}{u.phone ? ` · ${u.phone}` : ""}</p>
                  </button>
                ))}
              </div>
            )}
            {query.length >= 2 && !searching && results.length === 0 && (
              <p className="text-xs text-(--muted) mt-1">{t("No victims/clients found matching")} &ldquo;{query}&rdquo;.</p>
            )}
          </div>
        )}
      </Field>

      {/* Mandatory intake — reporter + point of contact */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label={t("Reporter Name")} required>
          <Input value={reporterName} onChange={(e) => setReporterName(e.target.value)} required placeholder={t("Who is reporting this?")} />
        </Field>
        <Field label={t("Reporter Mobile")} required>
          <Input value={reporterPhone} onChange={(e) => setReporterPhone(e.target.value)} required type="tel" inputMode="tel" placeholder="+91 98765 43210" />
        </Field>
        <Field label={t("Point of Contact Name")} required>
          <Input value={pocName} onChange={(e) => setPocName(e.target.value)} required placeholder={t("Who should we call?")} />
        </Field>
        <Field label={t("Point of Contact Mobile")} required>
          <Input value={pocPhone} onChange={(e) => setPocPhone(e.target.value)} required type="tel" inputMode="tel" placeholder="+91 98765 43210" />
        </Field>
      </div>

      <Field label={t("Case Title")} required>
        <Input value={caseTitle} onChange={(e) => setCaseTitle(e.target.value)} required placeholder={t("Brief description of the case")} />
      </Field>

      <Field label={t("Case Type")} required hint={t("We'll route the workflow (criminal / high court) automatically based on the selected type.")}>
        <Select value={caseType} onChange={(e) => setCaseType(e.target.value)} required>
          <option value="" disabled>{t("Choose a case type…")}</option>
          {CASE_TYPES.map((g) => (
            <optgroup key={g.group} label={g.group}>
              {g.types.map((ct) => (
                <option key={ct.code + g.group} value={ct.code}>
                  {ct.code} — {ct.name}{ct.hi ? ` · ${ct.hi}` : ""}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
      </Field>

      {/* Project — which programme/grant (e.g. GBV) funds this case */}
      <Field label={t("Project")} hint={t("Keeps each project's cases and finances separate (changeable later on the case page).")}>
        <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          <option value="">{t("Not linked to a project")}</option>
          {projects.map((pr) => (
            <option key={pr._id} value={pr._id}>{pr.code ? `${pr.code} — ` : ""}{pr.name}</option>
          ))}
        </Select>
      </Field>

      {/* In-progress case toggle — when on, the form gains "current step"
          and "history" so a user can register a case that's already
          underway elsewhere instead of starting one fresh. */}
      <label className="flex items-start gap-2.5 cursor-pointer rounded-[var(--radius-control)] border px-3.5 py-2.5 transition-colors"
        style={{ borderColor: isExisting ? "var(--accent)" : "var(--border)", background: isExisting ? "var(--accent-subtle)" : "var(--bg)" }}>
        <input type="checkbox" checked={isExisting} onChange={(e) => setIsExisting(e.target.checked)}
          className="mt-0.5 accent-(--accent) cursor-pointer" />
        <span>
          <span className="block text-sm font-medium text-(--text)">{t("Already in progress (track only)")}</span>
          <span className="block text-[12px] text-(--muted) mt-0.5">
            {t("The case is already underway at a police station / court. Janman is monitoring, not filing. Litigation members will see this case in their queue.")}
          </span>
        </span>
      </label>

      {isExisting && (
        <div className="space-y-4 rounded-[var(--radius-card)] border border-(--border) bg-(--bg-secondary)/40 p-4">
          <Field label={t("Current status")}>
            <Select value={caseStatus} onChange={(e) => setCaseStatus(e.target.value as "Open" | "Pending" | "Escalated")}>
              <option value="Open">{t("Open — actively progressing")}</option>
              <option value="Pending">{t("Pending — waiting on the other side")}</option>
              <option value="Escalated">{t("Escalated — needs senior intervention")}</option>
            </Select>
          </Field>
          <Field label={t("Where it is right now")}>
            <Input value={currentStep} onChange={(e) => setCurrentStep(e.target.value)} maxLength={300}
              placeholder={t("e.g. FIR filed at Patna Bypass PS, awaiting chargesheet")} />
          </Field>
          <Field label={t("Past steps / history")}>
            <Textarea value={existingNotes} onChange={(e) => setExistingNotes(e.target.value)} rows={3}
              placeholder={t("Briefly note what's already happened — incident date, FIR number, lawyer involved, hearing dates so far…")} />
          </Field>

          {/* Court-side metadata for the matter we're tracking. The internal
              Janman case number is auto-generated server-side (JMI-YYYY-NNNNN);
              these fields capture the *external* numbers that already exist on
              the FIR / court record. */}
          <div className="pt-3 border-t border-(--border)">
            <p className="text-xs font-semibold text-(--muted) uppercase tracking-wide mb-3">{t("Existing case numbers")}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label={t("FIR No. / Complaint Case No.")}>
                <Input value={firNumber} onChange={(e) => setFirNumber(e.target.value)} maxLength={120} placeholder="123/2026" />
              </Field>
              <Field label={t("Court Case / Registration No.")}>
                <Input value={courtCaseNumber} onChange={(e) => setCourtCaseNumber(e.target.value)} maxLength={120} placeholder="GR 456/2026 · ST 78/2026" />
              </Field>
              <Field label={t("Court Name")}>
                <Input value={courtName} onChange={(e) => setCourtName(e.target.value)} maxLength={200} placeholder={t("CJM Court, Patna")} />
              </Field>
              <Field label={t("Police Station")}>
                <Input value={policeStation} onChange={(e) => setPoliceStation(e.target.value)} maxLength={200} placeholder={t("Khajanchi Hat PS")} />
              </Field>
              <div className="sm:col-span-2">
                <Field label={t("Relevant Sections")}>
                  <Input value={relevantSections} onChange={(e) => setRelevantSections(e.target.value)} maxLength={300} placeholder="BNS 64, 351 r/w POCSO §6" />
                </Field>
              </div>
            </div>
            <p className="text-[12px] text-(--muted) mt-2">
              {t("All optional — fill what you have on hand. The internal Janman case number is generated automatically.")}
            </p>
          </div>
        </div>
      )}

      <div className={defaultOpen ? "pt-1" : "sticky bottom-0 -mx-4 sm:-mx-5 px-4 sm:px-5 py-3 border-t border-(--border) bg-(--surface)"}>
        <Button type="submit" full loading={submitting} disabled={!canSubmit}>{t("Create Case")}</Button>
      </div>
    </form>
  );

  if (defaultOpen) {
    return <Card padding="lg">{body}</Card>;
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} leftIcon={<Plus size={16} aria-hidden />}>{t("Create Case for Victim/Client")}</Button>
      <Drawer open={open} onClose={() => setOpen(false)} side="right" widthClass="max-w-xl" title={t("Create Case for Victim/Client")}>
        <div className="px-4 sm:px-5 pt-4">
          <div className="flex items-center justify-end mb-2">
            <Button variant="link" size="sm" onClick={clearForm}>{t("Clear form")}</Button>
          </div>
          {body}
        </div>
      </Drawer>
    </>
  );
}
