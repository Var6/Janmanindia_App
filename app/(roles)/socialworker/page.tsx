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
import ChartCard from "@/components/charts/ChartCard";
import DonutChart from "@/components/charts/DonutChart";
import BarList from "@/components/charts/BarList";
import ColumnChart from "@/components/charts/ColumnChart";
import { TONE_MARK } from "@/components/charts/scale";
import { labelFor, toneFor, type Tone } from "@/lib/status-tones";

const IST = "Asia/Kolkata";
const WEEK_MS = 7 * 86400000;
/** Alerts waiting at the social-worker tier: the /api/sos social-worker literal PLUS
 *  stage "plv" alerts, which that route currently drops (plan B-4) — nothing waits unseen. */
const SOS_TIER = {
  status: { $in: ["open", "escalated"] },
  $or: [{ stage: "plv" }, { stage: "socialworker" }, { stage: { $exists: false } }, { stage: null }],
};
/** Same buckets the queue badges use (see sosStage below). */
const SOS_META: Record<string, { tone: Tone; label: string }> = {
  escalated:    { tone: "error",   label: "Escalated" },
  plv:          { tone: "warning", label: "With PLV" },
  socialworker: { tone: "info",    label: "With Social Worker" },
};

type Slice = { key: string; label: string; value: number; color: string };
/** Largest slices first; anything past the sixth folds into "Other" so the ring stays legible. */
function foldSlices(slices: Slice[], otherLabel: string, max = 6): Slice[] {
  const sorted = [...slices].sort((a, b) => b.value - a.value);
  if (sorted.length <= max) return sorted;
  const head = sorted.slice(0, max - 1), rest = sorted.slice(max - 1);
  return [...head, { key: "other", label: otherLabel, value: rest.reduce((a, x) => a + x.value, 0), color: TONE_MARK.neutral }];
}

