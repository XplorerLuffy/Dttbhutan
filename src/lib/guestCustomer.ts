import "server-only";
import { prisma } from "@/lib/prisma";

/**
 * Customers have no accounts. A booking or request still needs someone to belong to (the admin
 * screens and emails read the name and address from there), so this finds or makes a contact
 * record for the email address. It has no login (`authId` stays null).
 *
 * A record that does have a login (a partner, the admin, or an old customer account) is used as it
 * is: a public form must never rename or edit somebody's account.
 */
export async function findOrCreateCustomer(input: { name: string; email: string; phone?: string }) {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  const phone = input.phone?.trim() || null;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (!existing) return prisma.user.create({ data: { email, name, phone, role: "TRAVELER" } });
  if (existing.authId || existing.role !== "TRAVELER") return existing;
  return prisma.user.update({ where: { id: existing.id }, data: { name, phone: phone ?? existing.phone } });
}
