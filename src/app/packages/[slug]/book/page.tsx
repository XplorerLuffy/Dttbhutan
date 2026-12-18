import { notFound, redirect } from "next/navigation";
import { singleSupplement } from "@/lib/pricing";
import { startOfToday } from "date-fns";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteContent } from "@/lib/content";
import { resolveDepartureBooking } from "@/lib/departureBooking";
import { parseRoomsParam, validateRooms } from "@/lib/guestRooms";
import type { PaymentCopy } from "@/lib/payment";
import CheckoutClient from "@/components/booking/CheckoutClient";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Book your trip", robots: { index: false, follow: false } };

/**
 * The booking page: guests, then payment. Reached from the Select Guests & Rooms
 * panel with `?departure=…&rooms=2.1,1.1` (adults.beds per room). Booking needs a
 * traveler account, so anyone else is sent to log in and brought back to the
 * tour with the panel open. Nothing here trusts the address: the departure,
 * its price and the room layout are all checked again.
 */
export default async function BookPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ departure?: string; rooms?: string }>;
}) {
  const { slug } = await params;
  const { departure: departureId, rooms: roomsParam } = await searchParams;

  const tourBack = `/packages/${slug}`;
  const rooms = parseRoomsParam(roomsParam);
  const back = `${tourBack}?departure=${encodeURIComponent(departureId ?? "")}&adults=${rooms?.reduce((n, r) => n + r.adults, 0) ?? 2}&rooms=${rooms?.length ?? 1}&book=1#dates`;

  const user = await getCurrentUser();
  if (!user || user.role !== "TRAVELER") redirect(`/login?reason=booking&next=${encodeURIComponent(back)}`);

  const itinerary = await prisma.itinerary.findUnique({
    where: { slug },
    select: { id: true, title: true, slug: true, status: true, coverPhotoUrl: true, durationDays: true, pricePerPerson: true, priceUsd: true, singlePricePerPerson: true, singlePriceUsd: true, maxGroupSize: true },
  });
  if (!itinerary || itinerary.status !== "PUBLISHED") notFound();
  if (!departureId || !rooms) redirect(`${tourBack}#dates`);

  const departure = await prisma.departure.findUnique({ where: { id: departureId } });
  const travelers = rooms.reduce((n, r) => n + r.adults, 0);
  const facts = departure
    ? resolveDepartureBooking(
        { itineraryId: departure.itineraryId, startDate: departure.startDate, endDate: departure.endDate, priceOverride: departure.priceOverride === null ? null : Number(departure.priceOverride), status: departure.status },
        { id: itinerary.id, pricePerPerson: Number(itinerary.pricePerPerson), maxGroupSize: itinerary.maxGroupSize },
        travelers
      )
    : null;
  if (!departure || !facts || !facts.ok || validateRooms(rooms.map((r, i) => ({ id: `r${i}`, ...r })), itinerary.maxGroupSize).length > 0 || departure.startDate < startOfToday()) {
    redirect(`${tourBack}#dates`);
  }

  const content = await getSiteContent();
  const paymentCopy: PaymentCopy = {
    intro: content("booking.payment.intro"),
    next: content("booking.payment.next"),
    methods: {
      BANK_TRANSFER: content("booking.payment.bankTransfer"),
      MOBILE_WALLET: content("booking.payment.mobileWallet"),
      CASH: content("booking.payment.cash"),
    },
  };
  const iso = (d: Date) => d.toISOString().slice(0, 10);

  return (
    <CheckoutClient
      slug={itinerary.slug}
      itineraryId={itinerary.id}
      tripTitle={itinerary.title}
      tripImage={itinerary.coverPhotoUrl}
      durationDays={itinerary.durationDays}
      departure={{ id: departure.id, startDate: iso(facts.startDate), endDate: iso(facts.endDate), price: facts.pricePerPerson, priceUsd: departure.priceOverride === null && itinerary.priceUsd !== null ? Number(itinerary.priceUsd) : null,
        supplement: singleSupplement(Number(itinerary.pricePerPerson), itinerary.singlePricePerPerson === null ? null : Number(itinerary.singlePricePerPerson)),
        supplementUsd:
          itinerary.priceUsd !== null && itinerary.singlePriceUsd !== null ? singleSupplement(Number(itinerary.priceUsd), Number(itinerary.singlePriceUsd)) : null,
      }}
      rooms={rooms}
      paymentCopy={paymentCopy}
      lead={{ name: user.name, email: user.email }}
    />
  );
}
