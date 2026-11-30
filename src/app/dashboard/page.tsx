import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dashboardPathForRole } from "@/lib/roles";
import StatusBadge from "@/components/StatusBadge";
import WelcomeHeader from "@/components/dashboard/WelcomeHeader";
import ProfileCompletionCard from "@/components/dashboard/ProfileCompletionCard";
import TravelStatsPanel from "@/components/dashboard/TravelStatsPanel";
import { profileCompletion } from "@/lib/profileCompletion";
import NextAdventureCard, { type NextAdventureData } from "@/components/dashboard/NextAdventureCard";
import Wishlist, { type SavedTourCard } from "@/components/dashboard/Wishlist";
import UpcomingTrips, { type TripRow } from "@/components/dashboard/UpcomingTrips";
import QuickActions from "@/components/dashboard/QuickActions";
import BookingProgress from "@/components/dashboard/BookingProgress";
import { bookingTimeline, pickNextBooking } from "@/lib/nextAdventure";
import { travelStats } from "@/lib/travelStats";
import { getSiteContent } from "@/lib/content";
import { bhutanHour, greetingForHour } from "@/lib/greeting";
import type { Prisma } from "@prisma/client";

export default async function TravelerDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "TRAVELER") redirect(dashboardPathForRole(user.role));

  const bookings = await prisma.booking.findMany({
    where: { travelerId: user.id },
    orderBy: { startDate: "desc" },
    include: {
      guide: { include: { user: true } },
      roomType: { include: { hotel: true } },
      vehicle: { include: { operator: true } },
      trip: true,
      review: true,
      flightBooking: true,
      payment: true,
      itineraryBooking: {
        include: {
          itinerary: {
            include: { days: { orderBy: { dayNumber: "asc" }, include: { destination: { select: { name: true } } } } },
          },
        },
      },
    },
  });

  const now = new Date();
  const upcoming = bookings.filter((b) => b.endDate >= now && b.status !== "CANCELLED");
  const past = bookings.filter((b) => b.endDate < now || b.status === "CANCELLED");

  const customTourRequests = await prisma.customTourRequest.findMany({
    where: { travelerId: user.id },
    orderBy: { createdAt: "desc" },
    include: { destinations: true },
  });

  // Enquiries and "request places" messages sent while signed in. Only those
  // tied to this account by id: matching on email alone would let anyone who
  // signs up with someone else's address read that person's replies.
  const enquiries = await prisma.contactMessage.findMany({
    where: { travelerId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      departure: { include: { itinerary: { select: { title: true, slug: true } } } },
      replies: {
        where: { status: "SENT" },
        orderBy: { createdAt: "asc" },
        select: { id: true, subject: true, body: true, createdAt: true },
      },
    },
  });

  const saved = await prisma.savedTour.findMany({
    where: { userId: user.id, itinerary: { status: "PUBLISHED" } },
    orderBy: { createdAt: "desc" },
    include: {
      itinerary: {
        include: { days: { orderBy: { dayNumber: "asc" }, include: { destination: { select: { name: true } } } } },
      },
    },
  });
  const ratings = await prisma.review.groupBy({
    by: ["targetId"],
    where: { targetType: "ITINERARY", targetId: { in: saved.map((s) => s.itineraryId) } },
    _avg: { rating: true },
    _count: { _all: true },
  });
  const CATEGORY: Record<string, string> = { TREKKING: "Trekking", CULTURAL: "Cultural Journey", WILDLIFE: "Wildlife", HONEYMOON: "Honeymoon" };
  const savedCards: SavedTourCard[] = saved.map((s) => {
    const r = ratings.find((x) => x.targetId === s.itineraryId);
    const it = s.itinerary;
    return {
      itineraryId: it.id,
      slug: it.slug,
      title: it.title,
      imageUrl: it.coverPhotoUrl,
      category: CATEGORY[it.category] ?? it.category,
      destination: placesOf(it.days),
      durationDays: it.durationDays,
      priceBTN: Number(it.pricePerPerson),
      priceUsd: it.priceUsd === null ? null : Number(it.priceUsd),
      rating: r?._avg.rating ?? null,
      reviewCount: r?._count._all ?? 0,
    };
  });

  const content = await getSiteContent();
  const nextBooking = pickNextBooking(
    bookings.map((b) => ({
      ...b,
      totalPrice: Number(b.totalPrice),
      payment: b.payment && { ...b.payment, amount: Number(b.payment.amount) },
    })),
    now
  );
  const nextRow = nextBooking && bookings.find((b) => b.id === nextBooking.id)!;
  const next: NextAdventureData | null = nextRow && {
    id: nextRow.id,
    title: nextRow.itineraryBooking?.itinerary.title ?? bookingLabel(nextRow),
    imageUrl: nextRow.itineraryBooking?.itinerary.coverPhotoUrl ?? null,
    destination: destinationLine(nextRow),
    status: nextRow.status,
    paymentLabel: nextRow.payment ? nextRow.payment.status.charAt(0) + nextRow.payment.status.slice(1).toLowerCase() : null,
    startDate: nextRow.startDate,
    endDate: nextRow.endDate,
    createdAt: nextRow.createdAt,
    durationDays: nextRow.itineraryBooking?.itinerary.durationDays ?? 0,
    travelers: nextRow.itineraryBooking?.travelers ?? null,
  };
  const tripRows: TripRow[] = [...upcoming]
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime())
    .map((b) => {
      const it = b.itineraryBooking?.itinerary;
      return {
        id: b.id,
        title: it?.title ?? bookingLabel(b),
        imageUrl: it?.coverPhotoUrl ?? null,
        destination: it ? destinationLine(b).replace(/, Bhutan$/, "") : null,
        startDate: b.startDate,
        endDate: b.endDate,
        durationDays: it?.durationDays ?? Math.round((b.endDate.getTime() - b.startDate.getTime()) / 86_400_000) + 1,
        travelers: b.itineraryBooking?.travelers ?? null,
        status: b.status,
      };
    });
  const completion = profileCompletion(user);
  const stats = travelStats(bookings, now, savedCards.length);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <WelcomeHeader
        name={user.name}
        initialGreeting={greetingForHour(bhutanHour())}
        imageUrl={content("dashboard.header.image")}
      />

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <ProfileCompletionCard completion={completion} />
        </div>
        <div className="lg:col-span-3">
          <TravelStatsPanel stats={stats} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-10">
        <div className={nextBooking ? "lg:col-span-7" : "lg:col-span-10"}>
          <NextAdventureCard data={next} />
        </div>
        {nextBooking && (
          <div className="lg:col-span-3">
            <BookingProgress steps={bookingTimeline(nextBooking)} href={`/dashboard/bookings/${nextBooking.id}`} />
          </div>
        )}
      </div>

      <QuickActions />

      <UpcomingTrips trips={tripRows} />

      <Wishlist initial={savedCards} />

      {enquiries.length > 0 && (
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="font-display text-lg font-semibold">Trip requests &amp; messages</h2>
          <p className="mb-3 mt-0.5 text-sm text-stone-500">
            Places you&apos;ve asked us to hold and questions you&apos;ve sent. We reply by email, and the
            answer appears here too.
          </p>
          <ul className="divide-y divide-stone-100">
            {enquiries.map((q) => {
              const trip = q.departure?.itinerary.title;
              const dates = q.departure
                ? `${fmtDate(q.departure.startDate)} → ${fmtDate(q.departure.endDate)}`
                : null;
              const replied = q.replies.length > 0;
              return (
                <li key={q.id} className="py-3.5 first:pt-0 last:pb-0">
                  <details className="group">
                    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-x-4 gap-y-1">
                      <span className="min-w-0 flex-1 basis-56">
                        <span className="block text-sm font-semibold text-stone-900">
                          {trip ?? q.subject ?? "Message to our team"}
                        </span>
                        <span className="block text-xs text-stone-500">
                          {dates ? `${dates} · ` : ""}Sent {fmtDate(q.createdAt)}
                        </span>
                      </span>
                      <span className={enquiryBadge(q.status, replied).className}>{enquiryBadge(q.status, replied).label}</span>
                    </summary>
                    <div className="mt-3 space-y-3 rounded-xl bg-stone-50 p-4 text-sm">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Your message</p>
                        <p className="mt-1 whitespace-pre-line text-stone-700">{q.message}</p>
                      </div>
                      {q.replies.map((r) => (
                        <div key={r.id} className="border-l-4 border-gold-500 pl-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                            Our reply · {fmtDate(r.createdAt)}
                          </p>
                          <p className="mt-1 whitespace-pre-line text-stone-700">{r.body}</p>
                        </div>
                      ))}
                      {!replied && q.status !== "CLOSED" && (
                        <p className="text-stone-500">We haven&apos;t replied yet — usually within one working day.</p>
                      )}
                      {q.departure && (
                        <Link href={`/packages/${q.departure.itinerary.slug}`} className="inline-block font-medium text-brand-700 hover:underline">
                          View the trip →
                        </Link>
                      )}
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Section id="upcoming-trips" title="Upcoming & active" bookings={upcoming} />
      <Section id="past-trips" title="Past & cancelled" bookings={past} />

      {customTourRequests.length > 0 && (
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="mb-3 font-display text-lg font-semibold">Custom tour requests</h2>
          <ul className="divide-y divide-stone-100">
            {customTourRequests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-stone-900">
                    {r.destinations.map((d) => d.name).join(", ")}
                  </p>
                  <p className="text-xs text-stone-500">
                    {r.startDate.toDateString()} → {r.endDate.toDateString()} · {r.travelers} traveler
                    {r.travelers > 1 ? "s" : ""}
                  </p>
                </div>
                <StatusBadge status={r.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const fmtDate = (d: Date) =>
  d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function enquiryBadge(status: string, replied: boolean) {
  if (status === "CLOSED") return { label: "Closed", className: "badge-suspended" };
  if (replied) return { label: "We've replied", className: "badge-approved" };
  if (status === "IN_PROGRESS") return { label: "Being handled", className: "badge-pending" };
  return { label: "Received", className: "badge-pending" };
}

type BookingRow = Prisma.BookingGetPayload<{
  include: {
    guide: { include: { user: true } };
    roomType: { include: { hotel: true } };
    vehicle: { include: { operator: true } };
    trip: true;
    review: true;
    flightBooking: true;
    payment: true;
    itineraryBooking: {
      include: { itinerary: { include: { days: { include: { destination: { select: { name: true } } } } } } };
    };
  };
}>;

function Section({ id, title, bookings }: { id: string; title: string; bookings: BookingRow[] }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="mb-3 font-display text-lg font-semibold">{title}</h2>
      {bookings.length === 0 ? (
        <p className="rounded-xl bg-stone-50 px-4 py-6 text-center text-sm text-stone-500">Nothing here yet.</p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {bookings.map((b) => (
            <li key={b.id}>
              <Link
                href={`/dashboard/bookings/${b.id}`}
                className="-mx-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl px-2 py-3.5 hover:bg-stone-50"
              >
                <span className="min-w-0 flex-1 basis-56">
                  <span className="block text-sm font-semibold text-stone-900">{bookingLabel(b)}</span>
                  <span className="block text-xs text-stone-500">
                    <span className="font-mono">{b.reference}</span> · {b.startDate.toDateString()} →{" "}
                    {b.endDate.toDateString()}
                  </span>
                </span>
                <span className="text-right">
                  <StatusBadge status={b.status} />
                  {b.type === "VEHICLE" && b.trip && (
                    <span className="mt-1 block text-xs text-brand-700">Live tracking available</span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function placesOf(days: { destination: { name: string } | null }[]) {
  const names: string[] = [];
  for (const d of days) if (d.destination && !names.includes(d.destination.name)) names.push(d.destination.name);
  return (names.length > 3 ? [names[0], names[names.length - 1]] : names).join(" → ");
}

/** "Paro → Thimphu, Bhutan" from the distinct places the itinerary's days are in, in order. */
function destinationLine(b: BookingRow) {
  const names: string[] = [];
  for (const d of b.itineraryBooking?.itinerary.days ?? []) {
    const n = d.destination?.name;
    if (n && names[names.length - 1] !== n && !names.includes(n)) names.push(n);
  }
  if (names.length === 0) return "Bhutan";
  const shown = names.length > 3 ? [names[0], names[names.length - 1]] : names;
  return `${shown.join(" → ")}, Bhutan`;
}

function bookingLabel(b: BookingRow) {
  if (b.type === "GUIDE") return `Guide: ${b.guide?.user.name}`;
  if (b.type === "HOTEL") return `Hotel: ${b.roomType?.hotel.name} (${b.roomType?.name})`;
  if (b.type === "FLIGHT")
    return `Flight: ${b.flightBooking?.origin} → ${b.flightBooking?.destination} (${b.flightBooking?.airline})`;
  if (b.type === "ITINERARY") return `Package: ${b.itineraryBooking?.itinerary.title}`;
  return `Transport: ${b.vehicle?.operator.businessName} (${b.vehicle?.type})`;
}
