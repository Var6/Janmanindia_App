import { isGoogleLoginConfigured } from "@/lib/google-login";
import { getSessionFromCookies } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/roles";
import LoginForm from "./LoginForm";

/** Server-rendered shell — checks env once at request time and only renders
 *  the Google sign-in button when an OAuth client is actually configured.
 *  The form itself stays client-side for the email/password flow. A visitor
 *  who already holds a valid session is offered their dashboard first (no
 *  redirect — they can still sign in as someone else). */
export default async function LoginPage() {
  const session = await getSessionFromCookies();
  const signedIn = session
    ? { name: session.name, dashboardHref: session.role === "pending" ? "/pending" : (ROLE_HOME[session.role] ?? "/dashboard") }
    : null;
  return <LoginForm googleEnabled={isGoogleLoginConfigured()} signedIn={signedIn} />;
}
