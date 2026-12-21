"use client";

import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { useT } from "@/components/i18n/LanguageProvider";
import { PUBLIC_CONTACT } from "./contact";

const LINKS = [
  { href: "/jan-sahayak", label: "Community" },
  { href: "/register",    label: "Get help" },
  { href: "/login",       label: "Sign in" },
  { href: "/privacy",     label: "Privacy Policy" },
  { href: "/terms",       label: "Terms of Service" },
];

/** Public footer: contact, offices, the links Google's verification crawler
 *  follows (/privacy, /terms) and the copyright line. `compact` drops the
 *  office block for auth pages. */
export default function PublicFooter({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const tel = PUBLIC_CONTACT.phone.replace(/[^\d+]/g, "");
  return (
    <footer className="border-t border-(--border) bg-(--bg)">
      <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 py-8 sm:py-10 text-sm text-(--muted)">
        {compact ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>{t("Operated by")} {PUBLIC_CONTACT.org} · Bihar, India</p>
            <FooterLinks t={t} />
          </div>
        ) : (
          <div className="grid gap-8 md:grid-cols-[1.2fr_1fr_1fr]">
            <div className="space-y-3">
              <p className="text-base font-bold text-(--text)">{t("Janman Legal Aid")}</p>
              <p className="max-w-sm leading-relaxed">{t("Operated by")} {PUBLIC_CONTACT.org} · Bihar, India</p>
              <ul className="space-y-1.5">
                <li>
                  <a href={`mailto:${PUBLIC_CONTACT.email}`} className="inline-flex items-center gap-2 hover:text-(--text) transition-colors">
                    <Mail size={14} aria-hidden /> {PUBLIC_CONTACT.email}
                  </a>
                </li>
                <li>
                  <a href={`tel:${tel}`} className="inline-flex items-center gap-2 hover:text-(--text) transition-colors">
                    <Phone size={14} aria-hidden /> {PUBLIC_CONTACT.phone}
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-(--accent) mb-3">{t("Offices")}</p>
              <ul className="space-y-2.5">
                {PUBLIC_CONTACT.offices.map((o) => (
                  <li key={o.city} className="flex items-start gap-2 leading-snug">
                    <MapPin size={14} className="mt-0.5 shrink-0" aria-hidden />
                    <span><span className="font-semibold text-(--text)">{o.city}</span> · {o.address}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-(--accent) mb-3">{t("Links")}</p>
              <FooterLinks t={t} column />
            </div>
          </div>
        )}
        <p className="mt-6 pt-4 border-t border-(--border) text-xs">
          {t("© 2026 Janman People's Foundation. All rights reserved.")}
        </p>
      </div>
    </footer>
  );
}

function FooterLinks({ t, column }: { t: (s: string) => string; column?: boolean }) {
  return (
    <ul className={column ? "space-y-2" : "flex flex-wrap gap-x-5 gap-y-2"}>
      {LINKS.map((l) => (
        <li key={l.href}>
          <Link href={l.href} className="hover:text-(--text) hover:underline underline-offset-2 transition-colors">{t(l.label)}</Link>
        </li>
      ))}
    </ul>
  );
}
