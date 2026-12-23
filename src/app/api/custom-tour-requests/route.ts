import { NextRequest, NextResponse } from "next/server";
import { findOrCreateCustomer } from "@/lib/guestCustomer";
import { clientIp, createRateLimiter } from "@/lib/rateLimit";
import { prisma } from "@/lib/prisma";
import { customTourRequestSchema } from "@/lib/validation";
import { CustomTourSelectionError, priceCustomTourSelection } from "@/lib/customTour";
import { notifyCustomTourRequested } from "@/lib/email/notify";

/** Open to the public (customers have no accounts), so it is rate limited per address. */
const limited = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 5 });

export async function POST(req: NextRequest) {
  if (limited(clientIp(req))) {
    return NextResponse.json({ error: "Too many requests. Please wait a few minutes, or message us on WhatsApp." }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = customTourRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { contact, destinationIds: chosenDestinations, itineraryId, guideId, roomTypeId, vehicleId, ...rest } = parsed.data;

  // A private-dates request is for one published package: its places come from the package,
  // and the team is told which one in the note.
  let destinationIds = chosenDestinations;
  if (itineraryId) {
    const pkg = await prisma.itinerary.findFirst({
      where: { id: itineraryId, status: "PUBLISHED" },
      select: { title: true, days: { select: { destinationId: true } } },
    });
    if (!pkg) return NextResponse.json({ error: "That package is no longer available." }, { status: 404 });
    destinationIds = Array.from(new Set(pkg.days.map((d) => d.destinationId).filter((id): id is string => Boolean(id))));
    rest.notes = [`Private dates for "${pkg.title}".`, rest.notes?.trim()].filter(Boolean).join(" ");
  }

  let pricing;
  try {
    pricing = await priceCustomTourSelection({
      startDate: rest.startDate,
      endDate: rest.endDate,
      travelers: rest.travelers,
      guideId,
      roomTypeId,
      vehicleId,
    });
  } catch (err) {
    if (err instanceof CustomTourSelectionError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    throw err;
  }

  const customer = await findOrCreateCustomer(contact);
  // The customer record keeps its first name and phone, so what was typed this time goes in the notes.
  const givenName = contact.name.trim() === customer.name ? null : `Name given: ${contact.name.trim()}.`;
  const givenPhone = contact.phone ? `Phone/WhatsApp: ${contact.phone}` : null;
  rest.notes = [rest.notes?.trim(), givenName, givenPhone].filter(Boolean).join(" ") || undefined;
  const request = await prisma.customTourRequest.create({
    data: {
      ...rest,
      travelerId: customer.id,
      destinations: { connect: destinationIds.map((id) => ({ id })) },
      guideId,
      roomTypeId,
      vehicleId,
      roomsNeeded: pricing.roomsNeeded ?? undefined,
      estimatedTotalPrice: pricing.totalPrice || undefined,
      estimatedPricePerPerson: pricing.totalPrice ? pricing.pricePerPerson : undefined,
    },
  });

  await notifyCustomTourRequested(request.id);

  return NextResponse.json({ id: request.id }, { status: 201 });
}