export default async function SocialWorkerDashboard() {
  const session = await getSessionFromCookies();
  if (!session || (session.role !== "socialworker" && session.role !== "superadmin")) redirect("/login");
  const t = await getServerT();

  const dbOk = await tryConnectDB();
  const now = new Date();
  const weeksStart = new Date(now.getTime() - 8 * WEEK_MS);

  type SwLean = { socialWorkerProfile?: { openTickets?: number; resolvedTickets?: number; avgResolutionTimeDays?: number; slaBreaches?: number } } | null;
  type MemberLean = { _id: unknown; name?: string; email?: string; communityProfile?: { govtIdType?: string; govtIdUrl?: string } };
  type SosLean = { _id: unknown; description: string; location?: string; createdAt?: Date; stage?: string; status: string };
  type CaseLean = { _id: unknown; caseTitle: string; caseNumber: string; path?: string; status: string };
  let sw: SwLean = null;
  let pendingVerifications: MemberLean[] = [];
  let openSos: SosLean[] = [];
  let activeCases: CaseLean[] = [];
  let voiceNew = 0, plvRequested = 0, overdue = 0;
  // Whole-set counts and chart buckets (read-only aggregates over the same filters as the lists above).
  let verificationsTotal = 0;
  let casesByStatus: { _id: string; n: number }[] = [];
  let sosByStage: { _id: string; n: number }[] = [];
  let activitiesByStatus: { _id: string; n: number }[] = [];
  let voiceByWeek: { _id: number; n: number }[] = [];

  if (dbOk && mongoose.Types.ObjectId.isValid(session.id)) {
    const swId = new mongoose.Types.ObjectId(session.id);
    const mine = { $or: [{ assignee: swId }, { coAssignees: swId }] };
    [sw, pendingVerifications, openSos, activeCases, voiceNew, plvRequested, overdue,
      verificationsTotal, casesByStatus, sosByStage, activitiesByStatus, voiceByWeek] = await Promise.all([
      User.findById(swId).lean(),
      User.find({ role: "community", "communityProfile.verificationStatus": "pending" }).limit(10).lean(),
      SosAlert.find(SOS_TIER).sort({ createdAt: -1 }).limit(10).lean(),
      Case.find({ socialWorker: swId, status: "Open" }).limit(10).lean(),
      VoiceMessage.countDocuments({ status: "new" }),                                              // /socialworker/voice-messages
      User.countDocuments({ role: "community", "communityProfile.plvStatus": "requested" }),      // /socialworker/plv-requests
      Activity.countDocuments({ ...mine, status: { $in: ["planned", "in_progress"] }, dueDate: { $lt: now } }), // TodoWidget's overdue literal
      // ── Whole-set counts + Trends (the lists above are capped, so they must not feed the tiles) ──
      User.countDocuments({ role: "community", "communityProfile.verificationStatus": "pending" }),
      Case.aggregate<{ _id: string; n: number }>([
        { $match: { socialWorker: swId } }, { $group: { _id: "$status", n: { $sum: 1 } } },
      ]),
      SosAlert.aggregate<{ _id: string; n: number }>([
        { $match: SOS_TIER },
        { $project: { k: { $cond: [{ $eq: ["$stage", "plv"] }, "plv", { $cond: [{ $eq: ["$status", "escalated"] }, "escalated", "socialworker"] }] } } },
        { $group: { _id: "$k", n: { $sum: 1 } } },
      ]),
      Activity.aggregate<{ _id: string; n: number }>([
        { $match: mine }, { $group: { _id: "$status", n: { $sum: 1 } } },
      ]),
      VoiceMessage.aggregate<{ _id: number; n: number }>([
        { $match: { createdAt: { $gte: weeksStart } } },
        { $project: { wk: { $floor: { $divide: [{ $subtract: ["$createdAt", weeksStart] }, WEEK_MS] } } } },
        { $group: { _id: "$wk", n: { $sum: 1 } } },
      ]),
    ]);
  }

  const profile = sw?.socialWorkerProfile;
  const sla = profile?.slaBreaches ?? 0;
  const sosStage = (a: { stage?: string; status: string }) => SOS_META[a.stage === "plv" ? "plv" : a.status === "escalated" ? "escalated" : "socialworker"];

  // ── Trends data ──
  const casesTotal = casesByStatus.reduce((a, b) => a + b.n, 0);
  const openCount = casesByStatus.find((b) => b._id === "Open")?.n ?? 0;
  const caseSlices = foldSlices(casesByStatus.map((b) => ({
    key: b._id, label: t(labelFor("case", b._id)), value: b.n, color: TONE_MARK[toneFor("case", b._id)],
  })), t("Other"));
  const sosTotal = sosByStage.reduce((a, b) => a + b.n, 0);
  const sosItems = Object.keys(SOS_META)
    .map((k) => ({ key: k, label: t(SOS_META[k].label), value: sosByStage.find((b) => b._id === k)?.n ?? 0, color: TONE_MARK[SOS_META[k].tone] }))
    .filter((i) => i.value > 0);
  const activitiesTotal = activitiesByStatus.reduce((a, b) => a + b.n, 0);
  const activitySlices = foldSlices(activitiesByStatus.map((b) => ({
    key: b._id, label: t(labelFor("activity", b._id)), value: b.n, color: TONE_MARK[toneFor("activity", b._id)],
  })), t("Other"));
  const fmtDay = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: IST });
  const voiceData = Array.from({ length: 8 }, (_, i) => {
    const from = new Date(weeksStart.getTime() + i * WEEK_MS), to = new Date(from.getTime() + WEEK_MS - 86400000);
    return { key: `w${i}`, label: fmtDay(from), name: `${fmtDay(from)} – ${fmtDay(to)}`, value: voiceByWeek.find((v) => v._id === i)?.n ?? 0 };
  });
  const voiceTotal = voiceData.reduce((a, d) => a + d.value, 0);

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
          <StatCard label={t("Verifications")} value={verificationsTotal} icon={<ShieldCheck size={18} />} tone="warning" highlight={verificationsTotal > 0} href="/socialworker#verifications" />
          <StatCard label={t("SOS queue")} value={sosTotal} icon={<Flame size={18} />} tone="error" highlight={sosTotal > 0} href="/socialworker/escalate" />
          <StatCard label={t("Voice messages")} value={voiceNew} icon={<Mic size={18} />} tone="info" highlight={voiceNew > 0} href="/socialworker/voice-messages" />
          <StatCard label={t("PLV requests")} value={plvRequested} icon={<Users size={18} />} tone="info" highlight={plvRequested > 0} href="/socialworker/plv-requests" />
          <StatCard label={t("Overdue tasks")} value={overdue} icon={<Clock size={18} />} tone="error" highlight={overdue > 0} href="/activities" />
        </StatGrid>
      </section>

      <section aria-labelledby="trends">
        <h2 id="trends" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("Trends")}</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ChartCard title={t("My cases by status")} description={t("Every case assigned to you, by current status")}
            empty={!dbOk || casesTotal === 0} emptyTitle={dbOk ? t("No cases assigned yet.") : t("Connect database to see cases.")}>
            <DonutChart slices={caseSlices} centerLabel={t("cases")} unit={t("cases")}
              ariaLabel={`${t("My cases by status")}: ${caseSlices.map((s) => `${s.label} ${s.value}`).join(", ")}`} />
          </ChartCard>

          <ChartCard title={t("SOS queue by stage")} description={t("Open and escalated alerts waiting at your tier")}
            empty={!dbOk || sosTotal === 0} emptyTitle={dbOk ? t("No open SOS alerts.") : t("Connect database to see alerts.")}>
            <BarList items={sosItems} ariaLabel={t("SOS queue by stage")} unit={t("alerts")} showSwatch />
          </ChartCard>

          <ChartCard title={t("My activities by status")} description={t("Tasks assigned to you or shared with you")}
            empty={!dbOk || activitiesTotal === 0} emptyTitle={dbOk ? t("No activities yet.") : t("Connect database to see activities.")}>
            <DonutChart slices={activitySlices} centerLabel={t("tasks")} unit={t("tasks")}
              ariaLabel={`${t("My activities by status")}: ${activitySlices.map((s) => `${s.label} ${s.value}`).join(", ")}`} />
          </ChartCard>

          <ChartCard title={t("Voice messages per week")} description={t("Last 8 weeks, all senders")}
            action={<Button variant="link" href="/socialworker/voice-messages">{t("View all")}</Button>}
            empty={!dbOk || voiceTotal === 0} emptyTitle={dbOk ? t("No voice messages in the last 8 weeks.") : t("Connect database to see messages.")}>
            <ColumnChart data={voiceData} unit={t("messages")} title={t("Voice messages per week")}
              ariaLabel={`${t("Voice messages per week")}: ${voiceTotal.toLocaleString("en-IN")} ${t("messages")} · ${t("Last 8 weeks, all senders")}`} />
          </ChartCard>
        </div>
      </section>

      <DashboardGrid
        main={
          <>
            <QueueCard id="verifications" title="ID Verification Queue" count={verificationsTotal} tone="warning"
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

            <QueueCard title="Open SOS Alerts" count={sosTotal} tone="error" href="/socialworker/escalate" hrefLabel="Manage"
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

            <QueueCard title="My Active Cases" count={openCount} href="/socialworker/cases" hrefLabel="All cases"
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
