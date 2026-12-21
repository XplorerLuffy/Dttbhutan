import { NextRequest, NextResponse } from "next/server";
import { bookingSchema } from "@/lib/validation";
import { createBooking, BookingConflictError, BookingNotFoundError } from "@/lib/booking";
import { notifyBookingCreated } from "@/lib/email/notify";
import { isGuestDetails } from "@/lib/bookingDetails";
import { findOrCreateCustomer } from "@/lib/guestCustomer";
import { clientIp, createRateLimiter } from "@/lib/rateLimit";

/** Open to the public (customers have no accounts), so it is rate limited per address. */
const limited = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 8 });

export async function POST(req: NextRequest) {
  if (limited(clientIp(req))) {
    return NextResponse.json({ error: "Too many requests. Please wait a few minutes, or message us on WhatsApp." }, { status: 429 });
  }

  const parsed = bookingSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  // Only package bookings from the booking page; guides, rooms and vehicles are asked for by message.
  const input = parsed.data;
  if (input.type !== "ITINERARY" || !input.details || !isGuestDetails(input.details)) {
    return NextResponse.json({ error: "Please book from the tour's booking page." }, { status: 400 });
  }

  const lead = input.details.guests[0];
  const customer = await findOrCreateCustomer({ name: `${lead.firstName} ${lead.lastName}`, email: lead.email, phone: lead.phone });

  try {
    const booking = await createBooking(customer.id, input);
    await notifyBookingCreated(booking.id);
    return NextResponse.json({ id: booking.id, reference: booking.reference }, { status: 201 });
  } catch (err) {
    if (err instanceof BookingConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    if (err instanceof BookingNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    throw err;
  }
}
