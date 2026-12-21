"use client";

import Link from "next/link";
import { roomsTotal } from "@/lib/pricing";
import { useEffect, useMemo, useRef, useState } from "react";
import { format, parseISO } from "date-fns";
import Money from "@/components/Money";
import { bookDeparture } from "@/lib/bookDeparture";
import { clearGuestDraft, loadGuestDraft, saveGuestDraft } from "@/lib/checkoutDraft";
import { COUNTRIES } from "@/lib/countries";
import {
  applySameAddress,
  blankGuestDraft,
  guestDraftToDetails,
  guestsValid,
  resizeGuests,
  validateGuestDraft,
  type GuestDraft,
} from "@/lib/guestDetails";
import { roomsToParam } from "@/lib/guestRooms";
import { formatUsd } from "@/lib/currency";
import { whatsappLink } from "@/lib/whatsapp";
import { PAYMENT_LABEL, PAYMENT_METHODS, isPaymentMethod, type PaymentCopy } from "@/lib/payment";

type Props = {
  slug: string;
  itineraryId: string;
  tripTitle: string;
  tripImage: string | null;
  durationDays: number;
  departure: { id: string; startDate: string; endDate: string; price: number; priceUsd?: number | null; supplement?: number; supplementUsd?: number | null };
  rooms: { adults: number; beds: number }[];
  paymentCopy: PaymentCopy;
  /** The agency's WhatsApp number; empty hides the button. */
  whatsapp: string;
};

type Step = "guests" | "payment";
type Sent = { id: string; reference: string };

const label = "block text-[11px] font-bold uppercase tracking-wider";
const input =
  "w-full border-0 border-b bg-transparent px-0 py-1.5 text-sm text-stone-900 outline-none placeholder:text-stone-400 focus:ring-0 disabled:text-stone-500";

function dates(start: string, end: string) {
  const a = parseISO(start);
  const b = parseISO(end);
  return `${format(a, "MMM dd")} - ${format(b, "MMM dd, yyyy")} (${format(a, "EEE")}-${format(b, "EEE")})`;
}

