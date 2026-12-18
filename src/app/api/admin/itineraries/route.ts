import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, AuthError } from "@/lib/auth";
import { itineraryAdminSchema } from "@/lib/validation";
import { revalidateHomepage } from "@/lib/revalidate";
import { writeItineraryDaysAndLodgings } from "@/lib/itinerary-write";
import { getCurrentRates } from "@/lib/fx";
import { btnFromUsd } from "@/lib/currency";

export async function POST(req: NextRequest) {
  try {
    await requireRole("ADMIN");

    const body = await req.json().catch(() => null);
    const parsed = itineraryAdminSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }
    const { days, lodgings, photos, ...fields } = parsed.data;
    // Priced in dollars; bookings are charged in Ngultrum at today's rate.
    const usdRate = (await getCurrentRates()).USD;
    const itinerary = {
      ...fields,
      pricePerPerson: btnFromUsd(fields.priceUsd, usdRate),
      singlePriceUsd: fields.singlePriceUsd ?? null,
      singlePricePerPerson: fields.singlePriceUsd ? btnFromUsd(fields.singlePriceUsd, usdRate) : null,
    };

    if (!(await prisma.tripCategory.findUnique({ where: { key: itinerary.category }, select: { id: true } }))) {
      return NextResponse.json({ error: "That category no longer exists. Choose another." }, { status: 400 });
    }

    const existing = await prisma.itinerary.findUnique({ where: { slug: itinerary.slug } });
    if (existing) {
      return NextResponse.json({ error: "That slug is already in use" }, { status: 409 });
    }

    const created = await prisma.$transaction(async (tx) => {
      const row = await tx.itinerary.create({ data: itinerary });
      await writeItineraryDaysAndLodgings(tx, row.id, days, lodgings, photos);
      return row;
    });

    revalidateHomepage();
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    throw err;
  }
}
