import { redirect } from "next/navigation";
import Link from "next/link";
import mongoose from "mongoose";
import { Calendar, CircleUserRound, Clock, FilePlus2, FileText, Flame, HeartHandshake, Mic, Search, Shield, ShieldCheck, Target, Upload, Users } from "lucide-react";
import { getSessionFromCookies } from "@/lib/auth";
import { tryConnectDB } from "@/lib/mongoose";
import User from "@/models/User";
import Case from "@/models/Case";
import SosAlert from "@/models/SosAlert";
import VoiceMessage from "@/models/VoiceMessage";
import Activity from "@/models/Activity";
import NoDBBanner from "@/components/shared/NoDBBanner";
import TodoWidget from "@/components/activities/TodoWidget";
import QueriesBox from "@/components/shared/QueriesBox";
import ActivityAssignmentBanner from "@/components/shared/ActivityAssignmentBanner";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import Button from "@/components/ui/Button";
import Badge, { StatusBadge } from "@/components/ui/Badge";
import StatGrid from "@/components/dashboard/StatGrid";
import DashboardGrid from "@/components/dashboard/DashboardGrid";
import QueueCard, { QueueRow } from "@/components/dashboard/QueueCard";
import QuickActions from "@/components/dashboard/QuickActions";
import { getServerT } from "@/lib/i18n-server";
import { fmtDate } from "@/lib/format";

