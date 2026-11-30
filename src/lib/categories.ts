import "server-only";
import { prisma } from "@/lib/prisma";

export type TripCategoryView = { key: string; label: string };

/** The categories, in the order the admin set. The table is tiny, so it is read as needed. */
export async function getCategories(): Promise<TripCategoryView[]> {
  const rows = await prisma.tripCategory.findMany({ orderBy: [{ position: "asc" }, { label: "asc" }], select: { key: true, label: true } });
  return rows;
}

/** key → label, for showing a package's category. */
export async function getCategoryLabels(): Promise<Record<string, string>> {
  return Object.fromEntries((await getCategories()).map((c) => [c.key, c.label]));
}
