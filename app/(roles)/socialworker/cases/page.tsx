import { Suspense } from "react";
import { redirect } from "next/navigation";
import mongoose from "mongoose";
import { BadgeCheck, Scale } from "lucide-react";
import { getSessionFromCookies } from "@/lib/auth";
import { tryConnectDB } from "@/lib/mongoose";
import Case from "@/models/Case";
import User from "@/models/User";
import NoDBBanner from "@/components/shared/NoDBBanner";
import CreateCaseForm from "@/components/shared/CreateCaseForm";
import CreateClientButton from "@/components/shared/CreateClientButton";
import PageHeader from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import Section from "@/components/ui/Section";
import { Card } from "@/components/ui/Card";
import { SkeletonTable } from "@/components/ui/Skeleton";
import SwCasesList, { type SwCaseRow } from "@/components/socialworker/SwCasesList";
import { getServerT, getServerLang } from "@/lib/i18n-server";
import { translateTitles } from "@/lib/translate-batch-server";

export default async function SWCasesPage() {
  const session = await getSessionFromCookies();
  if (!session || (session.role !== "socialworker" && session.role !== "superadmin")) redirect("/login");

  const t = await getServerT();
  const dbOk = await tryConnectDB();
  const cases = dbOk && mongoose.Types.ObjectId.isValid(session.id)
    ? await Case.find({
        $or: [
          { socialWorker: new mongoose.Types.ObjectId(session.id) },
          { createdBy:    new mongoose.Types.ObjectId(session.id) },
        ],
        isPrivate: { $ne: true },
      })
        .populate("community", "name email")
        .populate("litigationMember", "name")
        .sort({ updatedAt: -1 })
        .lean()
    : [];

  const pendingVerifications = dbOk
    ? await User.find({ role: "community", "communityProfile.verificationStatus": "pending" })
        .select("name email communityProfile")
        .lean()
    : [];

  // Batch-translate case titles once (server-side, cached).
  const tt = await translateTitles(cases.map((c) => c.caseTitle), await getServerLang());

  const rows: SwCaseRow[] = cases.map((c) => ({
    id: String(c._id),
    caseNumber: c.caseNumber ?? "",
    courtNumber: c.courtCaseNumber ?? "",
    title: tt(c.caseTitle),
    status: c.status,
    path: c.path,
    district: c.district ?? "",
    court: c.courtName ?? "",
    community: (c.community as unknown as { name?: string } | null)?.name ?? "",
    lawyer: (c.litigationMember as unknown as { name?: string } | null)?.name ?? "",
    hearingISO: c.nextHearingDate ? new Date(c.nextHearingDate).toISOString() : undefined,
  }));

  return (
    <div className="space-y-6">
      {!dbOk && <NoDBBanner />}

      <PageHeader icon={<Scale size={24} />} title={t("Cases")}
        subtitle={t("Assigned cases, ID verifications, and case creation.")}>
        <CreateClientButton />
        <CreateCaseForm detailHrefBase="/socialworker/cases" />
      </PageHeader>

      {/* ID verification queue — the same two POST forms per member as before. */}
      {pendingVerifications.length > 0 && (
        <Section title={t("ID Verification Queue")}
          badge={<span className="rounded-full px-1.5 text-[11px] leading-4 font-bold" style={{ background: "var(--warning-bg)", color: "var(--warning-text)" }}>{pendingVerifications.length}</span>}>
          <Card padding="none" className="overflow-hidden">
            <ul className="divide-y divide-(--border)">
              {pendingVerifications.map((u) => (
                <li key={String(u._id)} className="px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 flex items-start gap-3">
                    <span className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: "var(--warning-bg)", color: "var(--warning-text)" }}>
                      <BadgeCheck size={16} aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-(--text) truncate">{u.name}</p>
                      <p className="text-xs text-(--muted) truncate">{u.email}{u.communityProfile?.govtIdType ? ` · ${u.communityProfile.govtIdType}` : ""}</p>
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <form method="POST" action="/api/users/verify-id">
                      <input type="hidden" name="userId" value={String(u._id)} />
                      <input type="hidden" name="status" value="verified" />
                      <Button type="submit" size="sm">{t("Verify")}</Button>
                    </form>
                    <form method="POST" action="/api/users/verify-id">
                      <input type="hidden" name="userId" value={String(u._id)} />
                      <input type="hidden" name="status" value="rejected" />
                      <Button type="submit" size="sm" variant="dangerSoft">{t("Reject")}</Button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </Section>
      )}

      <Section title={t("Assigned Cases")}
        badge={<span className="rounded-full px-1.5 text-[11px] leading-4 font-bold" style={{ background: "var(--bg-secondary)", color: "var(--muted)" }}>{cases.length}</span>}>
        {!dbOk ? (
          <p className="text-sm text-(--muted)">{t("Connect database to see cases.")}</p>
        ) : (
          <Suspense fallback={<SkeletonTable rows={5} />}>
            <SwCasesList rows={rows} />
          </Suspense>
        )}
      </Section>
    </div>
  );
}
