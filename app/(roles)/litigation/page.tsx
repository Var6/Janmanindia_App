import { redirect } from "next/navigation";
import mongoose from "mongoose";
import { Calendar, FilePlus2, Flame, Gavel, Scale } from "lucide-react";
import { getSessionFromCookies } from "@/lib/auth";
import { tryConnectDB } from "@/lib/mongoose";
import Case from "@/models/Case";
import Appointment from "@/models/Appointment";
import User from "@/models/User";
import SosAlert from "@/models/SosAlert";
import { getCalendarEmbedUrl } from "@/lib/gcal";
import NoDBBanner from "@/components/shared/NoDBBanner";
import TodoWidget from "@/components/activities/TodoWidget";
import QueriesBox from "@/components/shared/QueriesBox";
import ActivityAssignmentBanner from "@/components/shared/ActivityAssignmentBanner";
import CollapsibleSection from "@/components/ui/CollapsibleSection";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import Button from "@/components/ui/Button";
import Badge, { StatusBadge } from "@/components/ui/Badge";
import StatGrid from "@/components/dashboard/StatGrid";
import DashboardGrid from "@/components/dashboard/DashboardGrid";
import QueueCard, { QueueRow } from "@/components/dashboard/QueueCard";
import AppointmentConfirmActions from "@/components/dashboard/AppointmentConfirmActions";
import { getServerT } from "@/lib/i18n-server";
import { fmtDate } from "@/lib/format";
import ChartCard from "@/components/charts/ChartCard";
import DonutChart from "@/components/charts/DonutChart";
import BarList from "@/components/charts/BarList";
import ColumnChart from "@/components/charts/ColumnChart";
import LineChart from "@/components/charts/LineChart";
import { SERIES_COLORS, TONE_MARK } from "@/components/charts/scale";
import { labelFor, toneFor } from "@/lib/status-tones";

const IST = "Asia/Kolkata";
const IST_OFFSET_MS = 5.5 * 3600000;
const WEEK_MS = 7 * 86400000;
/** Statuses the "Active cases" tile and the My Cases list count. */
const ACTIVE_STATUSES = ["Open", "Pending", "Escalated"];

type Slice = { key: string; label: string; value: number; color: string };
/** Largest slices first; anything past the sixth folds into "Other" so the ring stays legible. */
function foldSlices(slices: Slice[], otherLabel: string, max = 6): Slice[] {
  const sorted = [...slices].sort((a, b) => b.value - a.value);
  if (sorted.length <= max) return sorted;
  const head = sorted.slice(0, max - 1), rest = sorted.slice(max - 1);
  return [...head, { key: "other", label: otherLabel, value: rest.reduce((a, x) => a + x.value, 0), color: TONE_MARK.neutral }];
}

