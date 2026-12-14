import { getServerT } from "@/lib/i18n-server";
import { getSessionFromCookies } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/roles";
import Button from "@/components/ui/Button";

export default async function NotFound() {
  const t = await getServerT();
  const session = await getSessionFromCookies();
  const home = session ? (ROLE_HOME[session.role] ?? "/") : "/";
  return (
    <div className="min-h-dvh bg-(--bg) flex items-center justify-center px-5">
      <div className="text-center max-w-sm">
        <div className="w-20 h-20 mx-auto mb-6 rounded-2xl flex items-center justify-center text-4xl font-black" style={{ background: "var(--accent-subtle)", color: "var(--accent)" }}>404</div>
        <h1 className="text-xl font-bold text-(--text) mb-2">{t("Page not found")}</h1>
        <p className="text-sm text-(--muted) mb-8 leading-relaxed">{t("The page you're looking for doesn't exist or you don't have permission to view it.")}</p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button href={home}>{session ? t("Go to dashboard") : t("Go Home")}</Button>
          {!session && <Button variant="outline" href="/login">{t("Sign In")}</Button>}
        </div>
      </div>
    </div>
  );
}
