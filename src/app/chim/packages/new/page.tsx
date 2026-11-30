import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCurrentRates } from "@/lib/fx";
import { getCategories } from "@/lib/categories";
import ItineraryForm from "@/components/admin/ItineraryForm";

export default async function NewPackagePage() {
  const user = await getCurrentUser();
  if (!user) return null; // the admin layout shows the sign-in form
  if (user.role !== "ADMIN") return null; // the admin layout shows the sign-in form

  const destinations = await prisma.destination.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">New package</h1>
      <ItineraryForm destinations={destinations} categories={await getCategories()} usdRate={(await getCurrentRates()).USD} />
    </div>
  );
}
