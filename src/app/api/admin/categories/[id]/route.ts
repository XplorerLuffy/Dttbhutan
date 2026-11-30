import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireRole } from "@/lib/auth";
import { categoryLabelSchema } from "@/lib/validation";
import { revalidateSite } from "@/lib/revalidate";

async function admin() {
  try {
    await requireRole("ADMIN");
    return null;
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: 403 });
    throw err;
  }
}

/** Renames a category. The key stays, so saved links and packages are untouched. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await admin();
  if (denied) return denied;
  const { id } = await params;
  const parsed = categoryLabelSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const current = await prisma.tripCategory.findUnique({ where: { id } });
  if (!current) return NextResponse.json({ error: "Category not found" }, { status: 404 });
  const clash = await prisma.tripCategory.findFirst({
    where: { id: { not: id }, label: { equals: parsed.data.label, mode: "insensitive" } },
    select: { id: true },
  });
  if (clash) return NextResponse.json({ error: "There is already a category with that name." }, { status: 409 });

  const updated = await prisma.tripCategory.update({ where: { id }, data: { label: parsed.data.label } });
  revalidateSite();
  return NextResponse.json(updated);
}

/** Removes a category, but only one with no packages in it: they would be left with none. */
export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await admin();
  if (denied) return denied;
  const { id } = await params;

  const current = await prisma.tripCategory.findUnique({ where: { id }, select: { key: true, label: true } });
  if (!current) return NextResponse.json({ error: "Category not found" }, { status: 404 });
  const used = await prisma.itinerary.count({ where: { category: current.key } });
  if (used > 0) {
    return NextResponse.json(
      { error: `${used} package${used === 1 ? " is" : "s are"} in “${current.label}”. Move ${used === 1 ? "it" : "them"} to another category first.` },
      { status: 409 }
    );
  }
  const total = await prisma.tripCategory.count();
  if (total <= 1) return NextResponse.json({ error: "Keep at least one category." }, { status: 409 });

  await prisma.tripCategory.delete({ where: { id } });
  revalidateSite();
  return NextResponse.json({ deleted: true });
}
