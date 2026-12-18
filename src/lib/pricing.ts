import { defaultRooms } from "@/lib/guestRooms";

/**
 * Packages are priced per person sharing a room (the "double" price). A room with one adult
 * pays a single supplement on top: the package's single price minus its double price. Both are
 * set in the admin; with no single price there is no supplement.
 *
 * Kept in one place because the trip page, the booking panel, the booking page and the server
 * all have to arrive at the same total.
 */

/** The extra per person for a room with one adult; never negative. */
export function singleSupplement(double: number, single: number | null | undefined): number {
  return single == null ? 0 : Math.max(0, single - double);
}

/** The cost of a party's rooms: each adult pays `double`, and a room with just one adult adds the supplement. */
export function roomsTotal(rooms: { adults: number }[], double: number, supplement: number): number {
  return rooms.reduce((sum, r) => sum + r.adults * double + (r.adults === 1 ? supplement : 0), 0);
}

/** When only counts are known (no room layout), spread the party as the booking panel would. */
export function roomsFromCounts(adults: number, rooms: number): { adults: number }[] {
  return defaultRooms(adults, rooms);
}