export default async function LitigationDashboard() {
  const session = await getSessionFromCookies();
  if (!session || (session.role !== "litigation" && session.role !== "superadmin")) redirect("/login");
  const t = await getServerT();

  const dbOk = await tryConnectDB();
  const now = new Date();
  const fourWeeksOut = new Date(now.getTime() + 4 * WEEK_MS);

  // Twelve calendar months ending this month, in IST (the team's clock).
  const istNow = new Date(now.getTime() + IST_OFFSET_MS);
  const curY = istNow.getUTCFullYear(), curM = istNow.getUTCMonth();
  const monthsStart = new Date(Date.UTC(curY, curM - 11, 1) - IST_OFFSET_MS);
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(curY, curM - 11 + i, 1));
    return {
      y: d.getUTCFullYear(), m: d.getUTCMonth() + 1,
      label: d.toLocaleString("en-IN", { month: "short", timeZone: "UTC" }),
      name: d.toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }),
    };
  });

  type CaseLean = { _id: unknown; caseTitle: string; caseNumber: string; path?: string; status: string; nextHearingDate?: Date };
  type AptLean = { _id: unknown; proposedDate: Date; reason: string; community?: unknown };
  let allCases: CaseLean[] = [];
  let upcomingHearings: CaseLean[] = [];
  let pendingAppointments: AptLean[] = [];
  let litigationUser: { email?: string; litigationProfile?: { location?: { district?: string } } } | null = null;
  let sosLitigation = 0;
  // Whole-set counts and chart buckets (read-only aggregates over the same memberFilter as the lists above).
  let appointmentsToConfirm = 0;
  let casesByStatus: { _id: string; n: number }[] = [];
  let byMonth: { _id: { y: number; m: number }; n: number }[] = [];
  let byPath: { _id: string; n: number }[] = [];
  let hearingsByWeek: { _id: number; n: number }[] = [];

  if (dbOk && mongoose.Types.ObjectId.isValid(session.id)) {
    const litigationId = new mongoose.Types.ObjectId(session.id);
    const sevenDaysOut = new Date(now.getTime() + WEEK_MS);

    const memberFilter = { $or: [{ litigationMember: litigationId }, { litigationMembers: litigationId }, { createdBy: litigationId }] };
    [allCases, upcomingHearings, pendingAppointments, litigationUser, sosLitigation,
      appointmentsToConfirm, casesByStatus, byMonth, byPath, hearingsByWeek] = await Promise.all([
      Case.find({ ...memberFilter, status: { $in: ACTIVE_STATUSES } })
        .sort({ updatedAt: -1 }).limit(8).lean(),
      Case.find({ ...memberFilter, nextHearingDate: { $gte: now, $lte: sevenDaysOut } })
        .sort({ nextHearingDate: 1 }).limit(5).lean(),
      Appointment.find({ litigationMember: litigationId, status: "approved_sw" })
        .sort({ proposedDate: 1 }).limit(5).populate("community", "name email").lean(),
      User.findById(litigationId).lean(),
      SosAlert.countDocuments({ stage: "litigation", status: { $ne: "resolved" } }),   // /api/sos litigation literal
      // ── Whole-set counts + Trends (the lists above are capped, so they must not feed the tiles) ──
      Appointment.countDocuments({ litigationMember: litigationId, status: "approved_sw" }),
      Case.aggregate<{ _id: string; n: number }>([
        { $match: memberFilter }, { $group: { _id: "$status", n: { $sum: 1 } } },
      ]),
      Case.aggregate<{ _id: { y: number; m: number }; n: number }>([
        { $match: memberFilter },
        { $addFields: { _d: { $ifNull: ["$filedDate", "$createdAt"] } } },
        { $match: { _d: { $gte: monthsStart } } },
        { $group: { _id: { y: { $year: { date: "$_d", timezone: IST } }, m: { $month: { date: "$_d", timezone: IST } } }, n: { $sum: 1 } } },
      ]),
      Case.aggregate<{ _id: string; n: number }>([
        { $match: memberFilter }, { $group: { _id: "$path", n: { $sum: 1 } } }, { $sort: { n: -1, _id: 1 } },
      ]),
      Case.aggregate<{ _id: number; n: number }>([
        { $match: { ...memberFilter, nextHearingDate: { $gte: now, $lt: fourWeeksOut } } },
        { $project: { wk: { $floor: { $divide: [{ $subtract: ["$nextHearingDate", now] }, WEEK_MS] } } } },
        { $group: { _id: "$wk", n: { $sum: 1 } } },
      ]),
    ]);
  }

  const calendarEmbedUrl = litigationUser?.email ? getCalendarEmbedUrl(litigationUser.email) : null;
  const district = litigationUser?.litigationProfile?.location?.district;

  // ── Trends data ──
  const casesTotal = casesByStatus.reduce((a, b) => a + b.n, 0);
  const activeTotal = casesByStatus.filter((b) => ACTIVE_STATUSES.includes(b._id)).reduce((a, b) => a + b.n, 0);
  const caseSlices = foldSlices(casesByStatus.map((b) => ({
    key: b._id, label: t(labelFor("case", b._id)), value: b.n, color: TONE_MARK[toneFor("case", b._id)],
  })), t("Other"));
  const monthData = months.map((mo) => ({
    key: `${mo.y}-${mo.m}`, label: mo.label, name: mo.name,
    value: byMonth.find((b) => b._id.y === mo.y && b._id.m === mo.m)?.n ?? 0,
  }));
  const monthTotal = monthData.reduce((a, d) => a + d.value, 0);
  const PATH_LABEL: Record<string, string> = { criminal: t("Criminal"), highcourt: t("High Court") };
  const pathItems = byPath.map((b, i) => ({ key: b._id, label: PATH_LABEL[b._id] ?? b._id, value: b.n, color: SERIES_COLORS[i % SERIES_COLORS.length] }));
  const fmtDay = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: IST });
  const weekData = Array.from({ length: 4 }, (_, i) => {
    const from = new Date(now.getTime() + i * WEEK_MS), to = new Date(now.getTime() + (i + 1) * WEEK_MS - 86400000);
    return { key: `w${i}`, label: `${t("Week")} ${i + 1}`, name: `${fmtDay(from)} – ${fmtDay(to)}`, value: hearingsByWeek.find((h) => h._id === i)?.n ?? 0 };
  });
  const hearingsTotal = weekData.reduce((a, d) => a + d.value, 0);
  // Week 1 of the chart is exactly the next 7 days — the same window the tile and list show.
  const hearingsThisWeek = weekData[0].value;

  return (
    <div className="space-y-6">
      {!dbOk && <NoDBBanner />}

      <PageHeader icon={<Gavel size={24} />} title={t("Litigation Dashboard")} subtitle={`${t("Welcome")}, ${session.name}${district ? ` · ${district}` : ""}`}>
        <Button variant="outline" href="/litigation/tools" leftIcon={<Gavel size={16} />}>{t("Legal Tools")}</Button>
        <Button href="/cases/new" leftIcon={<FilePlus2 size={16} />}>{t("New Case")}</Button>
      </PageHeader>

      <ActivityAssignmentBanner currentUserId={session.id} />

      <section aria-labelledby="awaiting-you">
        <h2 id="awaiting-you" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("Awaiting you")}</h2>
        <StatGrid cols={4}>
          <StatCard label={t("Active cases")} value={activeTotal} icon={<Scale size={18} />} tone="info" href="/litigation/cases" />
          <StatCard label={t("Hearings · 7 days")} value={hearingsThisWeek} icon={<Calendar size={18} />} tone="warning" highlight={hearingsThisWeek > 0} href="/appointments" />
          <StatCard label={t("Appointments to confirm")} value={appointmentsToConfirm} icon={<Calendar size={18} />} tone="warning" highlight={appointmentsToConfirm > 0} href="/appointments" />
          <StatCard label={t("SOS alerts")} value={sosLitigation} icon={<Flame size={18} />} tone="error" highlight={sosLitigation > 0} href="/litigation/sos" />
        </StatGrid>
      </section>

      <section aria-labelledby="trends">
        <h2 id="trends" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("Trends")}</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ChartCard title={t("My cases by status")} description={t("Every case you are on, by current status")}
            empty={!dbOk || casesTotal === 0} emptyTitle={dbOk ? t("No cases yet.") : t("Connect database to see cases.")}>
            <DonutChart slices={caseSlices} centerLabel={t("cases")} unit={t("cases")}
              ariaLabel={`${t("My cases by status")}: ${caseSlices.map((s) => `${s.label} ${s.value}`).join(", ")}`} />
          </ChartCard>

          <ChartCard title={t("Upcoming hearings")} description={t("Next 4 weeks")}
            action={<Button variant="link" href="/appointments">{t("View all")}</Button>}
            empty={!dbOk || hearingsTotal === 0} emptyTitle={dbOk ? t("No hearings in the next 4 weeks.") : t("Connect database to see hearings.")}>
            <ColumnChart data={weekData} unit={t("hearings")} title={t("Upcoming hearings")}
              ariaLabel={`${t("Upcoming hearings")}: ${hearingsTotal.toLocaleString("en-IN")} ${t("hearings")} · ${t("Next 4 weeks")}`} />
          </ChartCard>

          <ChartCard title={t("New cases per month")} description={t("Last 12 months, by filing date")}
            empty={!dbOk || monthTotal === 0} emptyTitle={dbOk ? t("No cases filed in the last 12 months.") : t("Connect database to see cases.")}>
            <LineChart data={monthData} unit={t("cases")} title={t("New cases per month")}
              ariaLabel={`${t("New cases per month")}: ${monthTotal.toLocaleString("en-IN")} ${t("cases")} · ${t("Last 12 months, by filing date")}`} />
          </ChartCard>

          <ChartCard title={t("Cases by type")} description={t("Criminal vs High Court matters")}
            empty={!dbOk || casesTotal === 0} emptyTitle={dbOk ? t("No cases yet.") : t("Connect database to see cases.")}>
            <BarList items={pathItems} ariaLabel={t("Cases by type")} unit={t("cases")} showSwatch />
          </ChartCard>
        </div>
      </section>

      <DashboardGrid
        main={
          <>
            <QueueCard title="Upcoming Hearings (7 days)" count={hearingsThisWeek} tone="warning" href="/appointments" hrefLabel="All hearings"
              empty={{ title: dbOk ? "No hearings in the next 7 days." : "Connect database to see hearings.", icon: <Calendar size={18} /> }}>
              {upcomingHearings.map((c) => (
                <QueueRow key={String(c._id)} href={`/litigation/cases/${c._id}`} title={c.caseTitle} meta={`#${c.caseNumber}`}
                  trailing={<Badge tone="warning">{fmtDate(c.nextHearingDate, { weekday: "short", day: "numeric", month: "short" })}</Badge>} />
              ))}
            </QueueCard>

            <QueueCard title="Appointments Awaiting Confirmation" count={appointmentsToConfirm} tone="warning" href="/appointments"
              empty={{ title: dbOk ? "No pending appointments." : "Connect database to see appointments.", icon: <Calendar size={18} /> }}>
              {pendingAppointments.map((apt) => {
                const community = apt.community as unknown as { name: string; email: string } | null;
                return (
                  <QueueRow key={String(apt._id)} title={community?.name ?? "—"}
                    meta={`${fmtDate(apt.proposedDate, { day: "numeric", month: "short", year: "numeric" })} · ${apt.reason}`}
                    trailing={<AppointmentConfirmActions id={String(apt._id)} />} />
                );
              })}
            </QueueCard>

            <QueueCard title="My Cases" count={activeTotal} href="/litigation/cases" hrefLabel="All cases"
              empty={{ title: dbOk ? "No active cases." : "Connect database to see cases.", icon: <Scale size={18} /> }}>
              {allCases.slice(0, 5).map((c) => (
                <QueueRow key={String(c._id)} href={`/litigation/cases/${c._id}`} title={c.caseTitle}
                  meta={`#${c.caseNumber} · ${c.path === "criminal" ? t("Criminal") : t("High Court")}`}
                  trailing={<StatusBadge domain="case" value={c.status} />} />
              ))}
            </QueueCard>

            {calendarEmbedUrl && (
              <CollapsibleSection title={t("My Calendar")} defaultOpen={false} description={t("Your Google Calendar — hearings sync here when connected.")}>
                <div className="p-4">
                  <iframe src={calendarEmbedUrl} width="100%" height="400" loading="lazy" className="rounded-lg border border-(--border)" title="Google Calendar" />
                </div>
              </CollapsibleSection>
            )}
          </>
        }
        rail={
          <>
            <TodoWidget userId={session.id} compact />
            <QueriesBox currentUserId={session.id} currentUserRole={session.role} compact />
          </>
        }
      />
    </div>
  );
}
