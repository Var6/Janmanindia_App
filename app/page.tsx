import Link from "next/link";
import {
  ArrowRight, BarChart3, Bell, CalendarClock, ClipboardList, Gavel, HeartHandshake, Landmark,
  LayoutDashboard, LogIn, Megaphone, Phone, Scale, ShieldCheck, UserPlus, Users,
} from "lucide-react";
import { SCHEMES, USER_ROLES } from "@/data/janman";
import { NATIONAL_EMERGENCY } from "@/lib/helplines";
import { ROLE_HOME } from "@/lib/roles";
import { getSessionFromCookies } from "@/lib/auth";
import { getServerT } from "@/lib/i18n-server";
import PublicHeader from "@/components/public/PublicHeader";
import PublicFooter from "@/components/public/PublicFooter";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";

const ROLE_ICONS = [Users, Gavel, HeartHandshake, ShieldCheck];

const PLATFORM_FEATURES = [
  { Icon: ClipboardList, label: "Case intake & FIR support" },
  { Icon: Bell,          label: "SOS alerts with escalation" },
  { Icon: CalendarClock, label: "Hearing reminders via calendar" },
  { Icon: BarChart3,     label: "Role-specific live dashboards" },
];

const HOW_IT_WORKS = [
  { title: "Tell us what happened",        body: "Fill a short case enquiry — in Hindi or English, typed or by voice. No login needed." },
  { title: "A social worker reaches out",  body: "A trained social worker in your district reviews it and calls you, usually within 48 hours." },
  { title: "A lawyer takes it up",         body: "Where a case is needed, Janman's advocates file and follow it — free of cost, confidential." },
];

