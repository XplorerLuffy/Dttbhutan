"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import LogoutButton from "@/components/LogoutButton";
import { initialsOf } from "@/lib/greeting";

type Me = { signedIn: false } | { signedIn: true; name: string; dashboardPath: string; role: string };

/**
 * The header's account control. Pages are cached and shared, so they are
 * served with "Log in"; this asks who is signed in once the page is open and
 * swaps in the person's account link and a log-out button. It asks again on
 * every page change (a login ends in a client-side navigation, which does not
 * reload the header) and when the tab regains focus.
 */
export default function NavAccount({ variant = "desktop", onNavigate }: { variant?: "desktop" | "mobile"; onNavigate?: () => void }) {
  const pathname = usePathname();
  const [me, setMe] = useState<Me>({ signedIn: false });

  useEffect(() => {
    let live = true;
    const ask = () =>
      fetch("/api/auth/me", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : { signedIn: false }))
        .then((m: Me) => live && setMe(m))
        .catch(() => {});
    ask();
    const onFocus = () => ask();
    window.addEventListener("focus", onFocus);
    return () => {
      live = false;
      window.removeEventListener("focus", onFocus);
    };
  }, [pathname]);

  const first = me.signedIn ? me.name.trim().split(/\s+/)[0] : "";
  const label = me.signedIn ? (me.role === "TRAVELER" ? "My trips" : "My dashboard") : "";

  if (variant === "mobile") {
    return me.signedIn ? (
      <div className="flex items-center justify-between border-b border-stone-100 py-3">
        <Link href={me.dashboardPath} onClick={onNavigate} className="text-base font-medium text-stone-800">
          {label} <span className="text-stone-400">· {first}</span>
        </Link>
        <LogoutButton className="text-sm font-medium text-stone-600 hover:text-stone-900" />
      </div>
    ) : (
      <Link href="/login" onClick={onNavigate} className="block border-b border-stone-100 py-3 text-base font-medium text-stone-800">
        Log in
      </Link>
    );
  }

  return <DesktopMenu me={me} />;
}

/**
 * Desktop: a heart (the wishlist) and a pill holding an avatar and a hamburger
 * that opens a small menu. Signed out it offers Log in and Create an account.
 * Items for pages that don't exist yet (Profile & Settings) are shown as
 * "Coming soon" rather than linking to nothing.
 */
function DesktopMenu({ me }: { me: Me }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const traveler = me.signedIn && me.role === "TRAVELER";
  const wishlist = "/dashboard#wishlist";
  const heartHref = traveler ? wishlist : me.signedIn ? me.dashboardPath : `/login?next=${encodeURIComponent(wishlist)}`;
  const item = "block w-full px-5 py-2.5 text-left text-[15px] text-stone-900 transition-colors hover:bg-stone-50 focus-visible:bg-stone-50 focus-visible:outline-none";

  return (
    <div className="flex items-center gap-3">
      <Link href={heartHref} aria-label="Wishlist" title="Wishlist" className="text-brand-900 transition-colors hover:text-brand-600">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
          <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
        </svg>
      </Link>

      <div ref={box} className="relative">
        <button
          ref={button}
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={me.signedIn ? `Account menu for ${me.name}` : "Account menu"}
          className="flex items-center gap-2 rounded-full border border-stone-300 bg-white py-1 pl-1 pr-3 shadow-sm transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-800">
            {me.signedIn ? (
              initialsOf(me.name)
            ) : (
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21a8 8 0 0 1 16 0Z" />
              </svg>
            )}
          </span>
          <svg viewBox="0 0 24 24" className="h-5 w-5 text-stone-800" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>

        {open && (
          <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-stone-200 bg-white py-2 shadow-xl">
            {me.signedIn ? (
              <>
                <p className="truncate px-5 pb-1.5 pt-1 text-xs text-stone-500">{me.name}</p>
                <Link role="menuitem" href={me.dashboardPath} className={item}>
                  {traveler ? "My Trips" : "My Dashboard"}
                </Link>
                {traveler && (
                  <span role="menuitem" aria-disabled="true" className="flex w-full items-center justify-between gap-2 whitespace-nowrap px-5 py-2.5 text-[15px] text-stone-400">
                    Profile &amp; Settings <span className="text-[11px]">Coming soon</span>
                  </span>
                )}
                <Link role="menuitem" href="/contact" className={item}>
                  Help
                </Link>
                <LogoutButton role="menuitem" label="Log Out" className={item} />
              </>
            ) : (
              <>
                <Link role="menuitem" href="/login" className={item}>
                  Log In
                </Link>
                <Link role="menuitem" href="/register" className={item}>
                  Create an Account
                </Link>
                <Link role="menuitem" href="/contact" className={item}>
                  Help
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
