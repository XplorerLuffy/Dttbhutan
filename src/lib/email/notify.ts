import { PAYMENT_LABEL } from "@/lib/payment";
import { bookingDetailsSchema, isGuestDetails } from "@/lib/bookingDetails";
import "server-only";
import { prisma } from "@/lib/prisma";
import { agencyInbox, sendEmail, sendEmails, type EmailMessage } from "@/lib/email/send";
import { isPlaceholderEmail } from "@/lib/adminVendor";
import { INVITE_TTL_DAYS } from "@/lib/invite";
import {
  bookingCancelledToVendor,
  bookingReceivedToTraveler,
  bookingStatusToTraveler,
  contactReceivedToSender,
  contactToAgency,
  customTourReceivedToTraveler,
  customTourToAgency,
  formatBTN,
  formatDateRange,
  guideApplicationReceived,
  guideApplicationToAgency,
  itineraryRequestToAgency,
  loginLinkToVendor,
  newBookingToAgency,
  newBookingToVendor,
  vendorStatusToVendor,
  type RenderedEmail,
} from "@/lib/email/templates";

/**
 * Turns a domain event into the emails it should produce.
 *
 * Callers invoke these *after* their database write has committed — never
 * inside a transaction, where a slow SMTP round trip would hold locks open
 * and a provider outage could roll back a real booking.
 *
 * Every function here swallows its own errors (see `dispatch`): a booking
 * that succeeded must still look like a success to the traveler even if the
 * confirmation email can't go out.
 */

async function dispatch(messages: (EmailMessage | null)[]): Promise<void> {
  const real = messages.filter((m): m is EmailMessage => m !== null);
  if (real.length === 0) return;

  try {
    await sendEmails(real);
  } catch (err) {
    // sendEmail already swallows per-message failures; this is belt-and-braces
    // so a notification can never surface as a failed booking.
    console.error("[email] dispatch failed", err);
  }
}

function to(address: string | null | undefined, rendered: RenderedEmail, replyTo?: string): EmailMessage | null {
  // A listing an admin added without an email has a placeholder address on
  // the reserved .invalid domain — there is nobody to send to.
  if (!address || isPlaceholderEmail(address)) return null;
  return { to: address, ...rendered, ...(replyTo ? { replyTo } : {}) };
}

type BookingWithParties = NonNullable<Awaited<ReturnType<typeof loadBooking>>>;

function loadBooking(bookingId: string) {
  return prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      traveler: true,
      guide: { include: { user: true } },
      roomType: { include: { hotel: { include: { owner: true } } } },
      vehicle: { include: { operator: { include: { owner: true } } } },
      itineraryBooking: { include: { itinerary: true } },
      flightBooking: true,
    },
  });
}

/**
 * What the traveler actually bought, and who (if anyone) supplies it.
 * Package tours and flights have no vendor to notify — the agency and the
 * airline aggregator handle those respectively.
 */
function describeBooking(booking: BookingWithParties): {
  what: string;
  vendorEmail: string | null;
} {
  if (booking.guide) {
    return {
      what: `Guide: ${booking.guide.user.name}`,
      vendorEmail: booking.guide.user.email,
    };
  }
  if (booking.roomType) {
    return {
      what: `${booking.roomType.name} at ${booking.roomType.hotel.name}`,
      vendorEmail: booking.roomType.hotel.owner.email,
    };
  }
  if (booking.vehicle) {
    return {
      what: `${booking.vehicle.type} (${booking.vehicle.plateNumber}) from ${booking.vehicle.operator.businessName}`,
      vendorEmail: booking.vehicle.operator.owner.email,
    };
  }
  if (booking.itineraryBooking) {
    return { what: booking.itineraryBooking.itinerary.title, vendorEmail: null };
  }
  if (booking.flightBooking) {
    const f = booking.flightBooking;
    return {
      what: `Flight ${f.origin} → ${f.destination} (${f.airline} ${f.flightNumber})`,
      vendorEmail: null,
    };
  }
  return { what: "Booking", vendorEmail: null };
}

/** A traveler just made a booking: tell them, the vendor, and the agency. */
export async function notifyBookingCreated(bookingId: string): Promise<void> {
  const booking = await loadBooking(bookingId);
  if (!booking) return;

  const { what, vendorEmail } = describeBooking(booking);
  const dates = formatDateRange(booking.startDate, booking.endDate);
  const total = formatBTN(booking.totalPrice);
  const ref = booking.reference;

  await dispatch([
    to(
      booking.traveler.email,
      bookingReceivedToTraveler({
        travelerName: booking.traveler.name,
        reference: ref,
        what,
        dates,
        total,
        pending: booking.status === "PENDING",
      }),
      agencyInbox() ?? undefined
    ),
    vendorEmail
      ? to(
          vendorEmail,
          newBookingToVendor({
            reference: ref,
            what,
            dates,
            travelerName: booking.traveler.name,
            total,
          })
        )
      : null,
    to(
      agencyInbox(),
      newBookingToAgency({
        reference: ref,
        type: booking.type,
        what,
        dates,
        travelerName: booking.traveler.name,
        travelerEmail: booking.traveler.email,
        total,
        status: booking.status,
        extraRows: travelerRows(booking.itineraryBooking?.details),
      }),
      booking.traveler.email
    ),
  ]);
}

