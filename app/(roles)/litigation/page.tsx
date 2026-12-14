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

export default async function LitigationDashboard() {
  const session = await getSessionFromCookies();
  if (!session || (session.role !== "litigation" && session.role !== "superadmin")) redirect("/login");
  const t = await getServerT();

  const dbOk = await tryConnectDB();

  type CaseLean = { _id: unknown; caseTitle: string; caseNumber: string; path?: string; status: string; nextHearingDate?: Date };
  type AptLean = { _id: unknown; proposedDate: Date; reason: string; community?: unknown };
  let allCases: CaseLean[] = [];
  let upcomingHearings: CaseLean[] = [];
  let pendingAppointments: AptLean[] = [];
  let litigationUser: { email?: string; litigationProfile?: { location?: { district?: string } } } | null = null;
  let sosLitigation = 0;

  if (dbOk && mongoose.Types.ObjectId.isValid(session.id)) {
    const litigationId = new mongoose.Types.ObjectId(session.id);
    const sevenDaysOut = new Date();
    sevenDaysOut.setDate(sevenDaysOut.getDate() + 7);

    const memberFilter = { $or: [{ litigationMember: litigationId }, { litigationMembers: litigationId }, { createdBy: litigationId }] };
    [allCases, upcomingHearings, pendingAppointments, litigationUser, sosLitigation] = await Promise.all([
      Case.find({ ...memberFilter, status: { $in: ["Open", "Pending", "Escalated"] } })
        .sort({ updatedAt: -1 }).limit(8).lean(),
      Case.find({ ...memberFilter, nextHearingDate: { $gte: new Date(), $lte: sevenDaysOut } })
        .sort({ nextHearingDate: 1 }).limit(5).lean(),
      Appointment.find({ litigationMember: litigationId, status: "approved_sw" })
        .sort({ proposedDate: 1 }).limit(5).populate("community", "name email").lean(),
      User.findById(litigationId).lean(),
      SosAlert.countDocuments({ stage: "litigation", status: { $ne: "resolved" } }),   // /api/sos litigation literal
    ]);
  }

  const calendarEmbedUrl = litigationUser?.email ? getCalendarEmbedUrl(litigationUser.email) : null;
  const district = litigationUser?.litigationProfile?.location?.district;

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
          <StatCard label={t("Active cases")} value={allCases.length} icon={<Scale size={18} />} tone="info" href="/litigation/cases" />
          <StatCard label={t("Hearings · 7 days")} value={upcomingHearings.length} icon={<Calendar size={18} />} tone="warning" highlight={upcomingHearings.length > 0} href="/appointments" />
          <StatCard label={t("Appointments to confirm")} value={pendingAppointments.length} icon={<Calendar size={18} />} tone="warning" highlight={pendingAppointments.length > 0} href="/appointments" />
          <StatCard label={t("SOS alerts")} value={sosLitigation} icon={<Flame size={18} />} tone="error" highlight={sosLitigation > 0} href="/litigation/sos" />
        </StatGrid>
      </section>

      <DashboardGrid
        main={
          <>
            <QueueCard title="Upcoming Hearings (7 days)" count={upcomingHearings.length} tone="warning" href="/appointments" hrefLabel="All hearings"
              empty={{ title: dbOk ? "No hearings in the next 7 days." : "Connect database to see hearings.", icon: <Calendar size={18} /> }}>
              {upcomingHearings.map((c) => (
                <QueueRow key={String(c._id)} href={`/litigation/cases/${c._id}`} title={c.caseTitle} meta={`#${c.caseNumber}`}
                  trailing={<Badge tone="warning">{fmtDate(c.nextHearingDate, { weekday: "short", day: "numeric", month: "short" })}</Badge>} />
              ))}
            </QueueCard>

            <QueueCard title="Appointments Awaiting Confirmation" count={pendingAppointments.length} tone="warning" href="/appointments"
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

            <QueueCard title="My Cases" count={allCases.length} href="/litigation/cases" hrefLabel="All cases"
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
