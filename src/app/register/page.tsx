"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AuthLayout from "@/components/auth/AuthLayout";
import { apiErrorMessage } from "@/lib/apiError";
import { safeNextPath } from "@/lib/safeNext";
import CarryNextLink from "@/components/auth/CarryNextLink";

const ROLE_OPTIONS = [
  { value: "TRAVELER", label: "Traveler — booking a trip" },
  { value: "HOTEL_OPERATOR", label: "Hotel / homestay operator" },
  { value: "TRANSPORT_OPERATOR", label: "Transport operator (vehicles & drivers)" },
] as const;

const vendorRegisterPath: Record<string, string> = {
  HOTEL_OPERATOR: "/vendor/hotel/register",
  TRANSPORT_OPERATOR: "/vendor/transport/register",
};

export default function RegisterPage() {
  const router = useRouter();
  const [role, setRole] = useState<(typeof ROLE_OPTIONS)[number]["value"]>("TRAVELER");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // The vendor sign-up pages link here with ?role=GUIDE (etc.) so the account
  // type is already right. Read from the URL after mount rather than with
  // useSearchParams, which would need a Suspense boundary on this static page.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("role");
    // Guides apply first — they get a login only once approved.
    if (wanted === "GUIDE") {
      router.replace("/vendor/guide/register");
      return;
    }
    const match = ROLE_OPTIONS.find((o) => o.value === wanted);
    if (match) setRole(match.value);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const form = new FormData(e.currentTarget);
    const payload = {
      name: form.get("name"),
      email: form.get("email"),
      password: form.get("password"),
      phone: form.get("phone") || undefined,
      role,
    };

    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    setIsSubmitting(false);

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(apiErrorMessage(data, "Registration failed"));
      return;
    }

    // A traveler who came from a trip's "Book Now" returns to that trip.
    const next = safeNextPath(new URLSearchParams(window.location.search).get("next"));
    if (role === "TRAVELER" && next) {
      // Full page load so the trip page opens the booking panel from its own address.
      window.location.assign(next);
      return;
    }
    router.push(vendorRegisterPath[role] ?? "/dashboard");
    router.refresh();
  }

  return (
    <AuthLayout variant="welcome">
      <h1 className="mb-1 text-center text-2xl font-bold">Create your account</h1>
      <p className="mb-6 text-center text-sm text-stone-600">
        Hotels and transport operators go through an admin approval step before their
        listing goes live.{" "}
        <Link href="/vendor/guide/register" className="font-medium text-brand-700 hover:underline">
          Tour guide? Apply here — no account needed.
        </Link>
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium">I am a...</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as typeof role)}
            className="w-full rounded-md border border-stone-300 px-3 py-2"
          >
            {ROLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Full name</label>
          <input
            name="name"
            required
            minLength={2}
            className="w-full rounded-md border border-stone-300 px-3 py-2"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Email</label>
          <input
            name="email"
            type="email"
            required
            className="w-full rounded-md border border-stone-300 px-3 py-2"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Phone (optional)</label>
          <input
            name="phone"
            className="w-full rounded-md border border-stone-300 px-3 py-2"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Password</label>
          <input
            name="password"
            type="password"
            required
            minLength={8}
            className="w-full rounded-md border border-stone-300 px-3 py-2"
          />
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-md bg-brand-700 px-4 py-2 font-medium text-white hover:bg-brand-800 disabled:opacity-50"
        >
          {isSubmitting ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="mt-4 text-center text-sm text-stone-600">
        Already have an account?{" "}
        <CarryNextLink href="/login" className="text-brand-700 hover:underline">
          Log in
        </CarryNextLink>
      </p>
    </AuthLayout>
  );
}
