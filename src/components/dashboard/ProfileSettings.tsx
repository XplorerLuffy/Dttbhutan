"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Panel = "personal" | "security" | null;

function firstError(data: { error?: unknown }, fallback: string): string {
  const flat = (data.error as { fieldErrors?: Record<string, string[]> } | undefined)?.fieldErrors;
  const first = flat && Object.values(flat).flat()[0];
  return first ?? (typeof data.error === "string" ? data.error : fallback);
}

const field = "w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm text-stone-900 outline-none focus:border-[#18334D] focus:ring-2 focus:ring-[#18334D]/20 disabled:bg-stone-100 disabled:text-stone-500";
const lab = "mb-1 block text-xs font-semibold text-stone-600";
const primary = "rounded-full bg-[#18334D] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#244a6c] disabled:opacity-50";

/** The two things a traveler can change themselves: their details, and their password. */
export default function ProfileSettings({ name, email, phone }: { name: string; email: string; phone: string }) {
  const router = useRouter();
  const [open, setOpen] = useState<Panel>(null);

  const tile = (id: Exclude<Panel, null>, title: string, text: string) => (
    <button
      type="button"
      onClick={() => setOpen(open === id ? null : id)}
      aria-expanded={open === id}
      aria-controls={`panel-${id}`}
      className={`rounded-lg border bg-white p-4 text-left shadow-sm transition hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B89550] ${open === id ? "border-[#B89550]" : "border-stone-200"}`}
    >
      <span className="block text-sm font-bold text-[#18334D]">
        {title} <span aria-hidden>{open === id ? "⌄" : "›"}</span>
      </span>
      <span className="mt-1 block text-xs text-stone-600">{text}</span>
    </button>
  );

  return (
    <section aria-label="Account settings">
      <div className="grid gap-4 sm:grid-cols-2">
        {tile("personal", "Personal Information", "Your name and phone number.")}
        {tile("security", "Login & Security", "Change your password and secure your account.")}
      </div>

      {open === "personal" && (
        <div id="panel-personal" className="mt-4 rounded-lg border border-stone-200 bg-white p-5 shadow-sm">
          <PersonalForm name={name} email={email} phone={phone} onSaved={() => router.refresh()} />
        </div>
      )}
      {open === "security" && (
        <div id="panel-security" className="mt-4 rounded-lg border border-stone-200 bg-white p-5 shadow-sm">
          <PasswordForm />
        </div>
      )}
    </section>
  );
}

function PersonalForm({ name, email, phone, onSaved }: { name: string; email: string; phone: string; onSaved: () => void }) {
  const [n, setN] = useState(name);
  const [p, setP] = useState(phone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setDone(false);
    const res = await fetch("/api/account/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n, phone: p }) }).catch(() => null);
    setBusy(false);
    if (!res) return setError("Couldn't reach the server. Please try again.");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setError(firstError(data, "We couldn't save that."));
    setDone(true);
    onSaved();
  }

  return (
    <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="pf-name" className={lab}>Full name</label>
        <input id="pf-name" className={field} value={n} onChange={(e) => setN(e.target.value)} autoComplete="name" required />
      </div>
      <div>
        <label htmlFor="pf-phone" className={lab}>Phone (optional)</label>
        <input id="pf-phone" className={field} value={p} onChange={(e) => setP(e.target.value)} autoComplete="tel" placeholder="+975 17 123 456" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="pf-email" className={lab}>Email</label>
        <input id="pf-email" className={field} value={email} disabled readOnly />
        <p className="mt-1 text-xs text-stone-500">This is the address you sign in with. To change it, please contact us.</p>
      </div>
      <div aria-live="polite" className="sm:col-span-2 empty:hidden">
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {done && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Saved.</p>}
      </div>
      <div className="sm:col-span-2">
        <button type="submit" disabled={busy} className={primary}>{busy ? "Saving…" : "Save changes"}</button>
      </div>
    </form>
  );
}

function PasswordForm() {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setDone(false);
    const res = await fetch("/api/account/password", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword: cur, newPassword: next, confirmPassword: again }) }).catch(() => null);
    setBusy(false);
    if (!res) return setError("Couldn't reach the server. Please try again.");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setError(firstError(data, "We couldn't change the password."));
    setCur("");
    setNext("");
    setAgain("");
    setDone(true);
  }

  return (
    <form onSubmit={save} className="grid max-w-md gap-4">
      <div>
        <label htmlFor="pw-cur" className={lab}>Current password</label>
        <input id="pw-cur" type="password" className={field} value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" required />
      </div>
      <div>
        <label htmlFor="pw-new" className={lab}>New password</label>
        <input id="pw-new" type="password" className={field} value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" required />
        <p className="mt-1 text-xs text-stone-500">At least 10 characters, with three of: lower case, upper case, numbers, symbols.</p>
      </div>
      <div>
        <label htmlFor="pw-again" className={lab}>Confirm new password</label>
        <input id="pw-again" type="password" className={field} value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" required />
      </div>
      <div aria-live="polite" className="empty:hidden">
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {done && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Your password is changed.</p>}
      </div>
      <div>
        <button type="submit" disabled={busy} className={primary}>{busy ? "Saving…" : "Change password"}</button>
      </div>
    </form>
  );
}
