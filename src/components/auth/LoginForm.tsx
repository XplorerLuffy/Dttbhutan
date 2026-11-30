"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { dashboardPathForRole } from "@/lib/roles";
import { safeNextPath } from "@/lib/safeNext";
import type { Role } from "@prisma/client";

/**
 * Email + password sign-in. On /login it opens the dashboard for the
 * account's role. As the admin sign-in (`admin`) it accepts admin accounts
 * only and re-renders the page it is on, so an admin returns to the screen
 * they were signed out of.
 */
export default function LoginForm({ admin = false }: { admin?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Read here rather than with useSearchParams, which would need a Suspense
  // boundary around every page that shows this form.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("expired")) {
      setNotice("For security, you were signed out after a period of inactivity. Please log in again.");
    } else if (q.get("reason") === "booking") {
      setNotice("Log in or create an account to book this trip. You'll choose your guests and rooms next.");
    } else if (q.get("reason") === "custom-tour") {
      setNotice("Log in to send your custom tour request. Your trip details are saved and will be waiting for you.");
    }
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: form.get("email"),
        password: form.get("password"),
        realm: admin ? "admin" : "public",
      }),
    }).catch(() => null);

    if (!res || !res.ok) {
      setIsSubmitting(false);
      const data = res ? await res.json().catch(() => ({})) : {};
      setError(data.error ?? (res ? "Login failed" : "Couldn't reach the server. Please try again."));
      return;
    }

    const data = await res.json();
    if (admin) {
      // Drop ?expired so the notice doesn't come back on the next refresh.
      router.replace(window.location.pathname);
    } else {
      // Someone sent here from a trip's "Book Now" goes back to that trip, but
      // only a traveler: an operator or guide has a dashboard of their own.
      const next = safeNextPath(new URLSearchParams(window.location.search).get("next"));
      if (next && data.role === "TRAVELER") {
        // A full page load, not an in-app navigation: the trip page opens the booking
        // panel from the address it loads with, which must already be the trip's.
        window.location.assign(next);
        return;
      }
      router.push(dashboardPathForRole(data.role as Role));
    }
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {notice && (
        <p role="status" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {notice}
        </p>
      )}

      <div>
        <label htmlFor="login-email" className="mb-1 block text-xs font-semibold text-stone-600">Email</label>
        <input
          id="login-email"
          name="email"
          type="email"
          autoComplete="username"
          required
          className="w-full rounded-xl border border-stone-300 px-3.5 py-3 outline-none focus:border-[#18334D] focus:ring-2 focus:ring-[#18334D]/20"
        />
      </div>

      <div>
        <label htmlFor="login-password" className="mb-1 block text-xs font-semibold text-stone-600">Password</label>
        <div className="relative">
          <input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            required
            className="w-full rounded-xl border border-stone-300 py-3 pl-3.5 pr-16 outline-none focus:border-[#18334D] focus:ring-2 focus:ring-[#18334D]/20"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-pressed={showPassword}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-semibold text-[#18334D] hover:bg-stone-100"
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-full bg-[#18334D] px-4 py-3 font-semibold text-white transition hover:bg-[#244a6c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B89550] disabled:opacity-50"
      >
        {isSubmitting ? "Logging in..." : "Log In"}
      </button>
    </form>
  );
}
