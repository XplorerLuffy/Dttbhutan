import { z } from "zod";
import { COUNTRIES } from "@/lib/countries";
import { MAX_ADULTS_PER_ROOM, MAX_BEDS_PER_ROOM, MAX_ROOMS } from "@/lib/guestRooms";
import { PAYMENT_METHODS } from "@/lib/payment";
import { ageOn } from "@/lib/travelerDetails";

/**
 * What each guest tells us on the booking page: name, birth date, gender, email
 * and a postal address, as on the Backroads checkout. One schema serves the page
 * and the server, so a rule can't be enforced in one place and forgotten in the
 * other. (Bookings made earlier carry the older travelerDetails shape, which
 * src/lib/travelerDetails.ts still reads.)
 */
const NAME = new RegExp("^[\\p{L}][\\p{L}\\p{M} .'’-]*$", "u");
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(iso: string): boolean {
  if (!ISO_DATE.test(iso)) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

const name = (label: string) =>
  z.string().trim().min(1, `${label} is required`).max(60, `${label} is too long`).regex(NAME, `${label} can only use letters, spaces, hyphens and apostrophes`);

const required = (label: string, max: number) => z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

export const guestSchema = z.object({
  firstName: name("First name"),
  lastName: name("Last name"),
  dateOfBirth: z
    .string()
    .refine(isRealDate, "Birth date is required")
    .refine((v) => !isRealDate(v) || ageOn(v) >= 18, "Adult guests must be 18 or over")
    .refine((v) => !isRealDate(v) || ageOn(v) <= 110, "Enter a valid birth date"),
  gender: z.enum(["F", "M"], { message: "Gender is required" }),
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address").max(200),
  street: required("Street address", 120),
  unit: z.string().trim().max(30, "Unit is too long").optional().default(""),
  city: required("City", 80),
  country: z.string().refine((v) => COUNTRIES.includes(v), "Country is required"),
  state: required("State/Province", 80),
  zip: z.string().trim().max(20, "Zip code is too long").optional().default(""),
  /** Phone or WhatsApp number; asked of the first guest so the agency can reach them. */
  phone: z
    .string()
    .trim()
    .max(30, "That phone number is too long")
    .regex(/^[\d+()\s.-]*$/, "Use digits, spaces and + ( ) - only")
    .optional()
    .default(""),
});

const roomLayoutSchema = z.object({
  adults: z.number().int().min(1).max(MAX_ADULTS_PER_ROOM),
  beds: z.number().int().min(1).max(MAX_BEDS_PER_ROOM),
});

export const guestDetailsSchema = z
  .object({
    rooms: z.array(roomLayoutSchema).min(1).max(MAX_ROOMS),
    guests: z.array(guestSchema).min(1).max(30),
    paymentMethod: z.enum(PAYMENT_METHODS, { message: "Choose how you will pay" }),
    acceptedTerms: z.literal(true, { message: "Please accept the terms to continue" }),
  })
  .superRefine((d, ctx) => {
    const adults = d.rooms.reduce((n, r) => n + r.adults, 0);
    if (d.guests.length !== adults) ctx.addIssue({ code: "custom", path: ["guests"], message: "The guests don't match the rooms" });
  });

export type GuestDetails = z.infer<typeof guestDetailsSchema>;

/** The page's own shape: everything a string, nothing parsed yet. */
export type GuestDraft = {
  guests: {
    firstName: string;
    lastName: string;
    dateOfBirth: string; // YYYY-MM-DD
    gender: string; // "F" | "M" | ""
    email: string;
    street: string;
    unit: string;
    city: string;
    country: string;
    state: string;
    zip: string;
    phone: string;
  }[];
  /** Per guest: copy guest 1's address into this one and keep it in step. */
  sameAddress: boolean[];
  paymentMethod: string;
  acceptedTerms: boolean;
};

export const blankGuest = () => ({ firstName: "", lastName: "", dateOfBirth: "", gender: "", email: "", street: "", unit: "", city: "", country: "", state: "", zip: "", phone: "" });

export const blankGuestDraft = (count: number): GuestDraft => ({
  guests: Array.from({ length: count }, blankGuest),
  sameAddress: Array.from({ length: count }, () => false),
  paymentMethod: "",
  acceptedTerms: false,
});

const ADDRESS_KEYS = ["street", "unit", "city", "country", "state", "zip"] as const;

/** Applies "same address as guest 1" to every guest that asked for it. */
export function applySameAddress(draft: GuestDraft): GuestDraft {
  const [first] = draft.guests;
  if (!first || !draft.sameAddress.some(Boolean)) return draft;
  return {
    ...draft,
    guests: draft.guests.map((g, i) => (i > 0 && draft.sameAddress[i] ? { ...g, ...Object.fromEntries(ADDRESS_KEYS.map((k) => [k, first[k]])) } : g)),
  };
}

/** Keeps what has been typed when the party changes: extra guests are cut off, new ones added blank. */
export function resizeGuests(draft: GuestDraft, count: number): GuestDraft {
  if (draft.guests.length === count) return draft;
  const guests = draft.guests.slice(0, count);
  const sameAddress = draft.sameAddress.slice(0, count);
  while (guests.length < count) {
    guests.push(blankGuest());
    sameAddress.push(false);
  }
  return { ...draft, guests, sameAddress };
}

export function guestDraftToDetails(draft: GuestDraft, rooms: { adults: number; beds: number }[]) {
  const d = applySameAddress(draft);
  return {
    rooms: rooms.map((r) => ({ adults: r.adults, beds: r.beds })),
    guests: d.guests,
    paymentMethod: (d.paymentMethod || undefined) as (typeof PAYMENT_METHODS)[number] | undefined,
    acceptedTerms: d.acceptedTerms as true,
  };
}

/** Messages for one part of the form, keyed like "guests.0.firstName"; empty when valid. */
export function validateGuestDraft(draft: GuestDraft, rooms: { adults: number; beds: number }[]): Record<string, string> {
  const result = guestDetailsSchema.safeParse(guestDraftToDetails(draft, rooms));
  if (result.success) return {};
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".");
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

/** True when the guests part of the form has no problems (payment and terms are the next step). */
export const guestsValid = (errors: Record<string, string>) => !Object.keys(errors).some((k) => k.startsWith("guests"));
