import { getSessionFromCookies } from "@/lib/auth";
import { ROLE_HOME } from "@/lib/roles";
import RegisterForm from "./RegisterForm";

/** Server shell for the public create-account / case-enquiry screen. A
 *  visitor who already holds a session is told so (they may still be filing
 *  on someone else's behalf, so the form stays available). */
export default async function RegisterPage() {
  const session = await getSessionFromCookies();
  const signedIn = session
    ? { name: session.name, dashboardHref: session.role === "pending" ? "/pending" : (ROLE_HOME[session.role] ?? "/dashboard") }
    : null;
  return <RegisterForm signedIn={signedIn} />;
}