/** The party entered when booking a departure, as rows for the agency's email. */
function travelerRows(details: unknown): { label: string; value: string }[] {
  const parsed = bookingDetailsSchema.safeParse(details);
  if (!parsed.success) return [];
  const d = parsed.data;
  const roomRow = { label: "Rooms", value: d.rooms.map((r, i) => `Room ${i + 1}: ${r.adults} adult${r.adults === 1 ? "" : "s"}, ${r.beds} bed${r.beds === 1 ? "" : "s"}`).join("; ") };
  if (isGuestDetails(d)) {
    const rows = [
      { label: "Guests", value: d.guests.map((g) => `${g.firstName} ${g.lastName} (${g.email})`).join("; ") },
      roomRow,
      ...(d.guests[0].phone ? [{ label: "Phone / WhatsApp", value: d.guests[0].phone }] : []),
      { label: "Lead guest address", value: [d.guests[0].street, d.guests[0].unit, d.guests[0].city, d.guests[0].state, d.guests[0].zip, d.guests[0].country].filter(Boolean).join(", ") },
      { label: "Will pay by", value: PAYMENT_LABEL[d.paymentMethod] },
    ];
    return rows;
  }
  const rows = [
    { label: "Travelers", value: d.travelers.map((t) => `${t.firstName} ${t.lastName} (${t.nationality})`).join("; ") },
    roomRow,
    { label: "Contact", value: `${d.contact.email} · ${d.contact.phone}` },
  ];
  if (d.paymentMethod) rows.push({ label: "Will pay by", value: PAYMENT_LABEL[d.paymentMethod] });
  if (d.requests) rows.push({ label: "Note from traveler", value: d.requests.slice(0, 400) });
  return rows;
}

/**
 * A booking was confirmed, cancelled or completed.
 *
 * The traveler always gets told. A cancellation additionally has to reach
 * the vendor — otherwise a guide turns up for a trip that isn't happening —
 * except when the vendor is the one who cancelled it.
 */
export async function notifyBookingStatusChanged(
  bookingId: string,
  status: "CONFIRMED" | "CANCELLED" | "COMPLETED",
  actorEmail?: string
): Promise<void> {
  const booking = await loadBooking(bookingId);
  if (!booking) return;

  const { what, vendorEmail } = describeBooking(booking);
  const dates = formatDateRange(booking.startDate, booking.endDate);
  const ref = booking.reference;

  const cancelledByVendor = status === "CANCELLED" && actorEmail === vendorEmail;

  await dispatch([
    to(
      booking.traveler.email,
      bookingStatusToTraveler({
        travelerName: booking.traveler.name,
        reference: ref,
        what,
        dates,
        status,
      }),
      agencyInbox() ?? undefined
    ),
    status === "CANCELLED" && vendorEmail && !cancelledByVendor
      ? to(
          vendorEmail,
          bookingCancelledToVendor({
            reference: ref,
            what,
            dates,
            travelerName: booking.traveler.name,
          })
        )
      : null,
    status === "CANCELLED"
      ? to(
          agencyInbox(),
          bookingCancelledToVendor({
            reference: ref,
            what,
            dates,
            travelerName: booking.traveler.name,
          }),
          booking.traveler.email
        )
      : null,
  ]);
}

/** A custom tour enquiry came in: acknowledge it and alert the agency. */
export async function notifyCustomTourRequested(requestId: string): Promise<void> {
  const request = await prisma.customTourRequest.findUnique({
    where: { id: requestId },
    include: { traveler: true, destinations: true },
  });
  if (!request) return;

  const destinations = request.destinations.map((d) => d.name).join(", ") || "Not specified";
  const dates = formatDateRange(request.startDate, request.endDate);
  const estimate = request.estimatedTotalPrice
    ? `${formatBTN(request.estimatedTotalPrice)} total${
        request.estimatedPricePerPerson ? ` (${formatBTN(request.estimatedPricePerPerson)}/person)` : ""
      }`
    : null;

  await dispatch([
    to(
      request.traveler.email,
      customTourReceivedToTraveler({
        travelerName: request.traveler.name,
        destinations,
        dates,
        travelers: request.travelers,
        estimate,
      }),
      agencyInbox() ?? undefined
    ),
    to(
      agencyInbox(),
      customTourToAgency({
        travelerName: request.traveler.name,
        travelerEmail: request.traveler.email,
        destinations,
        dates,
        travelers: request.travelers,
        budget: request.budgetPerPerson ? `${formatBTN(request.budgetPerPerson)}/person` : null,
        estimate,
        notes: request.notes,
      }),
      request.traveler.email
    ),
  ]);
}

