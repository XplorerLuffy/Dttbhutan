import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { dashboardPathForRole } from "@/lib/roles";

/** There is no customer dashboard. Partners and the admin are sent to theirs; anyone else home. */
export default async function DashboardPage() {
  const user = await getCurrentUser();
  redirect(user ? dashboardPathForRole(user.role) : "/");
}
