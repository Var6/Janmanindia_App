"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useT } from "@/components/i18n/LanguageProvider";
import { StatusBadge } from "@/components/ui/Badge";
import EmptyState from "@/components/ui/EmptyState";
import DataList, { type Column } from "@/components/ui/DataList";
import FilterBar, { FilterSelect } from "@/components/ui/FilterBar";
import ExportCasesButton from "@/components/shared/ExportCasesButton";
import { TONE_STYLE, toneFor } from "@/lib/status-tones";

export interface SwCaseRow {
  id: string;
  caseNumber: string;
  courtNumber: string;
  title: string;
  status: string;
  path: "criminal" | "highcourt";
  district: string;
  court: string;
  community: string;
  lawyer: string;
  hearingISO?: string;
}

const fmt = (iso?: string, long = false) =>
  iso ? new Date(iso).toLocaleDateString("en-IN", long ? { day: "numeric", month: "long", year: "numeric" } : { day: "numeric", month: "short", year: "numeric" }) : "";

/** Social worker's assigned cases — search, status filter, Excel export; table on desktop, cards on phones. */
export default function SwCasesList({ rows }: { rows: SwCaseRow[] }) {
  const t = useT();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const statuses = useMemo(() => Array.from(new Set(rows.map((r) => r.status))).filter(Boolean).sort(), [rows]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (status !== "all" && r.status !== status) return false;
      if (needle && !`${r.caseNumber} ${r.courtNumber} ${r.title} ${r.community} ${r.lawyer} ${r.district} ${r.court}`.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [rows, q, status]);

  const identity = (c: SwCaseRow) => (
    <div className="min-w-0">
      <Link href={`/socialworker/cases/${c.id}`} className="text-sm font-semibold text-(--text) hover:text-(--accent) transition-colors line-clamp-2">{c.title}</Link>
      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
        {(c.courtNumber || c.caseNumber) && (
          <span className="text-xs font-mono font-semibold px-1.5 py-0.5 rounded" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
            {c.courtNumber || c.caseNumber}
          </span>
        )}
        {c.courtNumber && c.caseNumber && (
          <span className="text-[12px] font-mono px-1.5 py-0.5 rounded" style={{ background: "var(--bg-secondary)", color: "var(--muted)" }}>{c.caseNumber}</span>
        )}
        <span className="text-xs text-(--muted)">{c.path === "criminal" ? t("Criminal") : t("High Court")}</span>
      </div>
    </div>
  );

  const lawyerCell = (c: SwCaseRow) =>
    c.lawyer ? <span className="text-xs text-(--text)">{c.lawyer}</span>
             : <span className="text-xs font-medium" style={{ color: "var(--warning-text)" }}>{t("Lawyer unassigned")}</span>;

  const columns: Column<SwCaseRow>[] = [
    { key: "case", header: t("Case"), cell: identity, className: "min-w-64" },
    { key: "community", header: t("Community"), cell: (c) => <span className="text-xs text-(--text)">{c.community || "—"}</span> },
    { key: "lawyer", header: t("Lawyer"), cell: lawyerCell },
    { key: "hearing", header: t("Next hearing"), cell: (c) => <span className="text-xs text-(--text) whitespace-nowrap">{fmt(c.hearingISO) || "—"}</span> },
    { key: "status", header: t("Status"), cell: (c) => <StatusBadge domain="case" value={c.status} /> },
  ];

  return (
    <div className="space-y-3">
      <FilterBar
        search={{ value: q, onChange: setQ, placeholder: t("Search cases…") }}
        actions={
          <ExportCasesButton
            filename="janman-sw-cases"
            headers={["Court Case No.", "JMI Number", "Title", "Status", "District", "Court", "Community", "Lawyer", "Next Hearing"]}
            rows={list.map((c) => [c.courtNumber, c.caseNumber, c.title, c.status, c.district, c.court, c.community, c.lawyer, c.hearingISO ? new Date(c.hearingISO).toLocaleDateString("en-IN") : ""])}
          />
        }
        onClear={() => setStatus("all")}
        activeCount={status === "all" ? 0 : 1}
        summary={<>{t("Showing")} {list.length} {t("of")} {rows.length}</>}
      >
        <FilterSelect label={t("Status")} value={status} onChange={setStatus} allLabel={t("All statuses")} options={statuses.map((s) => ({ value: s, label: t(s) }))} />
      </FilterBar>

      <DataList<SwCaseRow>
        rows={list}
        columns={columns}
        rowKey={(c) => c.id}
        rowHref={(c) => `/socialworker/cases/${c.id}`}
        rowAccent={(c) => TONE_STYLE[toneFor("case", c.status)].color}
        empty={<EmptyState title={rows.length === 0 ? t("No cases assigned yet.") : t("No cases match these filters.")} />}
        card={(c) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-3">
              {identity(c)}
              <StatusBadge domain="case" value={c.status} className="shrink-0" />
            </div>
            <p className="text-xs text-(--muted)">
              {c.community && <>{t("Community")}: <span className="font-medium text-(--text)">{c.community}</span> · </>}
              {t("Lawyer")}: {lawyerCell(c)}
            </p>
            {c.hearingISO && <p className="text-xs text-(--muted)">{t("Next hearing")}: <span className="text-(--text)">{fmt(c.hearingISO, true)}</span></p>}
          </div>
        )}
      />
    </div>
  );
}
