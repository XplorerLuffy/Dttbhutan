"use client";

import Image from "next/image";
import { roomsTotal } from "@/lib/pricing";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { format, parseISO } from "date-fns";
import Money from "@/components/Money";
import { save } from "@/lib/bookingDraft";
import {
  MAX_ADULTS_PER_ROOM,
  MAX_BEDS_PER_ROOM,
  MAX_ROOMS,
  canAddRoom,
  newRoom,
  roomsToParam,
  totals,
  validateRooms,
  withAdults,
  withBeds,
  type Room,
} from "@/lib/guestRooms";

/**
 * Step 1 of booking a scheduled departure: "Select Guests & Rooms", in a panel that
 * slides in from the right (full screen on a phone), opened by "Book This Trip".
 * Continue takes the traveler to the booking page (guests, then payment), which
 * lives at /packages/<slug>/book.
 *
 * The room list is owned by the page's DepartureList, so closing the panel and
 * opening it again keeps what was chosen. Booking needs an account, so a visitor
 * is sent to log in before this panel opens (see DepartureList).
 */

type Departure = { id: string; startDate: string; endDate: string; price: number; priceUsd?: number | null; supplement?: number; supplementUsd?: number | null };

type Props = {
  open: boolean;
  onClose: () => void;
  rooms: Room[];
  onRooms: (rooms: Room[]) => void;
  /** Called when Continue is pressed on step 1 with a valid configuration. */
  onContinue: (rooms: Room[]) => void;
  tripTitle: string;
  tripImage: string | null;
  slug: string;
  departure: Departure;
  maxTravelers: number | null;
};

