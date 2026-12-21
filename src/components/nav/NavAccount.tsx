"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import LogoutButton from "@/components/LogoutButton";

type Me = { signedIn: false } | { signedIn: true; name: string; dashboardPath: string; role: string };

/**
 * The header's account links, for partners only (hotel, transport, guide). Customers have no
 * accounts, so a visitor sees nothing here; partners sign in from the footer. Pages are cached and
 * shared, so this asks who is signed in once the page is open, on every page change and on focus.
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
    window.addEventListener("focus", ask);
    return () => {
      live = false;
      window.removeEventListener("focus", ask);
    };
  }, [pathname]);

  if (!me.signedIn) return null;

  return (
    <div className={variant === "mobile" ? "flex items-center justify-between border-b border-stone-100 py-3" : "flex items-center gap-4"}>
      <Link href={me.dashboardPath} onClick={onNavigate} className="font-semibold text-brand-900 hover:text-brand-600">
        My dashboard
      </Link>
      <LogoutButton className="text-sm font-medium text-stone-600 hover:text-stone-900" />
    </div>
  );
}
