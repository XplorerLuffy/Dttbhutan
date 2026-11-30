import Link from "next/link";
import type { ProfileCompletion } from "@/lib/profileCompletion";

const R = 26;
const C = 2 * Math.PI * R;

/** "Complete Your Profile" card: the whole card opens Profile & Settings, where the missing details are added. */
export default function ProfileCompletionCard({ completion }: { completion: ProfileCompletion }) {
  const { percent, complete, missing } = completion;
  const title = complete ? "Your profile is complete" : "Complete Your Profile";
  const text = complete
    ? "Your contact details are all on file."
    : `Still to add: ${missing.join(", ").toLowerCase()}.`;
  return (
    <Link
      href="/dashboard/profile"
      aria-label={`${title}. Profile ${percent}% complete. Open Profile & Settings`}
      className="group flex items-center gap-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#B89550]/60 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B89550] sm:p-5"
    >
      <div className="relative h-16 w-16 shrink-0" role="img" aria-label={`Profile ${percent}% complete`}>
        <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
          <circle cx="32" cy="32" r={R} fill="none" stroke="#EEE7D8" strokeWidth="6" />
          <circle
            cx="32"
            cy="32"
            r={R}
            fill="none"
            stroke="#B89550"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - percent / 100)}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-[#18334D]">
          {percent}%
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="font-display text-base font-semibold text-[#18334D]">{title}</h2>
        <p className="mt-0.5 text-sm text-stone-500">{text}</p>
        {!complete && <p className="mt-1.5 text-sm font-semibold text-[#B89550]">Complete profile →</p>}
      </div>
      <span aria-hidden className="shrink-0 text-xl text-stone-400 transition-transform group-hover:translate-x-0.5">
        ›
      </span>
    </Link>
  );
}
