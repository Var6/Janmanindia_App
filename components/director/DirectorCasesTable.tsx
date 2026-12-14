"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDown, Download, Printer } from "lucide-react";
import { useT } from "@/components/i18n/LanguageProvider";
import Button from "@/components/ui/Button";
import Badge, { StatusBadge } from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import DataList, { type Column } from "@/components/ui/DataList";
import FilterBar, { FilterSelect } from "@/components/ui/FilterBar";
import Popover from "@/components/ui/Popover";
import { useToast } from "@/components/ui/ToastProvider";
import { TONE_STYLE, toneFor } from "@/lib/status-tones";
import { downloadCsv } from "@/lib/csv";

export interface CaseRow {
  id: string;
  caseNumber: string;
  /** Court-assigned case / registration number (e.g. "GR 967/26"). The number
   *  the COURT gives — distinct from our internal JMI tracker number. */
  courtNumber: string;
  title: string;
  currentStep?: string;
  path: "criminal" | "highcourt";
  status: string;
  district: string;   // "where the case was filed"
  court: string;
  community: string;
  /** Lead advocate name (litigationMembers[0]) — kept for sort/back-compat. */
  lawyer: string;
  /** Every assigned advocate's id (lead + shared). */
  lawyerIds: string[];
  /** Every assigned advocate's name, for the filter + display. */
  lawyers: string[];
  isExisting: boolean;
  /** Most recent past hearing (ISO) and the upcoming hearing (ISO). */
  lastHearingISO?: string;
  nextHearingISO?: string;
}

const fmtDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

type SortKey = "recent" | "number" | "title" | "place" | "lawyer" | "hearing";

/** Rows rendered per "Load next" click. Filters, sort and exports always
 *  operate on the full filtered set — only rendering is batched. */
const BATCH = 150;

