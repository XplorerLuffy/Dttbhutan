import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import CategoryManager from "@/components/admin/CategoryManager";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return null; // the admin layout shows the sign-in form

  const rows = await prisma.tripCategory.findMany({
    orderBy: [{ position: "asc" }, { label: "asc" }],
    include: { _count: { select: { itineraries: true } } },
  });

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold">Categories</h1>
      <p className="mb-6 mt-1 text-sm text-stone-600">
        The kinds of trip you can put a package under. They appear in the package form, in the filters on the Tours page
        and on each package card. Renaming one changes it everywhere; a category can only be removed once no package is in it.
      </p>
      <CategoryManager categories={rows.map((c) => ({ id: c.id, key: c.key, label: c.label, packages: c._count.itineraries }))} />
    </div>
  );
}
