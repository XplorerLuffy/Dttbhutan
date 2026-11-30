import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dashboardPathForRole } from "@/lib/roles";
import { initialsOf } from "@/lib/greeting";
import { travelStats } from "@/lib/travelStats";
import ProfileSettings from "@/components/dashboard/ProfileSettings";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Profile & Settings", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "TRAVELER") redirect(dashboardPathForRole(user.role));

  const bookings = await prisma.booking.findMany({
    where: { travelerId: user.id },
    select: { status: true, endDate: true },
  });
  const trips = travelStats(bookings).completed;
  const first = user.name.trim().split(/\s+/)[0];

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-300 pb-5">
        <div className="flex items-center gap-4">
          <span aria-hidden className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-100 font-display text-2xl font-bold text-brand-800">
            {initialsOf(user.name)}
          </span>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#18334D]">Hello, {first}</h1>
            <p className="text-sm text-stone-600">{user.email}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="font-display text-xl font-bold uppercase tracking-wide text-[#18334D]">
            {trips} {trips === 1 ? "trip" : "trips"} taken
          </p>
          <Link href="/packages" className="text-sm text-brand-800 underline underline-offset-2">
            Start planning your next trip
          </Link>
          <p>
            <Link href="/dashboard" className="text-sm font-semibold text-brand-800 hover:underline">
              Return to My Trips ›
            </Link>
          </p>
        </div>
      </header>

      <ProfileSettings name={user.name} email={user.email} phone={user.phone ?? ""} />

      <section className="rounded-xl bg-stone-100 px-6 py-7 text-center">
        <h2 className="font-display text-lg font-bold text-[#18334D]">Not finding what you&apos;re looking for?</h2>
        <p className="mt-1 text-sm text-stone-700">
          Visit our{" "}
          <Link href="/faq" className="font-semibold text-brand-800 underline">
            Help Center
          </Link>{" "}
          for answers to frequently asked questions, or{" "}
          <Link href="/contact" className="font-semibold text-brand-800 underline">
            contact us
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
