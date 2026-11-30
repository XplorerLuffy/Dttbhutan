import type { Room } from "@/lib/guestRooms";

/**
 * The rooms chosen in the Select Guests & Rooms panel, kept in this browser tab
 * only (sessionStorage), per departure, so a reload or a trip to the login page
 * comes back to the same choice. (What is typed on the booking page is kept by
 * src/lib/checkoutDraft.ts.)
 */
const key = (departureId: string) => `dtt-booking-draft:${departureId}`;

export type SavedBooking = { rooms: Room[] };

export function loadSaved(departureId: string): SavedBooking | null {
  try {
    const raw = window.sessionStorage.getItem(key(departureId));
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<SavedBooking>;
    if (!v || !Array.isArray(v.rooms)) return null;
    const rooms = v.rooms
      .filter((r) => r && Number.isInteger(r.adults) && Number.isInteger(r.beds))
      .map((r, i) => ({ id: `saved-${i}`, adults: r.adults, beds: r.beds }));
    return rooms.length === 0 ? null : { rooms };
  } catch {
    return null;
  }
}

export function save(departureId: string, value: SavedBooking): void {
  try {
    window.sessionStorage.setItem(key(departureId), JSON.stringify(value));
  } catch {
    // Private windows can refuse storage; the choice simply won't survive a reload.
  }
}
