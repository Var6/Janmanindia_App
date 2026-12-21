"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { Phone } from "lucide-react";
import { useT } from "@/components/i18n/LanguageProvider";
import { LangToggle } from "./PublicHeader";
import { PUBLIC_CONTACT } from "./contact";
import { cn } from "@/lib/cn";

export interface AuthPanelItem {
  icon: ReactNode;
  title: string;
  body: string;
}

interface Props {
  /** Small accent label above the panel headline. */
  eyebrow: string;
  /** The panel headline — the one sentence that says why this page exists. */
  title: string;
  /** One supporting paragraph under the headline. */
  subtitle: string;
  /** Trust points or steps listed under the headline. */
  items: AuthPanelItem[];
  /** `steps` numbers the items (register), `points` shows their icons (login). */
  itemsAs?: "points" | "steps";
  /** Optional block pinned to the bottom of the panel (privacy note, hint). */
  panelFooter?: ReactNode;
  /** Link shown top-right of the form column ("Already registered? Sign in"). */
  topLink?: { prompt: string; label: string; href: string };
  /** Width of the form column's content. Login is narrow; register is wider. */
  width?: "sm" | "lg";
  children: ReactNode;
}

/**
 * Two-column shell shared by the sign-in and create-account screens.
 *
 * Left: a brand panel that explains the service (hidden below `lg`, where the
 * top bar carries the logo instead). Right: a language toggle, an escape link
 * and the form itself, vertically centred with a slim legal footer. Both
 * columns read from the same design tokens, so the screens follow the theme.
 */
export default function AuthShell({
  eyebrow, title, subtitle, items, itemsAs = "points", panelFooter, topLink, width = "sm", children,
}: Props) {
  const t = useT();
  const tel = PUBLIC_CONTACT.phone.replace(/[^\d+]/g, "");

  return (
    <main className="min-h-dvh bg-(--bg) text-(--text) lg:grid lg:items-start lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      {/* ── Brand panel ─────────────────────────────────────────────────── */}
      <aside
        className="relative hidden lg:flex lg:sticky lg:top-0 lg:h-dvh flex-col justify-between gap-10 p-10 xl:p-14 border-r border-(--border) overflow-hidden"
        style={{
          background: [
            "radial-gradient(720px 420px at 0% 0%, color-mix(in srgb, var(--accent) 16%, transparent), transparent 70%)",
            "radial-gradient(560px 360px at 100% 100%, color-mix(in srgb, var(--accent-2) 14%, transparent), transparent 70%)",
            "var(--bg-secondary)",
          ].join(", "),
        }}>
        <Brand />

        <div className="max-w-md space-y-6">
          <div className="space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: "var(--accent)" }}>{eyebrow}</p>
            <h1 className="font-display text-4xl xl:text-[2.75rem] font-bold leading-[1.08] text-balance">{title}</h1>
            <p className="text-base leading-relaxed text-(--muted)">{subtitle}</p>
          </div>

          <ol className="space-y-4">
            {items.map((it, i) => (
              <li key={it.title} className="flex gap-3.5">
                <span
                  className={cn("shrink-0 flex items-center justify-center rounded-full",
                    itemsAs === "steps" ? "w-8 h-8 text-sm font-bold" : "w-9 h-9")}
                  style={itemsAs === "steps"
                    ? { background: "var(--accent)", color: "var(--accent-contrast)" }
                    : { background: "var(--surface)", color: "var(--accent)", border: "1px solid var(--border)" }}
                  aria-hidden>
                  {itemsAs === "steps" ? i + 1 : it.icon}
                </span>
                <div className="min-w-0 pt-0.5">
                  <p className="font-semibold leading-snug">{it.title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-(--muted)">{it.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-4 text-sm text-(--muted)">
          {panelFooter}
          <p className="flex items-center gap-2">
            <Phone size={14} aria-hidden />
            <span>{t("Need help?")} <a href={`tel:${tel}`} className="font-semibold text-(--text) hover:underline underline-offset-2">{PUBLIC_CONTACT.phone}</a></span>
          </p>
        </div>
      </aside>

      {/* ── Form column ─────────────────────────────────────────────────── */}
      <section className="min-h-dvh flex flex-col">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-8 h-16">
          <div className="lg:hidden"><Brand compact /></div>
          <div className="hidden lg:block text-sm text-(--muted)">
            {topLink ? (
              <>
                {topLink.prompt}{" "}
                <Link href={topLink.href} className="font-semibold hover:underline underline-offset-2" style={{ color: "var(--accent)" }}>
                  {topLink.label} →
                </Link>
              </>
            ) : (
              <Link href="/" className="font-medium hover:text-(--text) transition-colors">← {t("Back to home")}</Link>
            )}
          </div>
          <div className="flex items-center gap-2">
            <LangToggle />
            <Link href="/" className="lg:hidden text-sm font-medium text-(--muted) hover:text-(--text) transition-colors px-1">{t("Home")}</Link>
          </div>
        </div>

        <div className="flex-1 flex flex-col justify-center px-4 sm:px-8 py-6 sm:py-10">
          <div className={cn("w-full mx-auto", width === "lg" ? "max-w-2xl" : "max-w-md")}>
            {children}
            {topLink && (
              <p className="lg:hidden mt-6 text-center text-sm text-(--muted)">
                {topLink.prompt}{" "}
                <Link href={topLink.href} className="font-semibold hover:underline underline-offset-2" style={{ color: "var(--accent)" }}>
                  {topLink.label} →
                </Link>
              </p>
            )}
          </div>
        </div>

        <footer className="px-4 sm:px-8 py-5 text-xs text-(--muted) flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <p>{t("Operated by")} {PUBLIC_CONTACT.org} · Bihar, India</p>
          <nav className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-(--text) transition-colors">{t("Privacy Policy")}</Link>
            <Link href="/terms" className="hover:text-(--text) transition-colors">{t("Terms of Service")}</Link>
            <a href={`tel:${tel}`} className="lg:hidden hover:text-(--text) transition-colors">{PUBLIC_CONTACT.phone}</a>
          </nav>
        </footer>
      </section>
    </main>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  const t = useT();
  return (
    <Link href="/" className="inline-flex items-center gap-2.5 min-w-0" aria-label={t("Janman Legal Aid")}>
      <Image src="/logo.png" alt="" width={compact ? 32 : 40} height={compact ? 32 : 40} priority
        className="rounded-lg object-contain shrink-0" style={{ border: "1px solid var(--border)" }} />
      <span className="leading-none min-w-0">
        <span className={cn("block font-bold text-(--text) tracking-tight", compact ? "text-sm" : "text-base")}>Janman</span>
        <span className="block text-[11px] text-(--muted) uppercase tracking-widest mt-0.5">{t("Legal Aid")}</span>
      </span>
    </Link>
  );
}
