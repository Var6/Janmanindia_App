"use client";

import { useEffect } from "react";
import Button from "@/components/ui/Button";
import { useT } from "@/components/i18n/LanguageProvider";

/** Route-segment error boundary (wraps every page below the root layout). */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="min-h-[60dvh] flex items-center justify-center px-5">
      <div className="max-w-md w-full text-center rounded-[var(--radius-card)] border border-(--border) bg-(--surface) p-8" style={{ boxShadow: "var(--shadow-sm)" }}>
        <div className="mx-auto mb-4 w-12 h-12 rounded-xl flex items-center justify-center text-xl font-black" style={{ background: "var(--error-bg)", color: "var(--error-text)" }}>!</div>
        <h1 className="text-lg font-bold text-(--text)">{t("Something went wrong")}</h1>
        <p className="text-sm text-(--muted) mt-2 leading-relaxed">{t("We hit an unexpected error. Your data is safe — try again, or go back to your dashboard.")}</p>
        {error.digest && <p className="text-[11px] text-(--muted-2) mt-3 font-mono">ref: {error.digest}</p>}
        <div className="mt-6 flex flex-col sm:flex-row gap-2 justify-center">
          <Button onClick={() => reset()}>{t("Try again")}</Button>
          <Button variant="outline" href="/dashboard">{t("Go to dashboard")}</Button>
        </div>
      </div>
    </div>
  );
}
