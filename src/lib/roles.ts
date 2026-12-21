import type { Role } from "@prisma/client";

export const DASHBOARD_PATH_BY_ROLE: Record<Role, string> = {
  // Customers have no accounts; a customer record has no area of its own.
  TRAVELER: "/",
  GUIDE: "/vendor/guide",
  HOTEL_OPERATOR: "/vendor/hotel",
  TRANSPORT_OPERATOR: "/vendor/transport",
  ADMIN: "/chim",
};

export function dashboardPathForRole(role: Role) {
  return DASHBOARD_PATH_BY_ROLE[role] ?? "/";
}
