"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, LayoutDashboard, LogIn, Scale, ShieldCheck, Users } from "lucide-react";
import Field, { Input } from "@/components/ui/Field";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Alert from "@/components/ui/Alert";
import IconButton from "@/components/ui/IconButton";
import AuthShell from "@/components/public/AuthShell";
import { PUBLIC_CONTACT } from "@/components/public/contact";
import { useT } from "@/components/i18n/LanguageProvider";

const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  google_denied: "Google sign-in was cancelled.",
  google_invalid_state: "Sign-in session expired — please try again.",
  google_token_invalid: "We couldn't verify your Google account. Please try again.",
  google_unavailable: "Google sign-in is not configured. Use email and password instead.",
  google_callback_error: "Sign-in failed unexpectedly. Please try again or use email and password.",
  db_connect_failed: "Database is unreachable. Please try again in a moment.",
  db_lookup_failed: "Could not look up your account. Please try again.",
  db_upsert_failed: "Could not save your account details. Please try again.",
  token_sign_failed: "Could not finish sign-in. Please try again.",
  account_deactivated: "Your account is deactivated. Contact a superadmin.",
};

interface Props {
  /** When false, the Google button is omitted. Computed on the server from
   *  isGoogleLoginConfigured() so users never see a button that 100% errors. */
  googleEnabled: boolean;
  /** Set when a valid session cookie is already present: we offer the
   *  dashboard first instead of asking the person to sign in again. */
  signedIn?: { name: string; dashboardHref: string } | null;
}

export default function LoginForm({ googleEnabled, signedIn = null }: Props) {
  return (
    <Suspense fallback={null}>
      <LoginFormInner googleEnabled={googleEnabled} signedIn={signedIn} />
    </Suspense>
  );
}

/** Validate a `next` param coming off the URL the same way the server does —
 *  must be an in-app path, must not bounce back to login/register/api. Mirrors
 *  safeNextPath in lib/auth.ts so the URL we generate for the Google button
 *  doesn't get rejected on the server. */
function safeClientNext(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  if (raw.length < 1 || raw.length > 512) return null;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return null;
  if (raw.startsWith("/login") || raw.startsWith("/register") || raw.startsWith("/api/")) return null;
  return raw;
}