export default function DirectorCasesTable({ cases, advocates }: { cases: CaseRow[]; advocates?: { id: string; name: string }[] }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [q, setQ] = useState("");
  // Status is URL-synced (`?status=Open`) so the summary tiles above can deep-link into the list.
  const status = searchParams.get("status") ?? "all";
  const [place, setPlace] = useState("all");
  const [court, setCourt] = useState("all");
  const [lawyer, setLawyer] = useState("all");
  const [sort, setSort] = useState<SortKey>("lawyer");
  const [shown, setShown] = useState(BATCH);   // how many rows to render (display batching)
  const [saving, setSaving] = useState<string | null>(null);
  const [openPicker, setOpenPicker] = useState<string | null>(null);
  // Optimistic per-case assignment overrides so a tick/untick shows instantly.
  const [override, setOverride] = useState<Record<string, string[]>>({});

  function setStatus(next: string) {
    const sp = new URLSearchParams(searchParams.toString());
    if (next === "all") sp.delete("status"); else sp.set("status", next);
    router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false });
  }

  const assignedFor = (c: CaseRow) => override[c.id] ?? c.lawyerIds;

  async function setAdvocates(caseId: string, ids: string[]) {
    setOverride((o) => ({ ...o, [caseId]: ids }));   // optimistic
    setSaving(caseId);
    try {
      const res = await fetch(`/api/cases/${caseId}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ setLitigationMembers: ids }),
      });
      if (res.ok) router.refresh();
      else {
        const d = await res.json().catch(() => ({}));
        toast(d.error ?? t("Failed."), "error");
        setOverride((o) => { const n = { ...o }; delete n[caseId]; return n; }); // roll back
      }
    } finally { setSaving(null); }
  }

  // Distinct values present in the data (for the dropdowns).
  const statuses = useMemo(
    () => Array.from(new Set(cases.map((c) => c.status))).filter(Boolean).sort(),
    [cases]
  );
  const places = useMemo(
    () => Array.from(new Set(cases.map((c) => c.district).filter((d) => d && d !== "—"))).sort(),
    [cases]
  );
  const lawyers = useMemo(
    () => Array.from(new Set(cases.flatMap((c) => c.lawyers).filter(Boolean))).sort(),
    [cases]
  );
  const courts = useMemo(
    () => Array.from(new Set(cases.map((c) => c.court).filter((c) => c && c !== "—"))).sort(),
    [cases]
  );

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let rows = cases.filter((c) => {
      if (status !== "all" && c.status !== status) return false;
      if (place !== "all" && c.district !== place) return false;
      if (court !== "all" && c.court !== court) return false;
      if (lawyer !== "all" && !c.lawyers.includes(lawyer)) return false;
      if (needle) {
        const hay = `${c.caseNumber} ${c.courtNumber} ${c.title} ${c.community} ${c.lawyers.join(" ")} ${c.court} ${c.district}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    rows = [...rows].sort((a, b) => {
      if (sort === "number") return a.caseNumber.localeCompare(b.caseNumber);
      if (sort === "title") return a.title.localeCompare(b.title);
      if (sort === "place") return (a.district || "").localeCompare(b.district || "");
      if (sort === "lawyer") return (a.lawyer || "~").localeCompare(b.lawyer || "~"); // unassigned last
      if (sort === "hearing") {
        const av = a.nextHearingISO ? new Date(a.nextHearingISO).getTime() : Infinity;
        const bv = b.nextHearingISO ? new Date(b.nextHearingISO).getTime() : Infinity;
        return av - bv;
      }
      return 0; // "recent" — keep the server's updatedAt order
    });
    return rows;
  }, [cases, q, status, place, court, lawyer, sort]);

  const visible = filtered.slice(0, shown);
  const activeFilters = [status, place, court, lawyer].filter((v) => v !== "all").length;

  // ── Exports ─────────────────────────────────────────────────────────
  function exportCsv() {
    const headers = ["JMI Number", "Court Case No.", "Title", "Type", "Status", "Place (District)", "Court", "Lawyer", "Community", "Last Hearing", "Next Hearing"];
    downloadCsv(`janman-cases-${filtered.length}`, headers, filtered.map((c) =>
      [c.caseNumber, c.courtNumber, c.title, c.path === "criminal" ? "Criminal" : "High Court", c.status, c.district, c.court, c.lawyer, c.community, fmtDate(c.lastHearingISO), fmtDate(c.nextHearingISO)]
    ));
  }

  function exportPdf() {
    const w = window.open("", "_blank", "width=1000,height=700");
    if (!w) return;
    const esc = (v: string) => String(v ?? "").replace(/[&<>]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[m]!));
    const byStatus = filtered.reduce<Record<string, number>>((acc, c) => { acc[c.status] = (acc[c.status] ?? 0) + 1; return acc; }, {});
    const summary = Object.entries(byStatus).map(([s, n]) => `${esc(s)}: ${n}`).join(" &nbsp;·&nbsp; ");
    const rows = filtered.map((c) => `
      <tr>
        <td style="font-family:monospace">${esc(c.caseNumber)}</td>
        <td style="font-family:monospace">${esc(c.courtNumber || "—")}</td>
        <td>${esc(c.title)}</td>
        <td>${c.path === "criminal" ? "Criminal" : "High Court"}</td>
        <td>${esc(c.status)}</td>
        <td>${esc(c.district)}</td>
        <td>${esc(c.lawyer)}</td>
      </tr>`).join("");
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Janman — Cases</title>
      <style>
        body{font-family:system-ui,Arial,sans-serif;margin:32px;color:#111}
        h1{font-size:18px;margin:0 0 2px} .sub{color:#555;font-size:12px;margin:0 0 16px}
        table{width:100%;border-collapse:collapse;font-size:12px}
        th,td{border:1px solid #ddd;padding:6px 8px;text-align:left;vertical-align:top}
        th{background:#f3f4f6;text-transform:uppercase;font-size:10px;letter-spacing:.04em}
        tr:nth-child(even) td{background:#fafafa}
      </style></head><body>
      <h1>Janman Legal Aid — Cases</h1>
      <p class="sub">${filtered.length} case(s) &nbsp;·&nbsp; ${summary} &nbsp;·&nbsp; Generated ${new Date().toLocaleString("en-IN")}</p>
      <table><thead><tr><th>JMI No.</th><th>Court Case No.</th><th>Title</th><th>Type</th><th>Status</th><th>Place</th><th>Lawyer</th></tr></thead>
      <tbody>${rows}</tbody></table>
      <script>window.onload=function(){window.print();}</script>
      </body></html>`);
    w.document.close();
  }

  // ── Cells shared by the table and the mobile card ───────────────────
  const identity = (c: CaseRow) => (
    <div className="min-w-0">
      <Link href={`/director/cases/${c.id}`} className="text-sm font-semibold text-(--text) hover:text-(--accent) transition-colors line-clamp-2">
        {c.title}
      </Link>
      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
        {/* Court-assigned number is the primary identifier; the internal JMI
            tracker number is shown muted alongside. */}
        <span className="text-xs font-mono font-semibold px-1.5 py-0.5 rounded"
          title={c.courtNumber ? t("Court case number") : undefined}
          style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
          {c.courtNumber || c.caseNumber || "—"}
        </span>
        {c.courtNumber && c.caseNumber && (
          <span className="text-[12px] font-mono px-1.5 py-0.5 rounded" title="Janman tracker no."
            style={{ background: "var(--bg-secondary)", color: "var(--muted)" }}>
            {c.caseNumber}
          </span>
        )}
        {c.isExisting && <Badge tone="warning">{t("Existing")}</Badge>}
      </div>
      {c.currentStep && <p className="text-[12px] text-(--muted) italic mt-0.5 line-clamp-1">{c.currentStep}</p>}
    </div>
  );

  const hearings = (c: CaseRow) => (
    <div className="text-xs space-y-0.5">
      {c.nextHearingISO
        ? <p className="font-semibold" style={{ color: "var(--accent)" }}>{fmtDate(c.nextHearingISO)}</p>
        : <p className="text-(--muted)">—</p>}
      {c.lastHearingISO && <p className="text-(--muted)">{t("Last")}: {fmtDate(c.lastHearingISO)}</p>}
    </div>
  );

  const advocateCell = (c: CaseRow) =>
    advocates && advocates.length > 0 ? (
      <AdvocatePicker
        advocates={advocates}
        value={assignedFor(c)}
        open={openPicker === c.id}
        saving={saving === c.id}
        onToggleOpen={() => setOpenPicker((p) => (p === c.id ? null : c.id))}
        onClose={() => setOpenPicker(null)}
        onChange={(ids) => setAdvocates(c.id, ids)}
      />
    ) : (
      <span className="text-xs text-(--text)">{c.lawyers.join(", ") || <span className="text-(--muted) italic">{t("Unassigned")}</span>}</span>
    );

  const actions = (c: CaseRow) => (
    <div className="flex items-center gap-1">
      <Button href={`/director/cases/${c.id}`} size="sm" variant="secondary">{t("View")}</Button>
      <Button href={`/director/assign?caseId=${c.id}`} size="sm" variant="ghost">{t("Reassign")}</Button>
    </div>
  );

  const columns: Column<CaseRow>[] = [
    { key: "case", header: t("Case"), cell: identity, className: "min-w-64" },
    { key: "where", header: t("Place / Court"), cell: (c) => (
      <div className="text-xs">
        <p className="text-(--text)">{c.district !== "—" ? c.district : "—"}</p>
        {c.court && <p className="text-(--muted) line-clamp-1">{c.court}</p>}
        <p className="text-(--muted)">{c.path === "criminal" ? t("Criminal") : t("HC")}{c.community ? ` · ${c.community}` : ""}</p>
      </div>
    ) },
    { key: "hearing", header: t("Next hearing"), cell: hearings, className: "whitespace-nowrap" },
    { key: "lawyer", header: t("Advocates"), cell: advocateCell },
    { key: "status", header: t("Status"), cell: (c) => <StatusBadge domain="case" value={c.status} /> },
    { key: "actions", header: <span className="sr-only">{t("Actions")}</span>, cell: actions, align: "right", className: "whitespace-nowrap" },
  ];

  return (
    <div className="space-y-3">
      <FilterBar
        search={{ value: q, onChange: setQ, placeholder: t("Search cases…") }}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={exportCsv} leftIcon={<Download size={14} aria-hidden />} disabled={filtered.length === 0}>{t("Excel")}</Button>
            <Button variant="outline" size="sm" onClick={exportPdf} leftIcon={<Printer size={14} aria-hidden />} disabled={filtered.length === 0}>{t("PDF")}</Button>
          </>
        }
        onClear={() => { setLawyer("all"); setPlace("all"); setCourt("all"); setStatus("all"); }}
        activeCount={activeFilters}
        summary={<>{t("Showing")} {Math.min(shown, filtered.length)} {t("of")} {filtered.length}{filtered.length !== cases.length && <> · {t("filtered from")} {cases.length}</>}</>}
      >
        <FilterSelect label={t("Advocate")} value={lawyer} onChange={setLawyer} allLabel={t("All advocates")} options={lawyers} />
        <FilterSelect label={t("District")} value={place} onChange={setPlace} allLabel={t("All districts")} options={places} />
        <FilterSelect label={t("Court")} value={court} onChange={setCourt} allLabel={t("All courts")} options={courts} className="min-w-44" />
        <FilterSelect label={t("Status")} value={status} onChange={setStatus} allLabel={t("All statuses")} options={statuses.map((s) => ({ value: s, label: t(s) }))} />
        <FilterSelect label={t("Sort by")} value={sort} onChange={(v) => setSort(v as SortKey)} className="ml-auto" options={[
          { value: "lawyer",  label: t("Advocate") },
          { value: "recent",  label: t("Recent") },
          { value: "hearing", label: t("Next hearing") },
          { value: "number",  label: t("Case number") },
          { value: "title",   label: t("Title") },
          { value: "place",   label: t("District") },
        ]} />
      </FilterBar>

      <DataList<CaseRow>
        rows={visible}
        columns={columns}
        rowKey={(c) => c.id}
        rowAccent={(c) => TONE_STYLE[toneFor("case", c.status)].color}
        empty={<EmptyState title={t("No cases match these filters.")} />}
        card={(c) => (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              {identity(c)}
              <StatusBadge domain="case" value={c.status} className="shrink-0" />
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
              <div><dt className="text-(--muted)">{t("District")}</dt><dd className="text-(--text)">{c.district}</dd></div>
              <div><dt className="text-(--muted)">{t("Next hearing")}</dt><dd>{hearings(c)}</dd></div>
              {c.court && <div className="col-span-2"><dt className="text-(--muted)">{t("Court")}</dt><dd className="text-(--text)">{c.court}</dd></div>}
              {c.community && <div className="col-span-2"><dt className="text-(--muted)">{t("Victim/Client")}</dt><dd className="text-(--text)">{c.community}</dd></div>}
              <div className="col-span-2"><dt className="text-(--muted) mb-1">{t("Advocates")}</dt><dd>{advocateCell(c)}</dd></div>
            </dl>
            {actions(c)}
          </div>
        )}
      />

      {filtered.length > shown && (
        <div className="text-center">
          <Button variant="outline" onClick={() => setShown((s) => s + BATCH)}>
            {t("Load next")} {Math.min(BATCH, filtered.length - shown)} {t("of")} {filtered.length - shown} {t("remaining")}
          </Button>
        </div>
      )}
    </div>
  );
}

/** Multi-select advocate picker — a button + checkbox popover. Ticking assigns
 *  a lawyer to the case, unticking removes them. The whole set is saved in one
 *  call, and everyone ticked can see the case in their own list. The panel is
 *  portal-rendered so it is never clipped by the table. */
function AdvocatePicker({ advocates, value, open, saving, onToggleOpen, onClose, onChange }: {
  advocates: { id: string; name: string }[];
  value: string[];
  open: boolean;
  saving: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  onChange: (ids: string[]) => void;
}) {
  const t = useT();
  const anchor = useRef<HTMLButtonElement>(null);
  const [filter, setFilter] = useState("");
  const nameById = useMemo(() => new Map(advocates.map((a) => [a.id, a.name])), [advocates]);
  const names = value.map((id) => nameById.get(id)).filter(Boolean) as string[];
  const label = names.length === 0
    ? t("Unassigned")
    : names.length <= 2 ? names.join(", ") : `${names.length} ${t("advocates")}`;
  const shown = useMemo(() => {
    const n = filter.trim().toLowerCase();
    return n ? advocates.filter((a) => a.name.toLowerCase().includes(n)) : advocates;
  }, [advocates, filter]);

  function toggle(id: string) {
    onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  }

  return (
    <>
      <button ref={anchor} type="button" onClick={() => { if (open) setFilter(""); onToggleOpen(); }} disabled={saving}
        aria-haspopup="dialog" aria-expanded={open}
        className="h-8 px-2.5 rounded-[var(--radius-control)] border border-(--border) bg-(--bg) text-xs w-full md:w-44 flex items-center justify-between gap-1 disabled:opacity-50 hover:border-(--accent) transition-colors"
        style={{ color: names.length ? "var(--text)" : "var(--muted)" }}
        title={t("Assign advocates")}>
        <span className="truncate">{saving ? t("Saving…") : label}</span>
        <ChevronDown size={14} aria-hidden className="text-(--muted) shrink-0" />
      </button>
      <Popover anchorRef={anchor} open={open} onClose={() => { setFilter(""); onClose(); }} align="end" widthClass="w-64" title={t("Assign advocates")}>
        {advocates.length > 8 && (
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t("Filter…")} autoFocus
            className="w-full mb-1 px-2.5 py-1.5 text-xs rounded-lg border border-(--border) bg-(--bg) text-(--text) focus:outline-none focus:border-(--accent)" />
        )}
        {shown.length === 0 ? (
          <p className="px-2.5 py-2 text-xs text-(--muted)">{t("No advocates")}</p>
        ) : shown.map((a) => (
          <label key={a.id} className="flex items-center gap-2 px-2.5 py-2 rounded-lg cursor-pointer text-sm sm:text-xs hover:bg-(--bg-secondary) text-(--text)">
            <input type="checkbox" checked={value.includes(a.id)} onChange={() => toggle(a.id)} className="accent-(--accent)" />
            <span className="truncate">{a.name}</span>
          </label>
        ))}
      </Popover>
    </>
  );
}