export default async function SocialWorkerDashboard() {
  const session = await getSessionFromCookies();
  if (!session || (session.role !== "socialworker" && session.role !== "superadmin")) redirect("/login");
  const t = await getServerT();

  const dbOk = await tryConnectDB();
  const now = new Date();

  type SwLean = { socialWorkerProfile?: { openTickets?: number; resolvedTickets?: number; avgResolutionTimeDays?: number; slaBreaches?: number } } | null;
  type MemberLean = { _id: unknown; name?: string; email?: string; communityProfile?: { govtIdType?: string; govtIdUrl?: string } };
  type SosLean = { _id: unknown; description: string; location?: string; createdAt?: Date; stage?: string; status: string };
  type CaseLean = { _id: unknown; caseTitle: string; caseNumber: string; path?: string; status: string };
  let sw: SwLean = null;
  let pendingVerifications: MemberLean[] = [];
  let openSos: SosLean[] = [];
  let activeCases: CaseLean[] = [];
  let voiceNew = 0, plvRequested = 0, overdue = 0;

  if (dbOk && mongoose.Types.ObjectId.isValid(session.id)) {
    const swId = new mongoose.Types.ObjectId(session.id);
    const mine = { $or: [{ assignee: swId }, { coAssignees: swId }] };
    [sw, pendingVerifications, openSos, activeCases, voiceNew, plvRequested, overdue] = await Promise.all([
      User.findById(swId).lean(),
      User.find({ role: "community", "communityProfile.verificationStatus": "pending" }).limit(10).lean(),
      // SW-tier SOS queue: the /api/sos social-worker literal PLUS stage "plv"
      // alerts, which that route currently drops (plan B-4) — nothing waits unseen.
      SosAlert.find({
        status: { $in: ["open", "escalated"] },
        $or: [{ stage: "plv" }, { stage: "socialworker" }, { stage: { $exists: false } }, { stage: null }],
      }).sort({ createdAt: -1 }).limit(10).lean(),
      Case.find({ socialWorker: swId, status: "Open" }).limit(10).lean(),
      VoiceMessage.countDocuments({ status: "new" }),                                              // /socialworker/voice-messages
      User.countDocuments({ role: "community", "communityProfile.plvStatus": "requested" }),      // /socialworker/plv-requests
      Activity.countDocuments({ ...mine, status: { $in: ["planned", "in_progress"] }, dueDate: { $lt: now } }), // TodoWidget's overdue literal
    ]);
  }

  const profile = sw?.socialWorkerProfile;
  const sla = profile?.slaBreaches ?? 0;
  const sosStage = (a: { stage?: string; status: string }) => a.stage === "plv" ? { tone: "warning" as const, label: "With PLV" } : a.status === "escalated" ? { tone: "error" as const, label: "Escalated" } : { tone: "info" as const, label: "With Social Worker" };

  return (
    <div className="space-y-6">
      {!dbOk && <NoDBBanner />}

      <PageHeader icon={<HeartHandshake size={24} />} title={t("Social Worker Dashboard")} subtitle={`${t("Welcome back")}, ${session.name}`}>
        <Button variant="outline" href="/reports" leftIcon={<FileText size={16} />}>{t("Reports")}</Button>
        <Button href="/cases/new" leftIcon={<FilePlus2 size={16} />}>{t("New Case")}</Button>
      </PageHeader>

      <ActivityAssignmentBanner currentUserId={session.id} />

      <section aria-labelledby="awaiting-you">
        <h2 id="awaiting-you" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("Awaiting you")}</h2>
        <StatGrid cols={5}>
          <StatCard label={t("Verifications")} value={pendingVerifications.length} icon={<ShieldCheck size={18} />} tone="warning" highlight={pendingVerifications.length > 0} href="/socialworker#verifications" />
          <StatCard label={t("SOS queue")} value={openSos.length} icon={<Flame size={18} />} tone="error" highlight={openSos.length > 0} href="/socialworker/escalate" />
          <StatCard label={t("Voice messages")} value={voiceNew} icon={<Mic size={18} />} tone="info" highlight={voiceNew > 0} href="/socialworker/voice-messages" />
          <StatCard label={t("PLV requests")} value={plvRequested} icon={<Users size={18} />} tone="info" highlight={plvRequested > 0} href="/socialworker/plv-requests" />
          <StatCard label={t("Overdue tasks")} value={overdue} icon={<Clock size={18} />} tone="error" highlight={overdue > 0} href="/activities" />
        </StatGrid>
      </section>

      <DashboardGrid
        main={
          <>
            <QueueCard id="verifications" title="ID Verification Queue" count={pendingVerifications.length} tone="warning"
              empty={{ title: dbOk ? "No pending verifications." : "Connect database to see queue.", icon: <ShieldCheck size={18} /> }}>
              {pendingVerifications.slice(0, 5).map((u) => (
                <QueueRow key={String(u._id)}
                  leading={
                    <span className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: "var(--accent-muted)", color: "var(--sidebar-active-text)" }}>
                      {u.name?.charAt(0).toUpperCase()}
                    </span>
                  }
                  title={<Link href={`/socialworker/community/${String(u._id)}`} className="hover:underline underline-offset-2">{u.name}</Link>}
                  meta={`${u.communityProfile?.govtIdType ?? "—"} · ${u.email}`}
                  trailing={
                    <>
                      {u.communityProfile?.govtIdUrl && (
                        <a href={u.communityProfile.govtIdUrl} target="_blank" rel="noopener noreferrer"
                          className="text-xs font-semibold px-2.5 h-8 inline-flex items-center rounded-[var(--radius-control)] border border-(--border) text-(--text) hover:border-(--accent)">
                          {t("View ID")}
                        </a>
                      )}
                      <VerifyButtons userId={String(u._id)} approve={t("Approve")} reject={t("Reject")} />
                    </>
                  } />
              ))}
            </QueueCard>

            <QueueCard title="Open SOS Alerts" count={openSos.length} tone="error" href="/socialworker/escalate" hrefLabel="Manage"
              empty={{ title: dbOk ? "No open SOS alerts." : "Connect database to see alerts.", icon: <Flame size={18} /> }}>
              {openSos.slice(0, 5).map((sos) => {
                const s = sosStage(sos);
                return (
                  <QueueRow key={String(sos._id)}
                    leading={<span className="w-2 h-2 rounded-full" style={{ background: "var(--error)" }} aria-hidden />}
                    title={sos.description}
                    meta={`${sos.location ?? "—"} · ${fmtDate(sos.createdAt)}`}
                    trailing={<Badge tone={s.tone}>{t(s.label)}</Badge>} />
                );
              })}
            </QueueCard>

            <QueueCard title="My Active Cases" count={activeCases.length} href="/socialworker/cases" hrefLabel="All cases"
              empty={{ title: dbOk ? "No active cases assigned." : "Connect database to see cases.", icon: <FileText size={18} /> }}>
              {activeCases.slice(0, 5).map((c) => (
                <QueueRow key={String(c._id)} title={c.caseTitle}
                  meta={`#${c.caseNumber} · ${c.path === "criminal" ? t("Criminal") : t("High Court")}`}
                  trailing={<StatusBadge domain="case" value={c.status} />} />
              ))}
            </QueueCard>

            <section aria-labelledby="performance">
              <h2 id="performance" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("My performance")}</h2>
              <StatGrid cols={4}>
                <StatCard label={t("Open Tickets")} value={profile?.openTickets ?? 0} icon={<FileText size={18} />} tone="info" />
                <StatCard label={t("Resolved")} value={profile?.resolvedTickets ?? 0} icon={<ShieldCheck size={18} />} tone="success" />
                <StatCard label={t("Avg Resolution")} value={`${(profile?.avgResolutionTimeDays ?? 0).toFixed(1)}d`} icon={<Clock size={18} />} tone="accent" />
                <StatCard label={t("SLA Breaches")} value={sla} icon={<Target size={18} />} tone={sla > 0 ? "error" : "success"} highlight={sla > 0} />
              </StatGrid>
            </section>
          </>
        }
        rail={
          <>
            <TodoWidget userId={session.id} compact />
            <QueriesBox currentUserId={session.id} currentUserRole={session.role} compact />
          </>
        }
      />

      <QuickActions items={[
        { href: "/socialworker/media-scanning", label: "Scan Media",     icon: <Upload size={18} /> },
        { href: "/socialworker/queries",        label: "Queries Inbox",  icon: <Search size={18} /> },
        { href: "/socialworker/care-plans",     label: "Care Plans",     icon: <CircleUserRound size={18} /> },
        { href: "/socialworker/aangan",         label: "Aangan (Child)", icon: <Shield size={18} /> },
        { href: "/appointments",                label: "Appointments",   icon: <Calendar size={18} /> },
        { href: "/activities",                  label: "Activities",     icon: <Target size={18} /> },
      ]} />
    </div>
  );
}

/** Inline approve / reject — same form POSTs to /api/users/verify-id as before. */
function VerifyButtons({ userId, approve, reject }: { userId: string; approve: string; reject: string }) {
  return (
    <div className="flex gap-1.5">
      <form action="/api/users/verify-id" method="POST">
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="status" value="verified" />
        <Button type="submit" size="sm" variant="secondary">{approve}</Button>
      </form>
      <form action="/api/users/verify-id" method="POST">
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="status" value="rejected" />
        <Button type="submit" size="sm" variant="dangerSoft">{reject}</Button>
      </form>
    </div>
  );
}
