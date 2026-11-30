import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireRole } from "@/lib/auth";
import { categoryLabelSchema } from "@/lib/validation";
import { uniqueKey } from "@/lib/categoryKey";
import { revalidateSite } from "@/lib/revalidate";

/** Adds a category. Its key is made from the name and never changes afterwards. */
export async function POST(req: NextRequest) {
  try {
    await requireRole("ADMIN");
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: 403 });
    throw err;
  }
  const parsed = categoryLabelSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const rows = await prisma.tripCategory.findMany({ select: { key: true, label: true, position: true } });
  if (rows.some((r) => r.label.toLowerCase() === parsed.data.label.toLowerCase())) {
    return NextResponse.json({ error: "There is already a category with that name." }, { status: 409 });
  }
  const created = await prisma.tripCategory.create({
    data: {
      label: parsed.data.label,
      key: uniqueKey(parsed.data.label, rows.map((r) => r.key)),
      position: rows.reduce((m, r) => Math.max(m, r.position), -1) + 1,
    },
  });
  revalidateSite();
  return NextResponse.json(created, { status: 201 });
}
