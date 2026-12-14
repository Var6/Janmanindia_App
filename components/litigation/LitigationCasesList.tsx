"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Download, Lock } from "lucide-react";
import { useT } from "@/components/i18n/LanguageProvider";
import Button from "@/components/ui/Button";
import Badge, { StatusBadge } from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import Tabs from "@/components/ui/Tabs";
import DataList, { type Column } from "@/components/ui/DataList";
import FilterBar, { FilterSelect } from "@/components/ui/FilterBar";
import { TONE_STYLE, toneFor } from "@/lib/status-tones";
import { downloadCsv } from "@/lib/csv";

export interface LitCaseRow {
  id: string;
  caseNumber: string;
  /** Court-assigned case / registration number (the number the COURT gives). */
  courtNumber: string;
  title: string;
  status: string;
  courtLabel: string;
  community: string;
  sw: string;
  place: string;       // where filed (district / court / state)
  hearingISO?: string;
  docs: number;
  diary: number;
  isPrivate?: boolean;
}

type SortKey = "hearing" | "recent" | "number" | "title" | "place";

/**
 * The lawyer's own case list: Active / Closed segmented tabs (URL-synced
 * `?status=closed`), search + place/status filters, sort and Excel export.
 * Renders as a table on desktop and stacked cards on phones.
 */