export default function GuestsRoomsDrawer({
  open,
  onClose,
  rooms,
  onRooms,
  onContinue,
  tripTitle,
  tripImage,
  slug,
  departure,
  maxTravelers,
}: Props) {
  // `mounted` keeps the panel in the page long enough to slide out; `shown`
  // drives the slide itself.
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocusTo = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    if (open) {
      returnFocusTo.current = document.activeElement as HTMLElement | null;
      setMounted(true);
      const frame = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
      return () => cancelAnimationFrame(frame);
    }
    setShown(false);
    const t = window.setTimeout(() => {
      setMounted(false);
      returnFocusTo.current?.focus();
    }, 300);
    return () => window.clearTimeout(t);
  }, [open]);

  const close = useCallback(() => onClose(), [onClose]);

  // While open: the page behind does not scroll, Escape closes, Tab stays inside.
  useEffect(() => {
    if (!mounted || !open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.__lenis?.stop();
    closeRef.current?.focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.__lenis?.start();
      window.removeEventListener("keydown", onKey);
    };
  }, [mounted, open, close]);

  // Kept in this tab so a reload or a trip to the login page doesn't lose the rooms.
  useEffect(() => {
    if (mounted) save(departure.id, { rooms });
  }, [mounted, departure.id, rooms]);

  if (!mounted) return null;

  const { travelers, rooms: roomCount } = totals(rooms);
  const errors = validateRooms(rooms, maxTravelers);
  const valid = errors.length === 0;

  const update = (id: string, change: (r: Room) => Room) => onRooms(rooms.map((r) => (r.id === id ? change(r) : r)));

  function continueToBooking() {
    onContinue(rooms);
    window.location.href = `/packages/${slug}/book?departure=${departure.id}&rooms=${roomsToParam(rooms)}`;
  }

  const backButton = "shrink-0 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-50";
  const nextButton =
    "flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-900 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-brand-800 disabled:cursor-not-allowed disabled:bg-stone-300";

  return createPortal(
    <div className="fixed inset-0 z-[60]">
      <button
        type="button"
        aria-label="Close booking"
        tabIndex={-1}
        onClick={close}
        className={`absolute inset-0 h-full w-full cursor-default bg-ink-950/60 backdrop-blur-[1px] transition-opacity duration-300 motion-reduce:transition-none ${
          shown ? "opacity-100" : "opacity-0"
        }`}
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`absolute inset-y-0 right-0 flex w-full flex-col bg-white shadow-2xl transition-transform duration-300 ease-out motion-reduce:transition-none md:w-[26rem] md:max-w-[90vw] lg:w-[27rem] ${
          shown ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-start justify-between gap-4 px-4 pb-1 pt-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gold-700">
              Booking &middot; Step 1 of 3
            </p>
            <h2 id={titleId} className="mt-0.5 font-display text-xl font-bold text-brand-950">
              Select Guests &amp; Rooms
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            aria-label="Close"
            className="-mr-1.5 rounded-full p-1.5 text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-900"
          >
            <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        {/* data-lenis-prevent: the site's smooth-scroll swallows mouse-wheel events
            everywhere else while this panel is open, so without it the wheel
            does nothing and the panel can only be scrolled by dragging its bar. */}
        <div data-lenis-prevent className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
          {
            <>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-800">
                If you require more than {MAX_ROOMS} rooms or more than {MAX_BEDS_PER_ROOM} beds per room please{" "}
                <Link href="/contact" className="font-semibold text-gold-700 underline underline-offset-2 hover:text-gold-800">
                  contact us
                </Link>
                .
              </p>

              <ul className="mt-2.5 space-y-2">
                {rooms.map((room, i) => (
                  <li key={room.id} className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
                    <div className="flex items-center justify-between gap-3 bg-gold-50 px-3 py-1.5">
                      <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-brand-950">
                        <BedIcon className="h-5 w-5 text-brand-900" />
                        Room {i + 1}
                      </h3>
                      {rooms.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onRooms(rooms.filter((r) => r.id !== room.id))}
                          aria-label={`Remove room ${i + 1}`}
                          className="text-xs font-semibold text-stone-600 underline underline-offset-2 hover:text-red-700"
                        >
                          Remove room
                        </button>
                      )}
                    </div>

                    <div className="divide-y divide-stone-200 px-3">
                      <Row label="Adults (18+)" hint="Number of adults in this room">
                        <Stepper
                          label={`adults in room ${i + 1}`}
                          value={room.adults}
                          min={1}
                          max={MAX_ADULTS_PER_ROOM}
                          canIncrease={maxTravelers === null || travelers < maxTravelers}
                          onChange={(n) => update(room.id, (r) => withAdults(r, n))}
                        />
                      </Row>
                      <Row label="Beds needed" hint="1 bed = 1 person, 2 beds = twin room">
                        <Stepper
                          label={`beds in room ${i + 1}`}
                          value={room.beds}
                          min={1}
                          max={Math.min(MAX_BEDS_PER_ROOM, room.adults)}
                          onChange={(n) => update(room.id, (r) => withBeds(r, n))}
                        />
                      </Row>
                    </div>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => onRooms([...rooms, newRoom(1)])}
                disabled={!canAddRoom(rooms, maxTravelers)}
                className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gold-500 px-4 py-2 text-xs font-bold uppercase tracking-wide text-gold-700 transition-colors hover:bg-gold-50 disabled:cursor-not-allowed disabled:border-stone-300 disabled:text-stone-400 disabled:hover:bg-transparent"
              >
                <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                Add another room
              </button>

              <TripSummary
                title={tripTitle}
                image={tripImage}
                startDate={departure.startDate}
                endDate={departure.endDate}
                travelers={travelers}
                rooms={roomCount}
                pricePerPerson={departure.price}
                pricePerPersonUsd={departure.priceUsd}
                supplement={departure.supplement ?? 0}
                supplementUsd={departure.supplementUsd}
                singleRooms={rooms.filter((r) => r.adults === 1).length}
                total={roomsTotal(rooms, departure.price, departure.supplement ?? 0)}
                totalUsd={departure.priceUsd == null ? null : roomsTotal(rooms, departure.priceUsd, departure.supplementUsd ?? 0)}
              />
            </>
          }
        </div>

        <div className="border-t border-stone-200 bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5">
          {!valid && (
            <ul role="alert" className="mb-2 space-y-0.5 text-xs text-red-700">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          <div className="flex gap-2.5">
            <button type="button" onClick={close} className={backButton}>
              Cancel
            </button>
            <button type="button" disabled={!valid} onClick={continueToBooking} className={nextButton}>
              Continue
              <ArrowIcon />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

function ArrowIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <div>
        <p className="text-sm font-medium leading-tight text-stone-900">{label}</p>
        {hint && <p className="text-[11px] leading-snug text-stone-600">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function Stepper({
  label,
  value,
  min,
  max,
  canIncrease = true,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  canIncrease?: boolean;
  onChange: (n: number) => void;
}) {
  const btn =
    "flex h-9 w-9 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-900 shadow-sm transition-colors hover:bg-stone-50 disabled:cursor-not-allowed disabled:text-stone-300 disabled:shadow-none disabled:hover:bg-white md:h-8 md:w-8";
  return (
    <div className="flex items-center gap-2.5">
      <button type="button" aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} className={btn}>
        <svg aria-hidden viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M5 12h14" />
        </svg>
      </button>
      <span aria-live="polite" aria-label={`${value} ${label}`} className="w-4 text-center text-base font-bold text-stone-900">
        {value}
      </span>
      <button type="button" aria-label={`Increase ${label}`} disabled={value >= max || !canIncrease} onClick={() => onChange(value + 1)} className={btn}>
        <svg aria-hidden viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
    </div>
  );
}

/** "Mar 14 – Mar 22, 2027", with both years when the trip crosses New Year. */
export function dateRangeLabel(startIso: string, endIso: string): string {
  const s = parseISO(startIso);
  const e = parseISO(endIso);
  return s.getFullYear() === e.getFullYear()
    ? `${format(s, "MMM d")} – ${format(e, "MMM d, yyyy")}`
    : `${format(s, "MMM d, yyyy")} – ${format(e, "MMM d, yyyy")}`;
}

export function durationLabel(startIso: string, endIso: string): string {
  const nights = Math.round((parseISO(endIso).getTime() - parseISO(startIso).getTime()) / 86_400_000);
  return `${nights + 1} Days / ${nights} Nights`;
}

function TripSummary({
  title,
  image,
  startDate,
  endDate,
  travelers,
  rooms,
  pricePerPerson,
  pricePerPersonUsd,
  supplement,
  supplementUsd,
  singleRooms,
  total,
  totalUsd,
  compact = false,
}: {
  title: string;
  image: string | null;
  startDate: string;
  endDate: string;
  travelers: number;
  rooms: number;
  pricePerPerson: number;
  pricePerPersonUsd?: number | null;
  /** The extra per person in a room with one adult, and how many such rooms there are. */
  supplement: number;
  supplementUsd?: number | null;
  singleRooms: number;
  total: number;
  totalUsd: number | null;
  /** For the payment step, where the choices below need the room: no photo, no tag. */
  compact?: boolean;
}) {
  return (
    <section aria-label="Trip summary" className={`${compact ? "mt-1" : "mt-3"} rounded-xl bg-stone-50 p-3`}>
      {!compact && (
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-lg font-bold leading-tight text-brand-950">Trip Summary</h3>
          <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[10px] font-bold text-gold-800">Selected departure</span>
        </div>
      )}
      <div className={`${compact ? "" : "mt-2"} flex gap-3`}>
        {/* Dropped on short screens so the whole summary stays in view. */}
        {!compact && (
          <div className="relative h-14 w-11 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-brand-600 to-brand-950 [@media(max-height:700px)]:hidden">
            {image && <Image src={image} alt="" fill unoptimized sizes="44px" className="object-cover" />}
          </div>
        )}
        <div className="min-w-0">
          <p className="font-display text-sm font-bold leading-snug text-brand-950">{title}</p>
          <ul className="mt-1 space-y-0.5 text-xs text-stone-800">
            <li className="flex items-center gap-1.5">
              <span className="text-stone-600">
                <CalendarIcon />
              </span>
              {dateRangeLabel(startDate, endDate)}
              <span className="text-stone-400">&middot;</span>
              {durationLabel(startDate, endDate)}
            </li>
            <li className="flex items-center gap-1.5">
              <span className="text-stone-600">
                <PersonIcon />
              </span>
              {travelers} Traveler{travelers === 1 ? "" : "s"}
              <span className="text-stone-400">&middot;</span>
              <span className="text-stone-600">
                <BedIcon className="h-4 w-4" />
              </span>
              {rooms} Room{rooms === 1 ? "" : "s"}
            </li>
          </ul>
        </div>
      </div>

      <dl className="mt-2 space-y-0.5 border-t border-stone-200 pt-1.5 text-xs">
        <div className="flex items-center justify-between">
          <dt className="text-stone-700">Price per person</dt>
          <dd className="font-semibold text-stone-900">
            <Money btn={pricePerPerson} usd={pricePerPersonUsd} />
          </dd>
        </div>
        {supplement > 0 && singleRooms > 0 && (
          <div className="flex items-center justify-between">
            <dt className="text-stone-700">
              Single room {singleRooms > 1 ? `(${singleRooms} rooms) ` : ""}supplement
            </dt>
            <dd className="font-semibold text-stone-900">
              +<Money btn={supplement * singleRooms} usd={supplementUsd == null ? null : supplementUsd * singleRooms} />
            </dd>
          </div>
        )}
        <div className="flex items-center justify-between text-sm">
          <dt className="font-bold text-stone-900">Estimated total</dt>
          <dd className="font-bold text-brand-950">
            <Money btn={total} usd={totalUsd} />
          </dd>
        </div>
      </dl>
      {!compact && (
        <p className="mt-1 text-[10px] leading-snug text-stone-600">
          Final price may vary based on room configuration and applicable supplements. Nothing is charged at this step.
        </p>
      )}
    </section>
  );
}

/**
 * Step 3: how will you pay. Three plain choices with what happens next for
 * each (wording editable in the admin), then Confirm booking in the footer.
 */
const ICON = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function BedIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className} {...ICON}>
      <path d="M3 18V7M3 14h18v4M21 14v-2.5A2.5 2.5 0 0 0 18.5 9H11v5" />
      <circle cx="7" cy="11" r="1.6" />
    </svg>
  );
}
function CalendarIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" {...ICON}>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M9 3v4M15 3v4" />
    </svg>
  );
}
function PersonIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" {...ICON}>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5M16 5.2a3 3 0 0 1 0 5.6M18 14.3c1.5.7 2.5 2.1 2.9 4.2" />
    </svg>
  );
}
