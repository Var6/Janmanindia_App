import AppShell from "@/components/shared/AppShell";

// Every staff role can file an expenditure application. Community members can't.
import { STAFF_ROLES } from "@/lib/roles";
const STAFF = [...STAFF_ROLES];

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AppShell allow={STAFF}>{children}</AppShell>;
}