export default function LitigationCasesList({ active, closed }: { active: LitCaseRow[]; closed: LitCaseRow[] }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const view = searchParams.get("status") === "closed" ? "closed" : "active";
  const rows = view === "closed" ? closed : active;

  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [place, setPlace] = useState("all");
  const [sort, setSort] = useState<SortKey>("hearing");
  // Seeded once per mount so "days to hearing" is identical between the server
  // render and client hydration (Date.now() in render caused mismatches).
  const [now] = useState(() => Date.now());

  function setView(v: string) {
    const sp = new URLSearchParams(searchParams.toString());
    if (v === "closed") sp.set("status", "closed"); else sp.delete("status");
    router.replace(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false });
    setStatus("all");
  }

  const statuses = useMemo(() => Array.from(new Set(rows.map((r) => r.status))).filter(Boolean).sort(), [rows]);
  const places = useMemo(() => Array.from(new Set(rows.map((r) => r.place).filter((p) => p && p !== "—"))).sort(), [rows]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const out = rows.filter((r) => {
      if (status !== "all" && r.status !== status) return false;
      if (place !== "all" && r.place !== place) return false;
      if (needle && !`${r.caseNumber} ${r.courtNumber} ${r.title} ${r.community} ${r.sw} ${r.place} ${r.courtLabel}`.toLowerCase().includes(needle)) return false;
      return true;
    });
    return [...out].sort((a, b) => {
      if (sort === "number") return a.caseNumber.localeCompare(b.caseNumber);
      if (sort === "title") return a.title.localeCompare(b.title);
      if (sort === "place") return (a.place || "").localeCompare(b.place || "");
      if (sort === "hearing") {
        const av = a.hearingISO ? new Date(a.hearingISO).getTime() : Infinity;
        const bv = b.hearingISO ? new Date(b.hearingISO).getTime() : Infinity;
        return av - bv;
      }
      return 0; // recent — keep server order
    });
  }, [rows, q, status, place, sort]);

  function exportCsv() {
    const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-IN") : "");
    const headers = ["Court Case No.", "JMI Number", "Title", "Status", "Court", "Place", "Community", "Social Worker", "Next Hearing"];
    downloadCsv(`janman-cases-${list.length}`, headers, list.map((c) =>
      [c.courtNumber, c.caseNumber, c.title, c.status, c.courtLabel, c.place, c.community, c.sw, fmt(c.hearingISO)]
    ));
  }

  const hearingInfo = (c: LitCaseRow) => {
    const d = c.hearingISO ? new Date(c.hearingISO) : null;
    const days = d ? Math.ceil((d.getTime() - now) / 86400000) : null;
    if (!d) return <span className="text-xs text-(--muted)">{t("No hearing date set")}</span>;
    const urgent = days !== null && days <= 3;
    return (
      <span className="text-xs font-semibold" style={{ color: urgent ? "var(--error-text)" : "var(--text)" }}>
        {d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
        {days !== null && days >= 0 && <span className="font-normal text-(--muted)"> ({days}d)</span>}
      </span>
    );
  };

  const identity = (c: LitCaseRow) => (
    <div className="min-w-0">
      <Link href={`/litigation/cases/${c.id}`} className="text-sm font-semibold text-(--text) hover:text-(--accent) transition-colors line-clamp-2">{c.title}</Link>
      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
        {/* Court-assigned number is primary; JMI tracker shown muted. */}
        {(c.courtNumber || c.caseNumber) && (
          <span className="text-xs font-mono font-semibold px-1.5 py-0.5 rounded"
            title={c.courtNumber ? t("Court case number") : undefined}
            style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
            {c.courtNumber || c.caseNumber}
          </span>
        )}
        {c.courtNumber && c.caseNumber && (
          <span className="text-[12px] font-mono px-1.5 py-0.5 rounded" title="Janman tracker no."
            style={{ background: "var(--bg-secondary)", color: "var(--muted)" }}>
            {c.caseNumber}
          </span>
        )}
        {c.isPrivate && <Badge tone="accent" className="uppercase"><Lock size={11} aria-hidden />{t("Private")}</Badge>}
      </div>
    </div>
  );

  const columns: Column<LitCaseRow>[] = [
    { key: "case", header: t("Case"), cell: identity, className: "min-w-64" },
    { key: "court", header: t("Court / Place"), cell: (c) => (
      <div className="text-xs">
        <p className="text-(--text)">{c.courtLabel}</p>
        {c.place && c.place !== "—" && <p className="text-(--muted)">{c.place}</p>}
      </div>
    ) },
    { key: "people", header: t("Victim/Client · SW"), cell: (c) => (
      <div className="text-xs">
        <p className="text-(--text)">{c.community || "—"}</p>
        <p className="text-(--muted)">{c.sw || "—"}</p>
      </div>
    ) },
    { key: "hearing", header: t("Next hearing"), cell: hearingInfo, className: "whitespace-nowrap" },
    { key: "records", header: t("Records"), cell: (c) => <span className="text-xs text-(--muted) whitespace-nowrap">{c.docs} {t("doc(s)")} · {c.diary} {t("diary")}</span> },
    { key: "status", header: t("Status"), cell: (c) => <StatusBadge domain="case" value={c.status} /> },
  ];

  const activeFilters = [status, place].filter((v) => v !== "all").length;

  return (
    <div className="space-y-3">
      <Tabs ariaLabel={t("Case list")} value={view} onChange={setView} items={[
        { id: "active", label: t("Active"), count: active.length },
        { id: "closed", label: t("Closed"), count: closed.length },
      ]} />

      <FilterBar
        search={{ value: q, onChange: setQ, placeholder: t("Search cases…") }}
        actions={<Button variant="outline" size="sm" onClick={exportCsv} leftIcon={<Download size={14} aria-hidden />} disabled={list.length === 0} title={t("Export to Excel")}>{t("Excel")}</Button>}
        onClear={() => { setStatus("all"); setPlace("all"); }}
        activeCount={activeFilters}
        summary={<>{t("Showing")} {list.length} {t("of")} {rows.length}</>}
      >
        <FilterSelect label={t("Status")} value={status} onChange={setStatus} allLabel={t("All statuses")} options={statuses.map((s) => ({ value: s, label: t(s) }))} />
        <FilterSelect label={t("Place filed")} value={place} onChange={setPlace} allLabel={t("All places")} options={places} />
        <FilterSelect label={t("Sort by")} value={sort} onChange={(v) => setSort(v as SortKey)} className="ml-auto" options={[
          { value: "hearing", label: t("Next hearing") },
          { value: "recent",  label: t("Recent") },
          { value: "number",  label: t("Case number") },
          { value: "title",   label: t("Title") },
          { value: "place",   label: t("Place filed") },
        ]} />
      </FilterBar>

      <DataList<LitCaseRow>
        rows={list}
        columns={columns}
        rowKey={(c) => c.id}
        rowHref={(c) => `/litigation/cases/${c.id}`}
        rowAccent={(c) => TONE_STYLE[toneFor("case", c.status)].color}
        empty={<EmptyState title={rows.length === 0 ? (view === "closed" ? t("No closed cases yet.") : t("No active cases assigned.")) : t("No cases match these filters.")} />}
        card={(c) => (
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              {identity(c)}
              <StatusBadge domain="case" value={c.status} className="shrink-0" />
            </div>
            <p className="text-xs text-(--muted)">{c.courtLabel}{c.place && c.place !== "—" ? ` · ${c.place}` : ""}</p>
            <p className="text-xs text-(--muted)">{t("Victim/Client")}: <span className="text-(--text)">{c.community || "—"}</span> · {t("SW")}: <span className="text-(--text)">{c.sw || "—"}</span></p>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span>{t("Next hearing")}: {hearingInfo(c)}</span>
              <span className="text-(--muted) shrink-0">{c.docs} {t("doc(s)")} · {c.diary} {t("diary")}</span>
            </div>
          </div>
        )}
      />
    </div>
  );
}
