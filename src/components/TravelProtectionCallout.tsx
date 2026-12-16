import { ShieldCheck, CheckCircle2 } from "lucide-react";

/**
 * Optional "Travel Protection" callout for direct bookings.
 *
 * OFF by default. It renders only when the build-time env var
 * NEXT_PUBLIC_TRAVEL_PROTECTION_ENABLED is exactly "true".
 * Because NEXT_PUBLIC_* values are baked in at build time, turning it on (or
 * off) requires a new build/deploy after changing the variable.
 *
 * Turn on for a single preview only (never for Production until the plans are
 * confirmed to show in the Guesty booking engine checkout and Brian approves):
 *   vercel --build-env NEXT_PUBLIC_TRAVEL_PROTECTION_ENABLED=true
 */
export const TRAVEL_PROTECTION_ENABLED =
  process.env.NEXT_PUBLIC_TRAVEL_PROTECTION_ENABLED === "true";

type Props = {
  /** "property" = compact card for the property page; "home" = wider card for the homepage booking area. */
  variant?: "property" | "home";
  className?: string;
};

export default function TravelProtectionCallout({
  variant = "property",
  className = "",
}: Props) {
  if (!TRAVEL_PROTECTION_ENABLED) return null;

  const isHome = variant === "home";

  return (
    <aside
      aria-labelledby={`travel-protection-heading-${variant}`}
      className={`rounded-2xl border border-amber-200 bg-amber-50/80 shadow-sm ${
        isHome ? "max-w-3xl mx-auto text-left p-5 sm:p-7" : "p-4 sm:p-5"
      } ${className}`}
    >
      <div className="flex items-start gap-3">
        <span className="flex-shrink-0 w-10 h-10 rounded-xl bg-white border border-amber-200 flex items-center justify-center text-amber-600">
          <ShieldCheck size={22} strokeWidth={2.2} aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="m-0 text-[11px] font-extrabold uppercase tracking-widest text-amber-700">
            Optional add-on · Direct bookings
          </p>
          <h2
            id={`travel-protection-heading-${variant}`}
            className={`font-display font-bold text-[#0c4a6e] m-0 mt-0.5 ${
              isHome ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl"
            }`}
          >
            Protect Your Branson Getaway
          </h2>
        </div>
      </div>

      <p className="mt-4 mb-0 text-sm sm:text-[15px] text-slate-700 leading-relaxed">
        Plans change. A sick little one, a delayed flight, a work emergency. When
        you book directly with us, you can add optional Travel Protection at
        checkout, so a change of plans doesn&apos;t cost you your whole trip. As
        your local Branson host, we want you to book with confidence.
      </p>

      <p className="mt-4 mb-2 text-sm font-extrabold text-[#0c4a6e]">
        Choose the coverage that fits your trip:
      </p>
      <ul className="m-0 p-0 list-none space-y-2">
        <li className="flex items-start gap-2 text-sm text-slate-700 leading-relaxed">
          <CheckCircle2 size={16} className="text-teal-600 flex-shrink-0 mt-0.5" aria-hidden />
          <span>
            <strong className="text-[#0c4a6e]">Basic Protection:</strong> 7.95% of
            your booking total. It covers 100% of your trip cost for listed
            reasons.
          </span>
        </li>
        <li className="flex items-start gap-2 text-sm text-slate-700 leading-relaxed">
          <CheckCircle2 size={16} className="text-teal-600 flex-shrink-0 mt-0.5" aria-hidden />
          <span>
            <strong className="text-[#0c4a6e]">Extended Protection:</strong> 11.2%
            of your booking total. It covers 100% of your trip cost for listed
            reasons, plus 60% back if you cancel for any other reason.
          </span>
        </li>
      </ul>

      <p className="mt-4 mb-0 text-sm text-slate-700 leading-relaxed">
        Just pick a plan when you book. It&apos;s completely optional, and you can
        skip it.
      </p>

      <p className="mt-4 mb-0 pt-3 border-t border-amber-200 text-xs text-slate-500 leading-relaxed">
        Travel Protection is available only for stays booked directly at
        mybransonvacation.com. Airbnb and Vrbo bookings use those platforms&apos;
        own protection options. Policies are underwritten by Arch Red Sky and
        offered through Guesty Insurance Services. Airfare isn&apos;t covered. See
        full policy terms at checkout.
      </p>
    </aside>
  );
}