export default function CheckoutClient({ slug, itineraryId, tripTitle, tripImage, durationDays, departure, rooms, paymentCopy, whatsapp }: Props) {
  const travelers = rooms.reduce((n, r) => n + r.adults, 0);
  const tourHref = `/packages/${slug}?departure=${departure.id}&adults=${travelers}&rooms=${rooms.length}&book=1#dates`;

  const [draft, setDraftState] = useState<GuestDraft>(() => blankGuestDraft(travelers));
  const [step, setStep] = useState<Step>("guests");
  const [showErrors, setShowErrors] = useState(false);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  const loaded = useRef(false);
  const guestsRef = useRef<HTMLDivElement>(null);

  // Back from a reload: what was typed.
  useEffect(() => {
    setDraftState(resizeGuests(loadGuestDraft(departure.id) ?? blankGuestDraft(travelers), travelers));
    loaded.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (loaded.current && !sent) saveGuestDraft(departure.id, draft);
  }, [draft, departure.id, sent]);

  const effective = useMemo(() => applySameAddress(draft), [draft]);
  const errors = validateGuestDraft(draft, rooms);
  const guestsOk = guestsValid(errors);
  const method = isPaymentMethod(draft.paymentMethod) ? draft.paymentMethod : null;
  const e = (key: string) => (showErrors ? errors[key] : undefined);

  function setGuest(i: number, patch: Partial<GuestDraft["guests"][number]>) {
    setDraftState((d) => ({ ...d, guests: d.guests.map((g, k) => (k === i ? { ...g, ...patch } : g)) }));
  }
  function setAllSame(on: boolean) {
    setDraftState((d) => ({ ...d, sameAddress: d.sameAddress.map((_, i) => i > 0 && on) }));
  }

  function continueFromGuests() {
    setShowErrors(true);
    if (!guestsOk) {
      requestAnimationFrame(() => {
        const first = guestsRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
        first?.scrollIntoView({ block: "center", behavior: "smooth" });
        first?.focus({ preventScroll: true });
      });
      return;
    }
    setShowErrors(false);
    setStep("payment");
    requestAnimationFrame(() => document.getElementById("step-payment")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  }

  async function confirm() {
    setShowErrors(true);
    setProblem(null);
    if (!guestsOk) {
      setStep("guests");
      return;
    }
    if (Object.keys(errors).length > 0) return; // payment method or terms
    setSending(true);
    const result = await bookDeparture({
      itineraryId,
      departureId: departure.id,
      startDate: departure.startDate,
      travelers,
      rooms: rooms.length,
      details: guestDraftToDetails(draft, rooms),
    });
    setSending(false);
    if (result.kind === "ok") {
      clearGuestDraft(departure.id);
      setSent({ id: result.id, reference: result.reference });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else setProblem(result.message);
  }

  // Shared price per adult, plus the single supplement for each room with one adult.
  const supplement = departure.supplement ?? 0;
  const singleRooms = rooms.filter((r) => r.adults === 1).length;
  const total = roomsTotal(rooms, departure.price, supplement);
  const totalUsd = departure.priceUsd == null ? null : roomsTotal(rooms, departure.priceUsd, departure.supplementUsd ?? 0);

  const guest1 = draft.guests[0];
  const leadName = [guest1?.firstName, guest1?.lastName].filter(Boolean).join(" ");
  const price = totalUsd != null ? formatUsd(totalUsd) : `Nu. ${Math.round(total).toLocaleString("en-US")}`;
  const chatHref = whatsappLink(
    whatsapp,
    [
      `Hello, I'd like to book ${tripTitle}.`,
      `Dates: ${dates(departure.startDate, departure.endDate)}`,
      `Guests: ${travelers}, rooms: ${rooms.length}`,
      `Estimated total: ${price}`,
      leadName ? `Name: ${leadName}` : "",
    ]
      .filter(Boolean)
      .join("\n")
  );
  const whatsappButton = (text: string) =>
    chatHref && (
      <a href={chatHref} target="_blank" rel="noopener noreferrer" className="mx-auto block w-fit rounded-full border-2 border-emerald-700 px-6 py-2 text-xs font-bold uppercase tracking-wider text-emerald-800 transition-colors hover:bg-emerald-50">
        {text}
      </a>
    );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {!sent && (
        <Link href={tourHref} className="mb-4 inline-block text-sm font-semibold text-brand-900 underline underline-offset-2">
          ← Change guests &amp; rooms
        </Link>
      )}
      <div className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:items-start">
        <div className="space-y-0">
          {sent ? (
            <Confirmation sent={sent} method={method} copy={paymentCopy} tripTitle={tripTitle} startDate={departure.startDate} endDate={departure.endDate} travelers={travelers} />
          ) : (
            <>
              {/* 1 · Guests */}
              <section aria-labelledby="step-guests" className="border-b border-stone-300 pb-6">
                <StepHeading n={1} id="step-guests" active={step === "guests"} done={step === "payment"} title="Guests" onEdit={step === "payment" ? () => setStep("guests") : undefined} />
                {step === "guests" && (
                  <div ref={guestsRef} className="mt-4 space-y-5">
                    {draft.guests.map((g, i) => {
                      const same = i > 0 && draft.sameAddress[i];
                      const view = same ? effective.guests[i] : g;
                      return (
                        <fieldset key={i} className="overflow-hidden rounded-lg border border-stone-200 bg-white">
                          <legend className="sr-only">Guest {i + 1}</legend>
                          <div className="bg-stone-100 px-4 py-2.5 text-sm font-bold text-stone-900">Guest {i + 1} (adult)</div>
                          <div className="grid gap-x-6 gap-y-5 p-4 sm:grid-cols-2">
                            <Field id={`g${i}-first`} text="First name" error={e(`guests.${i}.firstName`)}>
                              <input id={`g${i}-first`} className={cls(e(`guests.${i}.firstName`))} placeholder="Enter first name" autoComplete={i === 0 ? "given-name" : "off"} value={g.firstName} onChange={(ev) => setGuest(i, { firstName: ev.target.value })} aria-invalid={Boolean(e(`guests.${i}.firstName`))} />
                            </Field>
                            <Field id={`g${i}-last`} text="Last name" error={e(`guests.${i}.lastName`)}>
                              <input id={`g${i}-last`} className={cls(e(`guests.${i}.lastName`))} placeholder="Enter last name" autoComplete={i === 0 ? "family-name" : "off"} value={g.lastName} onChange={(ev) => setGuest(i, { lastName: ev.target.value })} aria-invalid={Boolean(e(`guests.${i}.lastName`))} />
                            </Field>
                            <Field id={`g${i}-dob`} text="Birth date" error={e(`guests.${i}.dateOfBirth`)}>
                              <input id={`g${i}-dob`} type="date" className={cls(e(`guests.${i}.dateOfBirth`))} value={g.dateOfBirth} max={new Date().toISOString().slice(0, 10)} onChange={(ev) => setGuest(i, { dateOfBirth: ev.target.value })} aria-invalid={Boolean(e(`guests.${i}.dateOfBirth`))} />
                            </Field>
                            <div>
                              <span className={`${label} ${e(`guests.${i}.gender`) ? "text-red-600" : "text-stone-600"}`} id={`g${i}-gender-l`}>
                                Gender*
                              </span>
                              <div role="radiogroup" aria-labelledby={`g${i}-gender-l`} className={`mt-1.5 flex gap-6 border-b pb-2 ${e(`guests.${i}.gender`) ? "border-red-500" : "border-stone-300"}`}>
                                {([["F", "Female"], ["M", "Male"]] as const).map(([v, t]) => (
                                  <label key={v} className="flex cursor-pointer items-center gap-2 text-sm text-stone-800">
                                    <input type="radio" name={`gender-${i}`} value={v} checked={g.gender === v} onChange={() => setGuest(i, { gender: v })} className="h-4 w-4 text-brand-900" />
                                    {t}
                                  </label>
                                ))}
                              </div>
                              {e(`guests.${i}.gender`) && <p className="mt-1 text-xs text-red-600">{e(`guests.${i}.gender`)}</p>}
                            </div>
                            <div className={i === 0 ? undefined : "sm:col-span-2"}>
                              <Field id={`g${i}-email`} text="Email" error={e(`guests.${i}.email`)}>
                                <input id={`g${i}-email`} type="email" className={cls(e(`guests.${i}.email`))} placeholder="example@gmail.com" autoComplete={i === 0 ? "email" : "off"} value={g.email} onChange={(ev) => setGuest(i, { email: ev.target.value })} aria-invalid={Boolean(e(`guests.${i}.email`))} />
                              </Field>
                            </div>
                            {i === 0 && (
                              <Field id="g0-phone" text="Phone / WhatsApp" optional error={e("guests.0.phone")}>
                                <input id="g0-phone" type="tel" className={cls(e("guests.0.phone"))} placeholder="+975 17 123 456" autoComplete="tel" value={g.phone} onChange={(ev) => setGuest(0, { phone: ev.target.value })} aria-invalid={Boolean(e("guests.0.phone"))} />
                              </Field>
                            )}
                            {same ? (
                              <p className="text-sm text-stone-600 sm:col-span-2">Same address as Guest 1.</p>
                            ) : (
                              <>
                                <Field id={`g${i}-street`} text="Street address" error={e(`guests.${i}.street`)}>
                                  <input id={`g${i}-street`} className={cls(e(`guests.${i}.street`))} placeholder="Street" autoComplete={i === 0 ? "address-line1" : "off"} value={view.street} onChange={(ev) => setGuest(i, { street: ev.target.value })} aria-invalid={Boolean(e(`guests.${i}.street`))} />
                                </Field>
                                <div className="grid grid-cols-2 gap-x-6">
                                  <Field id={`g${i}-unit`} text="Unit/Apt" optional error={e(`guests.${i}.unit`)}>
                                    <input id={`g${i}-unit`} className={cls(undefined)} placeholder="Unit/Apt#" value={view.unit} onChange={(ev) => setGuest(i, { unit: ev.target.value })} />
                                  </Field>
                                  <Field id={`g${i}-city`} text="City" error={e(`guests.${i}.city`)}>
                                    <input id={`g${i}-city`} className={cls(e(`guests.${i}.city`))} placeholder="City" autoComplete={i === 0 ? "address-level2" : "off"} value={view.city} onChange={(ev) => setGuest(i, { city: ev.target.value })} aria-invalid={Boolean(e(`guests.${i}.city`))} />
                                  </Field>
                                </div>
                                <div className="grid gap-x-6 gap-y-5 sm:col-span-2 sm:grid-cols-3">
                                  <Field id={`g${i}-country`} text="Country" error={e(`guests.${i}.country`)}>
                                    <select id={`g${i}-country`} className={cls(e(`guests.${i}.country`))} value={view.country} onChange={(ev) => setGuest(i, { country: ev.target.value })} autoComplete={i === 0 ? "country-name" : "off"} aria-invalid={Boolean(e(`guests.${i}.country`))}>
                                      <option value="">Country</option>
                                      {COUNTRIES.map((c) => (
                                        <option key={c} value={c}>
                                          {c}
                                        </option>
                                      ))}
                                    </select>
                                  </Field>
                                  <Field id={`g${i}-state`} text="State/Province" error={e(`guests.${i}.state`)}>
                                    <input id={`g${i}-state`} className={cls(e(`guests.${i}.state`))} placeholder="State/Province" autoComplete={i === 0 ? "address-level1" : "off"} value={view.state} onChange={(ev) => setGuest(i, { state: ev.target.value })} aria-invalid={Boolean(e(`guests.${i}.state`))} />
                                  </Field>
                                  <Field id={`g${i}-zip`} text="Zip code" optional error={e(`guests.${i}.zip`)}>
                                    <input id={`g${i}-zip`} className={cls(e(`guests.${i}.zip`))} placeholder="Zip Code" autoComplete={i === 0 ? "postal-code" : "off"} value={view.zip} onChange={(ev) => setGuest(i, { zip: ev.target.value })} aria-invalid={Boolean(e(`guests.${i}.zip`))} />
                                  </Field>
                                </div>
                              </>
                            )}
                            {i === 0 && travelers > 1 && (
                              <label className="flex cursor-pointer items-center gap-2 text-sm text-stone-800 sm:col-span-2">
                                <input type="checkbox" checked={draft.sameAddress.slice(1).every(Boolean)} onChange={(ev) => setAllSame(ev.target.checked)} className="h-4 w-4 rounded border-stone-400 text-brand-900" />
                                Use same address for all guests
                              </label>
                            )}
                          </div>
                        </fieldset>
                      );
                    })}
                    <button type="button" onClick={continueFromGuests} className="mx-auto block rounded-full bg-brand-900 px-9 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-brand-800">
                      Continue
                    </button>
                  </div>
                )}
              </section>

              {/* 2 · Payment */}
              <section id="step-payment" aria-labelledby="step-payment-h" className="scroll-mt-24 pt-6">
                <StepHeading n={2} id="step-payment-h" active={step === "payment"} done={false} title="Payment" />
                {step === "payment" && (
                  <div className="mt-4 space-y-4">
                    <fieldset>
                      <legend className="text-sm font-bold text-brand-950">How would you like to pay?</legend>
                      <div className="mt-2 space-y-2">
                        {PAYMENT_METHODS.map((m) => {
                          const selected = method === m;
                          return (
                            <label key={m} className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 px-4 py-3 transition-colors ${selected ? "border-brand-800 bg-brand-50" : "border-stone-200 bg-white hover:bg-stone-50"}`}>
                              <input type="radio" name="payment-method" value={m} checked={selected} onChange={() => setDraftState((d) => ({ ...d, paymentMethod: m }))} className="mt-0.5 h-4 w-4 shrink-0 text-brand-900" />
                              <span>
                                <span className="block text-sm font-semibold text-stone-900">{PAYMENT_LABEL[m]}</span>
                                <span className="block text-xs leading-snug text-stone-700">{paymentCopy.methods[m]}</span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                      {e("paymentMethod") && <p className="mt-1 text-xs text-red-600">{e("paymentMethod")}</p>}
                    </fieldset>
                    <p className="text-xs leading-snug text-stone-700">{paymentCopy.intro}</p>
                    <div>
                      <label className="flex cursor-pointer items-start gap-2.5 text-sm text-stone-800">
                        <input type="checkbox" checked={draft.acceptedTerms} onChange={(ev) => setDraftState((d) => ({ ...d, acceptedTerms: ev.target.checked }))} aria-invalid={Boolean(e("acceptedTerms"))} className="mt-0.5 h-4 w-4 shrink-0 rounded border-stone-400 text-brand-900" />
                        <span>
                          I confirm the names match each guest&apos;s passport, and I accept the{" "}
                          <Link href="/terms" target="_blank" className="font-semibold text-brand-800 underline">Terms</Link> and{" "}
                          <Link href="/cancellation" target="_blank" className="font-semibold text-brand-800 underline">Cancellation policy</Link>.
                        </span>
                      </label>
                      {e("acceptedTerms") && <p className="mt-1 text-xs text-red-600">{e("acceptedTerms")}</p>}
                    </div>
                    <div aria-live="polite" className="empty:hidden">
                      {problem && <p className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">{problem}</p>}
                    </div>
                    <button type="button" onClick={confirm} disabled={sending} className="mx-auto block rounded-full bg-brand-900 px-9 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-brand-800 disabled:cursor-not-allowed disabled:bg-stone-300">
                      {sending ? "Sending…" : "Send booking by email"}
                    </button>
                    {whatsappButton("Book on WhatsApp instead")}
                  </div>
                )}
              </section>
            </>
          )}
        </div>

        {/* Summary */}
        <aside className="lg:sticky lg:top-24" aria-label="Trip summary">
          <div className="overflow-hidden rounded-lg border border-stone-200 bg-white shadow-sm">
            <div className="relative h-40 bg-gradient-to-br from-brand-700 to-brand-950">
              {tripImage && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={tripImage} alt="" className="absolute inset-0 h-full w-full object-cover" />
              )}
            </div>
            <div className="p-4">
              <h2 className="font-display text-base font-bold leading-snug text-stone-900">{tripTitle}</h2>
              <p className="mt-1 text-sm text-stone-700">{dates(departure.startDate, departure.endDate)}</p>
              <p className="text-xs text-stone-500">{durationDays} days</p>
              <dl className="mt-4 space-y-2 border-t border-stone-200 pt-3 text-sm text-stone-800">
                <div className="flex justify-between gap-3">
                  <dt>Guests x {travelers}</dt>
                  <dd><Money btn={total} usd={totalUsd} /></dd>
                </div>
                {supplement > 0 && singleRooms > 0 && (
                  <div className="flex justify-between gap-3 text-xs text-stone-600">
                    <dt>• Single room supplement{singleRooms > 1 ? ` (${singleRooms} rooms)` : ""}</dt>
                    <dd>
                      +<Money btn={supplement * singleRooms} usd={departure.supplementUsd == null ? null : departure.supplementUsd * singleRooms} />
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-3 text-xs text-stone-600">
                  <dt>• {rooms.length} {rooms.length === 1 ? "room" : "rooms"}</dt>
                  <dd className="text-right">
                    <Link href={tourHref} className="underline">Edit</Link>
                    <span className="sr-only"> rooms: {roomsToParam(rooms)}</span>
                  </dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-stone-200 pt-2 font-semibold">
                  <dt>Total Trip Cost</dt>
                  <dd><Money btn={total} usd={totalUsd} /></dd>
                </div>
                <div className="flex justify-between gap-3 bg-stone-100 px-2 py-1.5 font-semibold">
                  <dt>Due Today</dt>
                  <dd><Money btn={0} /></dd>
                </div>
              </dl>
              {!sent && chatHref && <div className="mt-3">{whatsappButton("Book on WhatsApp")}</div>}
              <p className="mt-3 text-[11px] leading-snug text-stone-600">
                Nothing is charged on the site. We confirm availability and the final price by email, then you pay the way you choose.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

const cls = (error: string | undefined) => `${input} ${error ? "border-red-500" : "border-stone-300"} focus:border-brand-900`;

function Field({ id, text, optional, error, children }: { id: string; text: string; optional?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={`${label} ${error ? "text-red-600" : "text-stone-600"}`}>
        {text}
        {optional ? "" : "*"}
      </label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

function StepHeading({ n, id, title, active, done, onEdit }: { n: number; id: string; title: string; active: boolean; done: boolean; onEdit?: () => void }) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${done ? "bg-emerald-600 text-white" : active ? "bg-brand-900 text-white" : "bg-stone-200 text-stone-500"}`}>
        {done ? "✓" : n}
      </span>
      <h2 id={id} className={`font-display text-xl font-bold ${active || done ? "text-stone-900" : "text-stone-400"}`}>
        {title}
      </h2>
      {onEdit && (
        <button type="button" onClick={onEdit} className="ml-auto text-sm font-semibold text-brand-900 underline">
          Edit
        </button>
      )}
    </div>
  );
}

function Confirmation({ sent, method, copy, tripTitle, startDate, endDate, travelers }: { sent: Sent; method: (typeof PAYMENT_METHODS)[number] | null; copy: PaymentCopy; tripTitle: string; startDate: string; endDate: string; travelers: number }) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white">
          <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
        </span>
        <h1 className="mt-3 font-display text-2xl font-bold text-emerald-950">Thank you, your booking is requested</h1>
        <p className="mt-1 text-sm text-emerald-900">
          Reference <strong className="font-mono">{sent.reference}</strong>
        </p>
      </div>
      <dl className="space-y-1.5 rounded-xl bg-stone-50 p-4 text-sm">
        <div className="flex justify-between gap-3"><dt className="text-stone-600">Trip</dt><dd className="text-right font-medium text-stone-900">{tripTitle}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-stone-600">Dates</dt><dd className="font-medium text-stone-900">{dates(startDate, endDate)}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-stone-600">Guests</dt><dd className="font-medium text-stone-900">{travelers}</dd></div>
        {method && <div className="flex justify-between gap-3"><dt className="text-stone-600">Payment</dt><dd className="font-medium text-stone-900">{PAYMENT_LABEL[method]}</dd></div>}
      </dl>
      <div>
        <h2 className="text-sm font-bold text-brand-950">What happens next</h2>
        <p className="mt-1 text-sm leading-relaxed text-stone-800">{copy.next}</p>
        {method && <p className="mt-1.5 text-sm leading-relaxed text-stone-700">{copy.methods[method]}</p>}
      </div>
    </div>
  );
}
