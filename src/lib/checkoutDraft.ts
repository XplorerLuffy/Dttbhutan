import { blankGuest, type GuestDraft } from "@/lib/guestDetails";

/**
 * What has been typed on the booking page, kept in this tab only (sessionStorage)
 * per departure, so a reload or a trip to the login page loses nothing. Cleared
 * once the booking is sent.
 */
const key = (departureId: string) => `dtt-checkout-draft:${departureId}`;

export function loadGuestDraft(departureId: string): GuestDraft | null {
  try {
    const raw = window.sessionStorage.getItem(key(departureId));
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<GuestDraft>;
    if (!v || !Array.isArray(v.guests) || !Array.isArray(v.sameAddress)) return null;
    return {
      guests: v.guests.map((g) => ({ ...blankGuest(), ...(g as object) })),
      sameAddress: v.sameAddress.map(Boolean),
      paymentMethod: typeof v.paymentMethod === "string" ? v.paymentMethod : "",
      acceptedTerms: v.acceptedTerms === true,
    };
  } catch {
    return null;
  }
}

export function saveGuestDraft(departureId: string, draft: GuestDraft): void {
  try {
    window.sessionStorage.setItem(key(departureId), JSON.stringify(draft));
  } catch {
    // Private windows can refuse storage; the form simply won't survive a reload.
  }
}

export function clearGuestDraft(departureId: string): void {
  try {
    window.sessionStorage.removeItem(key(departureId));
  } catch {
    // nothing to clear
  }
}
