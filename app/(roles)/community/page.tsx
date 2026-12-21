import { redirect } from "next/navigation";
import Link from "next/link";
import mongoose from "mongoose";
import { ArrowRight, Calendar, FolderOpen, GraduationCap, Landmark, Mic, Siren } from "lucide-react";
import { getSessionFromCookies } from "@/lib/auth";
import { tryConnectDB } from "@/lib/mongoose";
import Case from "@/models/Case";
import Appointment from "@/models/Appointment";
import NoDBBanner from "@/components/shared/NoDBBanner";
import QueriesBox from "@/components/shared/QueriesBox";
import Card from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/Badge";
import QueueCard, { QueueRow } from "@/components/dashboard/QueueCard";
import { getServerT } from "@/lib/i18n-server";
import { fmtDate } from "@/lib/format";
import { featuredGuides } from "@/lib/scheme-guides";
import ChartCard from "@/components/charts/ChartCard";
import DonutChart from "@/components/charts/DonutChart";
import BarList from "@/components/charts/BarList";
import { TONE_MARK } from "@/components/charts/scale";
import { labelFor, toneFor } from "@/lib/status-tones";

type Slice = { key: string; label: string; value: number; color: string };
/** Largest slices first; anything past the sixth folds into "Other" so the ring stays legible. */
function foldSlices(slices: Slice[], otherLabel: string, max = 6): Slice[] {
  const sorted = [...slices].sort((a, b) => b.value - a.value);
  if (sorted.length <= max) return sorted;
  const head = sorted.slice(0, max - 1), rest = sorted.slice(max - 1);
  return [...head, { key: "other", label: otherLabel, value: rest.reduce((a, x) => a + x.value, 0), color: TONE_MARK.neutral }];
}

interface CaseLean {
  _id: unknown; caseTitle: string; caseNumber: string; status: string;
  path?: "criminal" | "highcourt"; nextHearingDate?: Date;
  caseDiary?: { findings: string }[];
}
interface AptLean { _id: unknown; reason: string; proposedDate: Date; status: string; }