function LoginFormInner({ googleEnabled, signedIn }: Props) {
  const t = useT();
  const searchParams = useSearchParams();
  const next = safeClientNext(searchParams.get("next"));
  const googleHref = next
    ? `/api/auth/login-google?next=${encodeURIComponent(next)}`
    : "/api/auth/login-google";
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw]   = useState(false);
  const [error, setError]     = useState("");
  const [loading, setLoading] = useState(false);
  // Signed-in visitors see the "continue" card until they ask for the form.
  const [showForm, setShowForm] = useState(!signedIn);
  // The OAuth callback reports failures through ?error=…; derived at render
  // (not in an effect) and dropped once the person tries the form instead.
  const [urlErrorDismissed, setUrlErrorDismissed] = useState(false);
  const urlError = (() => {
    const code = searchParams.get("error");
    const detail = searchParams.get("detail");
    if (!code || !GOOGLE_ERROR_MESSAGES[code]) return "";
    // When Google auth isn't even wired up on this deployment, drop the
    // banner — the button is already hidden so the message would just be
    // confusing.
    if (code === "google_unavailable" && !googleEnabled) return "";
    const base = GOOGLE_ERROR_MESSAGES[code];
    return detail ? `${base}\n\n[${code}] ${detail}` : base;
  })();
  const shownError = error || (urlErrorDismissed ? "" : urlError);
  const tel = PUBLIC_CONTACT.phone.replace(/[^\d+]/g, "");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!identifier.trim() || !password) { setError(t("Enter your email or mobile number, and your password.")); return; }
    setLoading(true);
    setError("");
    setUrlErrorDismissed(true);
    try {
      // The API accepts `identifier` (email OR mobile number). Emails are
      // lower-cased here so the lookup is case-insensitive; numbers pass as typed.
      const raw = identifier.trim();
      const id = raw.includes("@") ? raw.toLowerCase() : raw;
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: id, password, next }),
      });
      const data = await res.json() as { error?: string; redirectTo?: string };
      if (!res.ok) { setError(data.error ?? t("Invalid credentials.")); setLoading(false); return; }
      // Keep the button in its loading state while the browser navigates —
      // resetting it here made the spinner stop a beat before the dashboard
      // appeared, which read as a broken transition on slow connections.
      window.location.href = data.redirectTo ?? "/";
    } catch {
      setError(t("Network error — please try again."));
      setLoading(false);
    }
  }

  return (
    <AuthShell
      eyebrow={t("Janman Legal Aid")}
      title={t("Justice should not depend on what you can afford.")}
      subtitle={t("One login for every role — community member, social worker, advocate, HR, finance, administrator, director.")}
      items={[
        { icon: <ShieldCheck size={18} aria-hidden />, title: t("Confidential by default"), body: t("Only your social worker and your lawyer can see your case.") },
        { icon: <Scale size={18} aria-hidden />,       title: t("Free, always"),             body: t("No fee at any stage — from the first call to the courtroom.") },
        { icon: <Users size={18} aria-hidden />,       title: t("One team around every case"), body: t("Social workers, advocates and district fellows work on it together.") },
      ]}
      topLink={{ prompt: t("New here?"), label: t("Create an account"), href: "/register" }}
    >
      {signedIn && !showForm ? (
        <Card padding="lg" className="text-center">
          <span className="mx-auto w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>
            <LayoutDashboard size={22} aria-hidden />
          </span>
          <h2 className="font-display mt-4 text-2xl font-bold leading-tight">{t("You're already signed in")}</h2>
          <p className="mt-1.5 text-sm text-(--muted)">{signedIn.name}</p>
          <div className="mt-6 space-y-2">
            <Button full size="lg" href={next ?? signedIn.dashboardHref}>{t("Open your dashboard")}</Button>
            <Button full variant="ghost" onClick={() => setShowForm(true)}>{t("Sign in as someone else")}</Button>
          </div>
        </Card>
      ) : (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color: "var(--accent)" }}>{t("Welcome back")}</p>
          <h2 className="font-display mt-1.5 text-3xl sm:text-[2.125rem] font-bold leading-tight">{t("Sign in to your dashboard")}</h2>
          <p className="mt-2 text-sm text-(--muted)">
            {t("Use the email or mobile number your account was created with.")}
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-5" noValidate>
            <Field label={t("Email or mobile number")} required htmlFor="identifier"
              example="priya.sharma@example.com · 98765 43210">
              <Input id="identifier" type="text" autoComplete="username" inputMode="email" autoCapitalize="none"
                value={identifier} onChange={(e) => setIdentifier(e.target.value)}
                placeholder={t("you@example.com or 98765 43210")} />
            </Field>

            <Field label={t("Password")} required htmlFor="password">
              <div className="relative">
                <Input id="password" type={showPw ? "text" : "password"} autoComplete="current-password"
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••" className="pr-12" />
                <span className="absolute right-1.5 top-1/2 -translate-y-1/2">
                  <IconButton size="sm" noTip onClick={() => setShowPw((v) => !v)}
                    aria-pressed={showPw}
                    label={showPw ? t("Hide password") : t("Show password")}
                    icon={showPw ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />} />
                </span>
              </div>
            </Field>

            {shownError && <Alert tone="error" className="whitespace-pre-line wrap-break-word">{shownError}</Alert>}

            <Button type="submit" full size="lg" loading={loading} leftIcon={<LogIn size={18} aria-hidden />}>
              {loading ? t("Signing in…") : t("Sign in")}
            </Button>

            <p className="text-xs text-(--muted) leading-relaxed">
              {t("Forgot your password?")}{" "}
              {t("Ask your administrator, or call")}{" "}
              <a href={`tel:${tel}`} className="font-semibold text-(--text) hover:underline underline-offset-2">{PUBLIC_CONTACT.phone}</a>.
            </p>
          </form>

          {googleEnabled && (
            <>
              <div className="my-6 flex items-center gap-3 text-[11px] uppercase tracking-widest text-(--muted)">
                <div className="flex-1 h-px bg-(--border)" />
                <span>{t("or")}</span>
                <div className="flex-1 h-px bg-(--border)" />
              </div>

              {/* Google sign-in — janmanindia.org workspace lands on /pending
                  until a superadmin assigns a role; any other Gmail becomes a
                  community member automatically. The `next` query param is
                  passed through to the OAuth route so the user lands back
                  on whichever protected page the proxy bounced them off.
                  Plain <a>, not <Link>: the OAuth route must be a full
                  navigation and must never be prefetched. */}
              <a href={googleHref}
                className="inline-flex items-center justify-center gap-3 w-full h-[var(--control-lg)] rounded-[var(--radius-control)] border border-(--border) bg-(--surface) text-sm font-semibold text-(--text) hover:border-(--accent) hover:text-(--accent) transition-colors">
                <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden>
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.75h3.57c2.08-1.92 3.28-4.74 3.28-8.07z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.75c-.99.66-2.26 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0012 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.12a6.6 6.6 0 010-4.24V7.04H2.18a11 11 0 000 9.92l3.66-2.84z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 002.18 7.04l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/>
                </svg>
                {t("Sign in with Google")}
              </a>
              <p className="mt-2 text-xs text-(--muted)">{t("Staff with a janmanindia.org account: sign in with Google.")}</p>
            </>
          )}

          <div className="mt-8 pt-6 border-t border-(--border) grid gap-3 sm:grid-cols-2">
            <Link href="/register" className="group rounded-[var(--radius-card)] border border-(--border) bg-(--surface) p-4 hover:border-(--accent) transition-colors">
              <p className="text-sm font-semibold text-(--text) group-hover:text-(--accent) transition-colors">{t("Need legal help?")}</p>
              <p className="mt-0.5 text-xs text-(--muted) leading-relaxed">{t("File a free case enquiry — no login needed.")}</p>
            </Link>
            <Link href="/jan-sahayak" className="group rounded-[var(--radius-card)] border border-(--border) bg-(--surface) p-4 hover:border-(--accent) transition-colors">
              <p className="text-sm font-semibold text-(--text) group-hover:text-(--accent) transition-colors">{t("Know your rights")}</p>
              <p className="mt-0.5 text-xs text-(--muted) leading-relaxed">{t("Open the community tool — schemes, helplines, legal steps.")}</p>
            </Link>
          </div>
        </div>
      )}
    </AuthShell>
  );
}
