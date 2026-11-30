import { z } from "zod";
import { guestDetailsSchema, type GuestDetails } from "@/lib/guestDetails";
import { travelerDetailsSchema, type TravelerDetails } from "@/lib/travelerDetails";

/**
 * The details stored with a departure booking come in two shapes: the guest
 * checkout page (guests with address and gender) and the older traveler form.
 * New bookings use the first; stored ones may carry the second, and both must
 * keep reading.
 */
export const bookingDetailsSchema = z.union([guestDetailsSchema, travelerDetailsSchema]);
export type BookingDetails = GuestDetails | TravelerDetails;

export const isGuestDetails = (d: BookingDetails): d is GuestDetails => "guests" in d;

/** The party the details describe. */
export function detailsParty(d: BookingDetails): { travelers: number; rooms: number } {
  return { travelers: isGuestDetails(d) ? d.guests.length : d.travelers.length, rooms: d.rooms.length };
}

/** Why the details cannot belong to this party, or null when they fit. */
export function detailsMismatch(d: BookingDetails, travelers: number, rooms?: number): string | null {
  const p = detailsParty(d);
  if (p.travelers !== travelers) return "The guest details don't match the number of travelers.";
  if (rooms !== undefined && p.rooms !== rooms) return "The guest details don't match the number of rooms.";
  return null;
}