export default async function CommunityDashboard() {
  const session = await getSessionFromCookies();
  if (!session || session.role !== "community") redirect("/login");
  const t = await getServerT();

  const dbOk = await tryConnectDB();
  let cases: CaseLean[] = [];
  let appointments: AptLean[] = [];
  // Whole-set counts and chart buckets (the lists above are capped, so they must not feed the counts).
  let casesByStatus: { _id: string; n: number }[] = [];
  let aptByStatus: { _id: string; n: number }[] = [];

  if (dbOk && mongoose.Types.ObjectId.isValid(session.id)) {
    const userId = new mongoose.Types.ObjectId(session.id);
    [cases, appointments, casesByStatus, aptByStatus] = await Promise.all([
      Case.find({ community: userId }).sort({ updatedAt: -1 }).limit(10).lean() as unknown as Promise<CaseLean[]>,
      Appointment.find({ community: userId }).sort({ requestedAt: -1 }).limit(5).lean() as unknown as Promise<AptLean[]>,
      Case.aggregate<{ _id: string; n: number }>([
        { $match: { community: userId } }, { $group: { _id: "$status", n: { $sum: 1 } } },
      ]),
      Appointment.aggregate<{ _id: string; n: number }>([
        { $match: { community: userId } }, { $group: { _id: "$status", n: { $sum: 1 } } },
      ]),
    ]);
  }

  const first = session.name.split(" ")[0];

  // ── At a glance ──
  const casesTotal = casesByStatus.reduce((a, b) => a + b.n, 0);
  const caseSlices = foldSlices(casesByStatus.map((b) => ({
    key: b._id, label: t(labelFor("case", b._id)), value: b.n, color: TONE_MARK[toneFor("case", b._id)],
  })), t("Other"));
  const aptTotal = aptByStatus.reduce((a, b) => a + b.n, 0);
  const aptItems = [...aptByStatus].sort((a, b) => b.n - a.n).map((b) => ({
    key: b._id, label: t(labelFor("appointment", b._id)), value: b.n, color: TONE_MARK[toneFor("appointment", b._id)],
  }));

  return (
    <div className="space-y-6">
      {!dbOk && <NoDBBanner />}

      {/* Hero — the page's h1 */}
      <Card variant="hero" padding="lg">
        <p className="text-[11px] font-bold uppercase tracking-widest mb-1.5" style={{ color: "var(--accent)" }}>{t("Welcome back")}</p>
        <h1 className="text-2xl sm:text-3xl font-bold leading-tight text-(--text)">{t("Hi")} {first}, {t("what do you need help with today?")}</h1>
        <p className="text-sm text-(--muted) mt-2 max-w-2xl">
          {t("Track your cases, raise an emergency alert, or browse government schemes you can apply for. Your assigned social worker is one tap away.")}
        </p>
      </Card>

      {/* SOS first — the one action that must never be more than one tap away */}
      <Link href="/community/sos" className="block rounded-[var(--radius-card)] border p-4 sm:p-5 card-lift transition-colors"
        style={{ background: "var(--error-bg)", borderColor: "color-mix(in srgb, var(--error) 35%, transparent)" }}>
        <div className="flex items-center gap-4">
          <span className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0" style={{ background: "var(--error)", color: "#fff" }}><Siren size={24} aria-hidden /></span>
          <div className="min-w-0 flex-1">
            <p className="text-base font-bold" style={{ color: "var(--error-text)" }}>{t("Emergency SOS")}</p>
            <p className="text-sm leading-snug" style={{ color: "var(--error-text)", opacity: 0.85 }}>
              {t("Send an urgent alert to your social worker.")} {t("For ongoing crimes or active danger only.")}
            </p>
          </div>
          <ArrowRight size={20} className="shrink-0" style={{ color: "var(--error-text)" }} aria-hidden />
        </div>
      </Link>

      {/* Primary pathways */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <ActionCard href="/community/case-tracker" icon={<FolderOpen size={20} />} title={t("Case Tracker")}
          description={t("See where your cases stand — hearings, documents, status updates.")} note={t("Updated by your social worker and lawyer.")} />
        <ActionCard href="/community/speak-to-us" icon={<Mic size={20} />} title={t("Speak to Us")}
          description={t("Can't type? Record your voice — our team will listen and reach out.")} note={t("Works even if your account is not yet verified.")} />
        <ActionCard href="/community/appointments" icon={<Calendar size={20} />} title={t("Appointments")}
          description={t("Request a meeting with a lawyer or social worker.")} note={t("Pick a date — confirmation comes back to you.")} />
      </div>

      {/* One-tap line to the social worker (community variant, compact) */}
      <QueriesBox currentUserId={session.id} currentUserRole={session.role} compact />

      <QueueCard title="My Cases" count={casesTotal} href="/community/case-tracker" description="Everything you've filed and its current stage."
        empty={{ title: "No cases yet — your social worker will register one for you when needed.", icon: <FolderOpen size={18} /> }}>
        {cases.slice(0, 5).map((c) => {
          const lastDiary = c.caseDiary?.[c.caseDiary.length - 1];
          return (
            <QueueRow key={String(c._id)} href="/community/case-tracker" title={c.caseTitle}
              meta={<>#{c.caseNumber} · {c.path === "criminal" ? t("Criminal") : t("High Court")}{lastDiary && <> · {lastDiary.findings}</>}</>}
              trailing={
                <div className="flex flex-col items-end gap-1">
                  <StatusBadge domain="case" value={c.status} />
                  {c.nextHearingDate && <span className="text-[11px] text-(--muted)">{t("Hearing")} {fmtDate(c.nextHearingDate)}</span>}
                </div>
              } />
          );
        })}
      </QueueCard>

      {/* Two small pictures of where things stand — same numbers as the lists above */}
      <section aria-labelledby="glance">
        <h2 id="glance" className="text-xs font-semibold uppercase tracking-wider text-(--muted-2) mb-2">{t("At a glance")}</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ChartCard title={t("My cases by status")} description={t("Where each of your cases stands right now")}
            empty={!dbOk || casesTotal === 0} emptyTitle={dbOk ? t("No cases yet — this fills in once a case is filed for you.") : t("Connect database to see cases.")}>
            <DonutChart slices={caseSlices} centerLabel={t("cases")} unit={t("cases")}
              ariaLabel={`${t("My cases by status")}: ${caseSlices.map((s) => `${s.label} ${s.value}`).join(", ")}`} />
          </ChartCard>

          <ChartCard title={t("My appointments by status")} description={t("Every meeting you have requested")}
            empty={!dbOk || aptTotal === 0} emptyTitle={dbOk ? t("No appointments yet — request one when you need to talk to someone.") : t("Connect database to see appointments.")}>
            <BarList items={aptItems} ariaLabel={t("My appointments by status")} unit={t("appointments")} showSwatch />
          </ChartCard>
        </div>
      </section>

      {/* Government schemes */}
      <section aria-labelledby="schemes">
        <div className="flex items-end justify-between gap-3 mb-3 flex-wrap">
          <div>
            <h2 id="schemes" className="text-sm font-bold text-(--text)">{t("Schemes & Rights you can use")}</h2>
            <p className="text-xs text-(--muted) mt-0.5">{t("Free services from the government — tap to learn how to apply.")}</p>
          </div>
          <Link href="/schemes" className="text-xs font-semibold inline-flex items-center gap-1 hover:underline underline-offset-2" style={{ color: "var(--accent)" }}>
            {t("All schemes")}<ArrowRight size={12} aria-hidden />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {featuredGuides().map((g) => (
            <Link key={g.id} href={`/schemes/guides#${g.id}`}
              className="block rounded-[var(--radius-card)] border border-(--border) bg-(--surface) p-4 card-lift hover:border-(--accent) transition-colors">
              <span className="w-9 h-9 rounded-lg flex items-center justify-center mb-3" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}><Landmark size={18} aria-hidden /></span>
              <p className="text-sm font-bold text-(--text)">{t(g.title)}</p>
              <p className="text-xs text-(--muted) lang-hi">{g.hi}</p>
              <p className="text-xs text-(--muted) mt-2 leading-relaxed">{t(g.summary)}</p>
              <p className="text-xs mt-2 font-semibold" style={{ color: "var(--accent)" }}>{t("How to apply")} →</p>
            </Link>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <QueueCard title="Recent Appointments" count={aptTotal} href="/community/appointments" hrefLabel="Manage"
          empty={{ title: "No appointments yet.", icon: <Calendar size={18} /> }}>
          {appointments.map((apt) => (
            <QueueRow key={String(apt._id)} title={apt.reason} meta={fmtDate(apt.proposedDate, { day: "numeric", month: "short", year: "numeric" })}
              trailing={<StatusBadge domain="appointment" value={apt.status} />} />
          ))}
        </QueueCard>

        <Card href="/training" interactive className="h-full">
          <span className="w-10 h-10 rounded-xl flex items-center justify-center mb-3" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}><GraduationCap size={20} aria-hidden /></span>
          <h2 className="text-sm font-bold text-(--text)">{t("Free Legal Training")}</h2>
          <p className="text-sm text-(--muted) mt-1 mb-3">{t("Short videos on your rights, government schemes, and how to navigate police, courts, and offices.")}</p>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: "var(--accent)" }}>{t("Start learning")}<ArrowRight size={14} aria-hidden /></span>
        </Card>
      </div>
    </div>
  );
}

function ActionCard({ href, icon, title, description, note }: { href: string; icon: React.ReactNode; title: string; description: string; note: string }) {
  return (
    <Card href={href} interactive>
      <span className="w-10 h-10 rounded-xl flex items-center justify-center mb-3" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>{icon}</span>
      <p className="text-base font-bold text-(--text)">{title}</p>
      <p className="text-sm text-(--muted) mt-1">{description}</p>
      <p className="text-xs text-(--muted-2) mt-2">{note}</p>
    </Card>
  );
}
