"use client";

import { useState } from "react";
import { apiErrorMessage } from "@/lib/apiError";
import { whatsappLink } from "@/lib/whatsapp";
import ContactFields, { blankContact, type ContactValue } from "./ContactFields";

const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/**
 * Asking for a package on dates of the traveler's own: when, and how many. Nothing
 * else: the team chooses the hotels, guide and vehicle and replies with a quote.
 */
export default function PrivateDatesForm({
  itineraryId,
  title,
  durationDays,
  defaultTravelers,
  whatsapp,
}: {
  whatsapp: string;
  itineraryId: string;
  title: string;
  durationDays: number;
  defaultTravelers: number;
}) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [endTouched, setEndTouched] = useState(false);
  const [travelers, setTravelers] = useState(defaultTravelers);
  const [notes, setNotes] = useState("");
  const [contact, setContact] = useState<ContactValue>(blankContact);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  function pickStart(value: string) {
    setStartDate(value);
    // The trip's own length is the natural end; they can change it.
    if (value && !endTouched) setEndDate(addDays(value, Math.max(0, durationDays - 1)));
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!startDate || !endDate) return setError("Choose your start and end dates.");
    if (endDate <= startDate) return setError("The end date must be after the start date.");
    setBusy(true);
    const res = await fetch("/api/custom-tour-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contact, itineraryId, startDate, endDate, travelers, notes: notes.trim() || undefined }),
    }).catch(() => null);
    setBusy(false);
    if (!res) return setError("Couldn't reach the server. Check your connection and try again.");
    if (!res.ok) return setError(apiErrorMessage(await res.json().catch(() => ({})), "Could not send your request"));
    setSent(true);
  }

  const chat = whatsappLink(
    whatsapp,
    `Hello, I'd like to run ${title} privately.${startDate && endDate ? ` Dates: ${startDate} to ${endDate}.` : ""} Travelers: ${travelers}.`
  );

  if (sent) {
    return (
      <div className="card">
        <h2 className="font-semibold text-pine-800">Request sent</h2>
        <p className="mt-2 text-sm text-stone-600">
          Thank you. We&apos;ll look at your dates for {title} and reply with a quote. We&apos;ve emailed you a copy.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={send} className="card space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Private trip</p>
        <h2 className="font-display text-xl font-semibold text-stone-900">{title}</h2>
        <p className="mt-1 text-sm text-stone-600">
          Tell us when you&apos;d like to travel and how many of you there are. We choose the hotels, guide and transport and send you a quote.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pd-start" className="mb-1 block text-sm font-medium">
            Start date
          </label>
          <input id="pd-start" type="date" min={today} required value={startDate} onChange={(e) => pickStart(e.target.value)} className="input" />
        </div>
        <div>
          <label htmlFor="pd-end" className="mb-1 block text-sm font-medium">
            End date
          </label>
          <input
            id="pd-end"
            type="date"
            min={startDate || today}
            required
            value={endDate}
            onChange={(e) => {
              setEndTouched(true);
              setEndDate(e.target.value);
            }}
            className="input"
          />
        </div>
      </div>

      <div className="sm:max-w-[12rem]">
        <label htmlFor="pd-travelers" className="mb-1 block text-sm font-medium">
          Travelers
        </label>
        <input id="pd-travelers" type="number" min={1} max={30} required value={travelers} onChange={(e) => setTravelers(Math.max(1, Math.min(30, Number(e.target.value) || 1)))} className="input" />
      </div>

      <div>
        <label htmlFor="pd-notes" className="mb-1 block text-sm font-medium">
          Anything we should know? <span className="font-normal text-stone-500">(optional)</span>
        </label>
        <textarea id="pd-notes" rows={3} maxLength={1500} value={notes} onChange={(e) => setNotes(e.target.value)} className="input" />
      </div>

      <ContactFields value={contact} onChange={setContact} />

      <div aria-live="polite" className="empty:hidden">
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      </div>
      <button type="submit" disabled={busy} className="btn-primary w-full sm:w-auto">
        {busy ? "Sending…" : "Send request by email"}
      </button>
      {chat && (
        <a href={chat} target="_blank" rel="noopener noreferrer" className="btn-secondary w-full text-center sm:ml-3 sm:w-auto">
          Ask on WhatsApp
        </a>
      )}
    </form>
  );
}
