"use client";

import Link from "next/link";
import Image from "next/image";
import { LayoutDashboard } from "lucide-react";
import Button from "@/components/ui/Button";
import { useLang, useT } from "@/components/i18n/LanguageProvider";
import type { Lang } from "@/lib/i18n";
import { cn } from "@/lib/cn";

interface Props {
  /** When set, the visitor is signed in — the header offers their dashboard
   *  instead of sign-in / register. */
  dashboardHref?: string | null;
  /** `minimal` (login / legal pages): brand + language + "Back to home". */
  variant?: "full" | "minimal";
}

/** Sticky public header shared by the landing and auth pages: brand, EN/हिं
 *  toggle and the two entry points (get help / sign in). */
export default function PublicHeader({ dashboardHref, variant = "full" }: Props) {
  const t = useT();
  return (
    <header className="sticky top-0 z-30 border-b border-(--border) bg-(--surface)/85 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 h-16 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 min-w-0" aria-label={t("Janman Legal Aid")}>
          <Image src="/logo.png" alt="" width={36} height={36} priority
            className="rounded-lg object-contain shrink-0" style={{ border: "1px solid var(--border)" }} />
          <span className="leading-none min-w-0">
            <span className="block text-sm font-bold text-(--text) tracking-tight">Janman</span>
            <span className="block text-[11px] text-(--muted) uppercase tracking-widest mt-0.5">{t("Legal Aid")}</span>
          </span>
        </Link>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <LangToggle />
          {variant === "minimal" ? (
            <Button variant="ghost" size="sm" href="/">{t("Back to home")}</Button>
          ) : dashboardHref ? (
            <Button size="sm" href={dashboardHref} leftIcon={<LayoutDashboard size={16} aria-hidden />}>{t("Open your dashboard")}</Button>
          ) : (
            <>
              <Button variant="ghost" size="sm" href="/login" className="hidden sm:inline-flex">{t("Sign in")}</Button>
              <Button size="sm" href="/register">{t("Get legal help")}</Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/** EN / हिं segmented switch. Writes the `lang` cookie through the provider,
 *  which also refreshes server-rendered strings. */
export function LangToggle() {
  const { lang, setLang } = useLang();
  const t = useT();
  const opts: { code: Lang; label: string; aria: string }[] = [
    { code: "en", label: "EN", aria: "English" },
    { code: "hi", label: "हिं", aria: "हिन्दी" },
  ];
  return (
    <div role="group" aria-label={t("Language")}
      className="inline-flex p-0.5 rounded-[var(--radius-control)] border border-(--border) bg-(--bg-secondary)">
      {opts.map((o) => {
        const active = lang === o.code;
        return (
          <button key={o.code} type="button" onClick={() => setLang(o.code)} aria-pressed={active} aria-label={o.aria}
            className={cn("h-7 min-w-9 px-2 rounded-[calc(var(--radius-control)-2px)] text-xs font-bold transition-colors",
              o.code === "hi" && "lang-hi",
              active ? "bg-(--surface) text-(--text) shadow-[var(--shadow-xs)]" : "text-(--muted) hover:text-(--text)")}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
