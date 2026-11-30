"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * The three-dot menu on an upcoming trip. View Booking and Contact Support are
 * links; "Delete" ends the booking by cancelling it, the one removal a traveler
 * is allowed (it moves to "Past & cancelled" and the agency is told). The record
 * itself is kept, because the agency and any refund need it. Asks first.
 */
export default function TripActionsMenu({ bookingId, title, canCancel }: { bookingId: string; title: string; canCancel: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!busy && box.current && !box.current.contains(e.target as Node)) {
        setOpen(false);
        setAsking(false);
      }
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        setOpen(false);
        setAsking(false);
      }
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open, busy]);

  async function cancel() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/bookings/${bookingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CANCELLED" }),
    }).catch(() => null);
    setBusy(false);
    if (!res || !res.ok) {
      setError(res ? "We couldn't cancel this booking. Please try again." : "Couldn't reach the server. Please try again.");
      return;
    }
    setOpen(false);
    setAsking(false);
    router.refresh();
  }

  const item = "block w-full px-4 py-2 text-left text-stone-700 hover:bg-stone-50 focus-visible:bg-stone-50 focus-visible:outline-none";

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setAsking(false);
          setError(null);
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`More actions for ${title}`}
        className="flex h-9 w-9 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89550]"
      >
        <span aria-hidden className="text-xl leading-none">⋮</span>
      </button>

      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-1 w-56 rounded-xl border border-stone-200 bg-white py-1 text-sm shadow-lg">
          {asking ? (
            <div className="px-4 py-3">
              <p className="font-semibold text-stone-900">Delete this booking?</p>
              <p className="mt-1 text-xs leading-snug text-stone-600">
                It will be cancelled and moved to Past &amp; cancelled. Any refund follows our{" "}
                <Link href="/cancellation" className="underline">cancellation policy</Link>.
              </p>
              {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => setAsking(false)} disabled={busy} className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-50">
                  Keep it
                </button>
                <button type="button" onClick={cancel} disabled={busy} className="flex-1 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60">
                  {busy ? "Deleting…" : "Yes, delete"}
                </button>
              </div>
            </div>
          ) : (
            <>
              <Link role="menuitem" href={`/dashboard/bookings/${bookingId}`} className={item}>
                View Booking
              </Link>
              <Link role="menuitem" href="/contact" className={item}>
                Contact Support
              </Link>
              {canCancel && (
                <button role="menuitem" type="button" onClick={() => setAsking(true)} className={`${item} border-t border-stone-100 text-red-700 hover:bg-red-50`}>
                  Delete Booking
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
