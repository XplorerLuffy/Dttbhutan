"use client";

import { useState } from "react";

export default function LogoutButton({
  redirectTo = "/",
  label = "Log out",
  className = "text-stone-600 hover:text-stone-900 disabled:opacity-50",
  realm,
  role,
}: {
  /** Where to land afterwards — e.g. straight on to creating another account. */
  redirectTo?: string;
  label?: string;
  className?: string;
  /** "admin" ends the admin dashboard's login; otherwise the public site's. */
  realm?: "admin";
  /** For when it sits in a menu: role="menuitem". */
  role?: string;
} = {}) {
  const [busy, setBusy] = useState(false);

  async function logOut() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ realm }),
      });
    } catch {
      // Logging out must never get stuck: carry on and reload; the server clears the cookies on any reply.
    }
    // A full page load, not an in-app navigation. The header asks who is signed in only when the
    // page changes, and from the home page "/" to "/" nothing changes — so the menu kept showing the
    // account and logging out looked like it did nothing. A reload starts clean everywhere.
    window.location.assign(redirectTo);
  }

  return (
    <button type="button" role={role} disabled={busy} onClick={logOut} className={className}>
      {label}
    </button>
  );
}
