import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireRole } from "@/lib/auth";
import { travelerProfileSchema } from "@/lib/validation";

/**
 * A traveler edits their own name and phone. The account changed is always the
 * one holding the session: there is no user id in the body and none is read.
 * The email is not here; it is the sign-in address and changes through support.
 */
export async function PUT(req: NextRequest) {
  let user;
  try {
    user = await requireRole("TRAVELER");
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: 401 });
    throw err;
  }
  const parsed = travelerProfileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const row = await prisma.user.update({
    where: { id: user.id },
    data: { name: parsed.data.name, phone: parsed.data.phone || null },
    select: { name: true, phone: true },
  });
  return NextResponse.json(row);
}
