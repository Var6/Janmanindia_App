import { redirect } from "next/navigation";
import Link from "next/link";
import mongoose from "mongoose";
import { ChevronRight, FolderOpen, Scale } from "lucide-react";
import { getSessionFromCookies } from "@/lib/auth";
import { tryConnectDB } from "@/lib/mongoose";
import Case from "@/models/Case";
import NoDBBanner from "@/components/shared/NoDBBanner";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/Badge";
import { CommunityCasesTabs } from "@/components/community/SectionTabs";
import { getServerT, getServerLang } from "@/lib/i18n-server";
import { translateTitles } from "@/lib/translate-batch-server";
import { fmtDate } from "@/lib/format";

export default async function CaseTrackerPage() {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "community") redirect("/login");

  const t = await getServerT();
  const dbOk = await tryConnectDB();
  const cases = dbOk && mongoose.Types.ObjectId.isValid(session.id)
    ? await Case.find({ community: new mongoose.Types.ObjectId(session.id) }).sort({ updatedAt: -1 }).lean()
    : [];

  // Batch-translate case titles once (server-side, cached).
  const tt = await translateTitles(cases.map((c) => c.caseTitle), await getServerLang());

  return (
    <div className="space-y-6">
      {!dbOk && <NoDBBanner />}

      <CommunityCasesTabs />

      <PageHeader
        icon={<FolderOpen size={24} />}
        title={t("Case Tracker")}
        subtitle={t("Cases registered for you by Janman's social worker / lawyer team. View-only — your team handles updates.")}
      />

      {cases.length === 0 ? (
        <EmptyState
          icon={<Scale size={20} />}
          title={dbOk
            ? t("No cases registered yet — your social worker will add one when there's a matter to track.")
            : t("Connect database to see your cases.")}
        />
      ) : (
        <ul className="space-y-3">
          {cases.map((c) => {
            const lastDiary = c.caseDiary?.[c.caseDiary.length - 1];
            const docsCount = c.documents?.length ?? 0;
            const updatedAt = (c as unknown as { updatedAt?: Date }).updatedAt;
            return (
              <li key={String(c._id)}>
                <Link
                  href={`/community/case-tracker/${c._id}`}
                  className="block rounded-[var(--radius-card)] border border-(--border) bg-(--surface) p-4 sm:p-5 card-lift hover:border-(--accent) transition-colors group"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        {c.caseNumber && (
                          <span className="text-xs font-mono font-semibold px-1.5 py-0.5 rounded" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
                            {c.caseNumber}
                          </span>
                        )}
                        <span className="text-xs text-(--muted)">{c.path === "criminal" ? t("Criminal") : t("High Court")}</span>
                      </div>
                      <p className="font-semibold text-(--text) truncate group-hover:text-(--accent) transition-colors">
                        {tt(c.caseTitle)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge domain="case" value={c.status} />
                      <ChevronRight size={16} className="text-(--muted)" aria-hidden />
                    </div>
                  </div>

                  <dl className="grid grid-cols-3 gap-2 sm:gap-3">
                    <Tile label={t("Next Hearing")} value={c.nextHearingDate ? fmtDate(c.nextHearingDate) : "—"} />
                    <Tile label={t("Documents")} value={`${docsCount} ${t("files")}`} />
                    <Tile label={t("Updated")} value={updatedAt ? fmtDate(updatedAt) : "—"} />
                  </dl>

                  {lastDiary && (
                    <div className="mt-3 p-3 rounded-[var(--radius-control)] border" style={{ background: "var(--accent-subtle)", borderColor: "var(--accent-muted)" }}>
                      <p className="text-xs font-semibold text-(--muted) uppercase tracking-wide mb-1">{t("Latest diary entry")}</p>
                      <p className="text-sm text-(--text) line-clamp-2">{lastDiary.findings}</p>
                      <p className="text-xs text-(--muted) mt-1">{fmtDate(lastDiary.date, { day: "numeric", month: "short", year: "numeric" })}</p>
                    </div>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-2.5 rounded-[var(--radius-control)] border border-(--border) bg-(--bg) min-w-0">
      <dt className="text-xs text-(--muted) uppercase tracking-wide truncate">{label}</dt>
      <dd className="text-sm font-semibold text-(--text) mt-0.5 truncate">{value}</dd>
    </div>
  );
}
