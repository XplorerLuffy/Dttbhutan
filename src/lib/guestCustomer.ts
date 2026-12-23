import "server-only";
import { prisma } from "@/lib/prisma";
import { isContactRecord } from "@/lib/contactRecord";

/**
 * Customers have no accounts. A booking or request still needs someone to belong to (the admin
 * screens and emails read the name and address from there), so this finds or makes a contact
 * record for the email address. It has no login (`authId` stays null).
 *
 * An existing record is never renamed and its phone never replaced: anyone can type any address
 * into a public form, and earlier bookings show this name. A missing phone is filled in. What was
 * typed this time is kept with the booking or request itself.
 */
export async function findOrCreateCustomer(input: { name: string; email: string; phone?: string }) {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  const phone = input.phone?.trim() || null;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (!existing) return prisma.user.create({ data: { email, name, phone, role: "TRAVELER" } });
  if (!isContactRecord(existing) || existing.phone || !phone) return existing;
  return prisma.user.update({ where: { id: existing.id }, data: { phone } });
}
