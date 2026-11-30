import Link from "next/link";
import { LogoLockup } from "@/components/Logo";

/**
 * `welcome` is the traveler-facing look (login, sign-up): a navy panel with the
 * logo above one white card. The default plain layout stays for the admin
 * sign-in and set-password pages.
 */
export default function AuthLayout({ children, variant = "plain" }: { children: React.ReactNode; variant?: "plain" | "welcome" }) {
  if (variant === "welcome") {
    return (
      <div className="-mx-4 flex min-h-[78vh] flex-col items-center justify-center rounded-none bg-gradient-to-br from-[#18334D] via-[#1d4263] to-[#0f2336] px-4 py-10 sm:mx-0 sm:rounded-3xl">
        <Link href="/" className="mb-6 flex flex-col items-center rounded-xl bg-white/95 px-5 py-3">
          <LogoLockup className="h-auto w-48 sm:w-56" />
        </Link>
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl sm:p-8">{children}</div>
        <p className="mt-8 text-center text-xs text-white/70">
          © {new Date().getFullYear()} Droelma Tours &amp; Travels. All rights reserved.
        </p>
      </div>
    );
  }
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center py-10">
      <Link href="/" className="mb-6 flex flex-col items-center">
        <LogoLockup className="h-auto w-64 sm:w-72" />
      </Link>

      <div className="w-full max-w-md">{children}</div>

      <p className="mt-10 text-center text-xs text-stone-500">
        © {new Date().getFullYear()} Droelma Tours &amp; Travels. All rights reserved.
      </p>
    </div>
  );
}
