/**
 * A customer's contact record: made by a booking or request, with no login behind it. It is not an
 * account, so the same person can still be taken on as a partner.
 */
export function isContactRecord(user: { role: string; authId: string | null }): boolean {
  return user.role === "TRAVELER" && !user.authId;
}