export default async function Home() {
  const t = await getServerT();
  const session = await getSessionFromCookies();
  const dashboardHref = session ? (ROLE_HOME[session.role] ?? "/dashboard") : null;

  return (
    <main className="min-h-dvh bg-(--bg) text-(--text) flex flex-col">
      <PublicHeader dashboardHref={dashboardHref} />

      {/* ── Hero — what we do, and the one thing to do next ─────────────── */}
      <section className="border-b border-(--border) bg-(--surface)">
        <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 py-14 sm:py-20">
          <div className="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:items-center">
            <div className="space-y-7">
              <div className="space-y-4">
                <span className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold border"
                  style={{ background: "var(--accent-subtle)", color: "var(--accent)", borderColor: "var(--accent-muted)" }}>
                  <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden />
                  {t("Free legal aid for Bihar's most vulnerable communities")}
                </span>
                <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.05] text-(--text) text-balance">
                  {t("Facing injustice? We're with you.")}
                </h1>
                <p className="text-lg leading-relaxed text-(--muted) max-w-xl">
                  {t("Fill a short case enquiry and a trained social worker in your district will review it and reach out — usually within 48 hours. Free of cost, fully confidential.")}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row flex-wrap gap-3">
                {dashboardHref ? (
                  <Button size="lg" href={dashboardHref} leftIcon={<LayoutDashboard size={18} aria-hidden />}>{t("Open your dashboard")}</Button>
                ) : (
                  <Button size="lg" href="/register" rightIcon={<ArrowRight size={18} aria-hidden />}>{t("Get legal help")}</Button>
                )}
                <Button size="lg" variant="outline" href="/jan-sahayak">{t("Open Community Tool")}</Button>
              </div>
              {!dashboardHref && (
                <p className="text-sm text-(--muted)">
                  {t("Staff or registered member?")}{" "}
                  <Link href="/login" className="font-semibold underline underline-offset-2 hover:text-(--text)" style={{ color: "var(--accent)" }}>
                    {t("Sign in to your dashboard")}
                  </Link>
                </p>
              )}

              {/* Qualitative row — no fabricated numbers */}
              <dl className="flex flex-wrap gap-x-10 gap-y-4 pt-5 border-t border-(--border)">
                {[
                  { value: t("Free"),         label: t("Always, no cost") },
                  { value: "Bihar",           label: t("Rooted in") },
                  { value: t("Confidential"), label: t("Your data, protected") },
                ].map((s) => (
                  <div key={s.label}>
                    <dt className="text-xs text-(--muted) order-2">{s.label}</dt>
                    <dd className="text-xl font-bold text-(--text)">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* How it works */}
            <Card variant="hero" padding="lg">
              <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: "var(--accent)" }}>{t("How it works")}</p>
              <ol className="mt-4 space-y-4">
                {HOW_IT_WORKS.map((s, i) => (
                  <li key={s.title} className="flex gap-3.5">
                    <span className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center text-sm font-bold"
                      style={{ background: "var(--accent)", color: "var(--accent-contrast)" }} aria-hidden>{i + 1}</span>
                    <div className="min-w-0">
                      <p className="font-semibold text-(--text)">{t(s.title)}</p>
                      <p className="text-sm text-(--muted) leading-relaxed mt-0.5">{t(s.body)}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <ul className="mt-6 pt-5 border-t border-(--border) grid grid-cols-2 gap-x-4 gap-y-2.5">
                {PLATFORM_FEATURES.map(({ Icon, label }) => (
                  <li key={label} className="flex items-center gap-2 text-xs text-(--text-2)">
                    <Icon size={14} className="shrink-0" style={{ color: "var(--accent)" }} aria-hidden />
                    <span>{t(label)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      </section>

      {/* ── Emergency numbers — never more than one tap away ─────────────── */}
      <section aria-labelledby="emergency" className="border-b border-(--border)" style={{ background: "var(--error-bg)" }}>
        <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 py-4 flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-6">
          <p id="emergency" className="text-sm font-bold shrink-0 flex items-center gap-2" style={{ color: "var(--error-text)" }}>
            <Phone size={16} aria-hidden /> {t("In danger right now? Call free, 24×7:")}
          </p>
          <ul className="flex flex-wrap gap-2">
            {NATIONAL_EMERGENCY.filter((h) => h.hours).map((h) => (
              <li key={h.number}>
                <a href={`tel:${h.number}`}
                  className="inline-flex items-center gap-2 h-9 px-3 rounded-[var(--radius-control)] border text-sm font-semibold bg-(--surface) text-(--text) hover:border-(--error) transition-colors"
                  style={{ borderColor: "color-mix(in srgb, var(--error) 30%, transparent)" }}>
                  <span className="font-mono" style={{ color: "var(--error-text)" }}>{h.number}</span>
                  <span className="text-(--muted) font-medium">{t(h.name)}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── Roles ────────────────────────────────────────────────────────── */}
      <section id="roles" aria-labelledby="roles-title" className="border-b border-(--border) bg-(--bg)">
        <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 py-14 sm:py-20">
          <SectionIntro eyebrow={t("Separate journeys for each role")} title={t("One platform, every role")} id="roles-title"
            body={t("Community members, social workers, advocates, and administrators — each gets a dashboard built for their work.")} />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {USER_ROLES.map((role, i) => {
              const Icon = ROLE_ICONS[i] ?? Users;
              return (
                <Card key={role.title} interactive>
                  <span className="w-10 h-10 rounded-xl flex items-center justify-center mb-4" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
                    <Icon size={20} aria-hidden />
                  </span>
                  <h3 className="font-bold text-(--text)">{t(role.title)}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-(--muted)">{t(role.description)}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Tools ────────────────────────────────────────────────────────── */}
      <section aria-labelledby="tools-title" className="border-b border-(--border) bg-(--surface)">
        <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 py-14 sm:py-20">
          <SectionIntro eyebrow={t("Integrated workflows")} title={t("Tools for community and campaigns")} id="tools-title"
            body={t("Mobilize communities with integrated tools for schemes, laws, campaigns and events.")} />
          <div className="grid gap-5 lg:grid-cols-2">
            {[
              {
                Icon: Scale, tag: t("Legal knowledge"), title: "Jan Sahayak Community",
                desc: t("Search government schemes, understand your legal rights, and access district-level support information."),
                bullets: [
                  t("Central and Bihar welfare schemes with eligibility checks"),
                  t("Laws and rights guides: BNS, BNSS, POCSO, SC/ST Act"),
                  t("Live case intake and community health monitoring"),
                ],
                cta: { href: "/jan-sahayak", label: t("Open Community Tool"), primary: true },
              },
              {
                Icon: Megaphone, tag: t("Campaign design"), title: "Janman Events Planner",
                desc: t("Plan awareness campaigns and community mobilization with guided workflows."),
                bullets: [
                  t("Build agendas and campaigns inspired by Indian people's movements"),
                  t("Coordinate paralegal and advocate teams on one timeline"),
                  t("Track progress and document impact across districts"),
                ],
                cta: { href: "/events", label: t("Open Events Planner"), primary: false },
              },
            ].map((tool) => (
              <Card key={tool.title} padding="lg" className="flex flex-col">
                <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold w-fit border"
                  style={{ background: "var(--accent-subtle)", color: "var(--accent)", borderColor: "var(--accent-muted)" }}>
                  <tool.Icon size={14} aria-hidden /> {tool.tag}
                </span>
                <h3 className="mt-4 text-xl font-bold text-(--text)">{tool.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-(--muted)">{tool.desc}</p>
                <ul className="mt-4 space-y-2 flex-1">
                  {tool.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2.5 text-sm text-(--text-2)">
                      <span className="mt-2 w-1.5 h-1.5 rounded-full shrink-0" style={{ background: "var(--accent)" }} aria-hidden />
                      {b}
                    </li>
                  ))}
                </ul>
                <div className="mt-6">
                  <Button href={tool.cta.href} variant={tool.cta.primary ? "primary" : "outline"} rightIcon={<ArrowRight size={16} aria-hidden />}>
                    {tool.cta.label}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ── Schemes ──────────────────────────────────────────────────────── */}
      <section aria-labelledby="schemes-title" className="border-b border-(--border) bg-(--bg)">
        <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 py-14 sm:py-20">
          <SectionIntro eyebrow={t("Quick reference")} title={t("Key schemes everyone should know")} id="schemes-title" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SCHEMES.map((scheme) => (
              <Card key={scheme.name} interactive>
                <span className="w-9 h-9 rounded-lg flex items-center justify-center mb-3" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
                  <Landmark size={18} aria-hidden />
                </span>
                <h3 className="text-sm font-bold text-(--text)">{scheme.name}</h3>
                <p className="mt-2 text-xs leading-relaxed text-(--muted)">{t(scheme.detail)}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ── Final CTA ────────────────────────────────────────────────────── */}
      <section aria-labelledby="cta-title" className="bg-(--surface)">
        <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 py-14 sm:py-20">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
            <SectionIntro eyebrow={t("Get started")} title={t("Facing injustice? We're with you.")} id="cta-title" className="mb-0"
              body={t("Fill a short case enquiry and a trained social worker in your district will review it and reach out — usually within 48 hours. Free of cost, fully confidential.")} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Card href="/register">
                <span className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}><UserPlus size={20} aria-hidden /></span>
                <p className="mt-3 text-sm font-bold text-(--text)">{t("File a case enquiry")}</p>
                <p className="mt-1 text-xs text-(--muted)">{t("New here? Tell us what happened — no login needed.")}</p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: "var(--accent)" }}>
                  {t("Start now")} <ArrowRight size={12} aria-hidden />
                </span>
              </Card>
              <Card href={dashboardHref ?? "/login"}>
                <span className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
                  {dashboardHref ? <LayoutDashboard size={20} aria-hidden /> : <LogIn size={20} aria-hidden />}
                </span>
                <p className="mt-3 text-sm font-bold text-(--text)">{dashboardHref ? t("Open your dashboard") : t("Sign in")}</p>
                <p className="mt-1 text-xs text-(--muted)">{t("Staff and registered members — open your dashboard.")}</p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: "var(--accent)" }}>
                  {dashboardHref ? t("Continue") : t("Go to login")} <ArrowRight size={12} aria-hidden />
                </span>
              </Card>
            </div>
          </div>
        </div>
      </section>

      <PublicFooter />
    </main>
  );
}

function SectionIntro({ eyebrow, title, body, id, className }: { eyebrow: string; title: string; body?: string; id: string; className?: string }) {
  return (
    <div className={`max-w-2xl ${className ?? "mb-8 sm:mb-10"}`}>
      <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: "var(--accent)" }}>{eyebrow}</p>
      <h2 id={id} className="font-display mt-2 text-3xl sm:text-4xl font-bold text-(--text) leading-tight">{title}</h2>
      {body && <p className="mt-3 text-(--muted) leading-relaxed">{body}</p>}
    </div>
  );
}