/** Someone used the public contact form: acknowledge it and alert the agency. */
export async function notifyContactMessage(messageId: string): Promise<void> {
  const contact = await prisma.contactMessage.findUnique({
    where: { id: messageId },
    include: { traveler: { select: { email: true, role: true } } },
  });
  if (!contact) return;

  await dispatch([
    to(
      contact.email,
      contactReceivedToSender({
        name: contact.name,
        subject: contact.subject,
        message: contact.message,
      }),
      agencyInbox() ?? undefined
    ),
    to(
      agencyInbox(),
      contactToAgency({
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
        subject: contact.subject,
        message: contact.message,
        accountNote: contact.traveler
          ? `Signed in as ${contact.traveler.email} (${contact.traveler.role})`
          : "Not signed in — no account",
      }),
      // Replying to the alert reaches the person who asked, not our own inbox.
      contact.email
    ),
  ]);
}

/**
 * Someone asked for a trip's itinerary from the trip page. Only the agency is
 * emailed — staff send the itinerary to the customer themselves, from their
 * own inbox. The request is also stored as a ContactMessage, so it shows in
 * /chim/enquiries even if this email never arrives.
 */
export async function notifyItineraryRequested(input: {
  customerEmail: string;
  tripTitle: string;
  departure: string | null;
  pdfUrl: string;
  tripUrl: string;
}): Promise<void> {
  await dispatch([
    to(
      agencyInbox(),
      itineraryRequestToAgency(input),
      // Replying to the alert reaches the customer, not our own inbox.
      input.customerEmail
    ),
  ]);
}

/** An admin approved, rejected or suspended a vendor listing: tell the vendor. */
export async function notifyVendorStatusChanged(input: {
  email: string;
  listingName: string;
  status: "APPROVED" | "REJECTED" | "SUSPENDED" | "PENDING";
  adminNote?: string | null;
  /** Set when an approved applicant has no login yet. */
  loginLinkUrl?: string;
}): Promise<void> {
  await dispatch([
    to(
      input.email,
      vendorStatusToVendor({
        listingName: input.listingName,
        status: input.status,
        adminNote: input.adminNote ?? null,
        loginLink: input.loginLinkUrl
          ? { url: input.loginLinkUrl, days: INVITE_TTL_DAYS }
          : undefined,
      }),
      agencyInbox() ?? undefined
    ),
  ]);
}

/**
 * A tour guide applied. The applicant gets a receipt that says no account
 * exists yet; the agency is alerted to review it. The application itself is
 * already saved (and shows in /chim/vendors), so a failed email never fails
 * it.
 */
export async function notifyGuideApplication(guideId: string): Promise<void> {
  const guide = await prisma.guideProfile.findUnique({
    where: { id: guideId },
    include: { user: true },
  });
  if (!guide) return;

  await dispatch([
    to(guide.user.email, guideApplicationReceived({ name: guide.user.name }), agencyInbox() ?? undefined),
    to(
      agencyInbox(),
      guideApplicationToAgency({
        name: guide.user.name,
        email: guide.user.email,
        phone: guide.user.phone ?? "—",
        licenseNumber: guide.licenseNumber,
        languages: guide.languages,
        ratePerDay: guide.ratePerDay.toString(),
      }),
      // Replying to the alert reaches the applicant.
      guide.user.email
    ),
  ]);
}

/**
 * A fresh "set your password" link, sent when an admin asks for one. Says what
 * actually happened, so the admin panel can offer "copy the link" when email
 * isn't going out (no mail settings yet, or the provider refused it).
 */
export async function notifyLoginLink(input: {
  email: string;
  name: string;
  url: string;
}): Promise<"sent" | "not-configured" | "failed" | "no-email"> {
  const message = to(
    input.email,
    loginLinkToVendor({ name: input.name, url: input.url, days: INVITE_TTL_DAYS }),
    agencyInbox() ?? undefined
  );
  if (!message) return "no-email";
  try {
    const result = await sendEmail(message);
    if (!result.ok) return "failed";
    return "skipped" in result ? "not-configured" : "sent";
  } catch (err) {
    console.error("[email] login link failed", err);
    return "failed";
  }
}
