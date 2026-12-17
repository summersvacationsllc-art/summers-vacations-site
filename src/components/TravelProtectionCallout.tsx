"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ShieldCheck, CheckCircle2, X } from "lucide-react";

/**
 * Optional "Travel Protection" info button + modal for direct bookings.
 *
 * OFF by default. It renders only when the build-time env var
 * NEXT_PUBLIC_TRAVEL_PROTECTION_ENABLED is exactly "true".
 * Because NEXT_PUBLIC_* values are baked in at build time, turning it on (or
 * off) requires a new build/deploy after changing the variable.
 *
 * To turn it on for a single preview only:
 *   vercel --build-env NEXT_PUBLIC_TRAVEL_PROTECTION_ENABLED=true
 */
export const TRAVEL_PROTECTION_ENABLED =
  process.env.NEXT_PUBLIC_TRAVEL_PROTECTION_ENABLED === "true";

type Props = {
  /**
   * "property" = on the dark property hero (left aligned);
   * "home" = on a light homepage booking area (centered);
   * "dark" = on a dark homepage section such as the hero or big CTA (centered);
   * "light-left" = on a light homepage section, left aligned (e.g. "Why us").
   */
  variant?: "property" | "home" | "dark" | "light-left";
  className?: string;
};

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

export default function TravelProtectionCallout({
  variant = "property",
  className = "",
}: Props) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const body = document.body;
    const prevOverflow = body.style.overflow;
    const prevPadding = body.style.paddingRight;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    body.style.overflow = "hidden";
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;

    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        return;
      }
      if (e.key !== "Tab") return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const items = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE)
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (items.length === 0) {
        e.preventDefault();
        dialog.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (!active || !dialog.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      body.style.overflow = prevOverflow;
      body.style.paddingRight = prevPadding;
      trigger?.focus();
    };
  }, [open]);

  if (!TRAVEL_PROTECTION_ENABLED) return null;

  const isDark = variant === "property" || variant === "dark";
  const centered = variant === "home" || variant === "dark";

  const buttonClass = !isDark
    ? "inline-flex items-center gap-1.5 rounded-full border border-[#0c4a6e]/25 bg-white px-4 py-2 text-[13px] font-semibold text-[#0c4a6e] hover:border-[#0c4a6e]/50 hover:bg-sky-50 transition-colors"
    : "inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-transparent px-4 py-2 text-[13px] font-semibold text-white/95 hover:bg-white/10 hover:border-white/70 transition-colors";

  const modal =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-[#0c4a6e]/70 backdrop-blur-sm p-0 sm:p-6"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) close();
            }}
            onTouchStart={(e) => {
              if (e.target === e.currentTarget) close();
            }}
            data-travel-protection-backdrop
          >
            <div
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              tabIndex={-1}
              className="relative w-full sm:max-w-2xl max-h-[92dvh] sm:max-h-[88vh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl outline-none"
            >
              <div className="flex items-start gap-3 border-b border-amber-100 bg-amber-50 px-5 sm:px-7 py-4 sm:py-5">
                <span className="flex-shrink-0 w-10 h-10 rounded-xl bg-white border border-amber-200 flex items-center justify-center text-amber-600">
                  <ShieldCheck size={22} strokeWidth={2.2} aria-hidden />
                </span>
                <h2
                  id={titleId}
                  className="font-display text-xl sm:text-2xl font-bold text-[#0c4a6e] m-0 flex-1 self-center leading-snug"
                >
                  You&apos;re Coming Into Our Homes—We Want You to Book With Peace of Mind
                </h2>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={close}
                  aria-label="Close"
                  className="flex-shrink-0 -mr-2 w-10 h-10 rounded-full flex items-center justify-center text-[#0c4a6e] hover:bg-amber-100 border-0 bg-transparent cursor-pointer"
                >
                  <X size={22} aria-hidden />
                </button>
              </div>

              <div className="overflow-y-auto overscroll-contain px-5 sm:px-7 py-5 text-left">
                <p className="m-0 text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                  When you stay with us in Branson, you&apos;re not booking a
                  cookie-cutter rental—you&apos;re coming into homes we take
                  real pride in caring for down to the little details. As
                  property owners, we put genuine care into every condo and
                  house we offer, and we want to keep your family&apos;s
                  getaway affordable by letting you skip the big service fees
                  Airbnb and Vrbo charge.
                </p>
                <p className="mt-4 mb-0 text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                  We also know life happens. Kids get sick, weather turns, and
                  plans change. As owners, last-minute cancellations are tough
                  to rebook, which is why our direct bookings use a 14-day
                  cancellation window on our 2-bedroom condos and a 30-day
                  window on our larger homes. Still, we want you to feel
                  completely comfortable booking ahead knowing you&apos;re taken
                  care of if the unexpected comes up.
                </p>
                <p className="mt-4 mb-0 text-sm sm:text-[15px] text-slate-700 leading-relaxed">
                  That&apos;s why we added optional{" "}
                  <strong className="text-[#0c4a6e]">Travel Protection</strong>{" "}
                  right at checkout. You stay protected when life throws a
                  curveball—and{" "}
                  <strong className="text-[#0c4a6e]">
                    even with Travel Protection added, booking direct with us is
                    still cheaper than booking the same stay on Airbnb or Vrbo
                    without insurance.
                  </strong>
                </p>

                <p className="mt-5 mb-3 text-sm sm:text-[15px] font-extrabold text-[#0c4a6e]">
                  Pick the plan that feels right for your trip (or skip
                  it—totally up to you):
                </p>
                <ul className="m-0 p-0 list-none space-y-3">
                  <li className="flex items-start gap-2.5 rounded-xl border border-sky-100 bg-sky-50/70 p-3 sm:p-4 text-sm text-slate-700 leading-relaxed">
                    <CheckCircle2 size={17} className="text-teal-600 flex-shrink-0 mt-0.5" aria-hidden />
                    <span>
                      <strong className="text-[#0c4a6e]">Basic Protection (7.95% of your booking)</strong>:
                      Has your back for the unexpected. If you have to cancel
                      or cut your trip short for any of 30+ covered
                      reasons—like sickness, injury, a family emergency,
                      severe weather, or something making the home
                      unlivable—you can get up to 100% of your rental cost
                      back. It also covers trip delays, emergency medical
                      care, lost or delayed bags, rental car damage, and
                      roadside help along the way.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl border border-sky-100 bg-sky-50/70 p-3 sm:p-4 text-sm text-slate-700 leading-relaxed">
                    <CheckCircle2 size={17} className="text-teal-600 flex-shrink-0 mt-0.5" aria-hidden />
                    <span>
                      <strong className="text-[#0c4a6e]">Extended Protection (11.2% of your booking)</strong>:
                      Gives you everything in Basic, plus Cancel For Any
                      Reason—if plans simply change for any other reason at
                      least 48 hours before check-in, you still get up to 60%
                      of your rental cost back.
                    </span>
                  </li>
                </ul>

                <p className="mt-5 mb-0 pt-3 border-t border-slate-200 text-xs text-slate-500 leading-relaxed">
                  Optional Travel Protection is available at checkout on direct
                  bookings at mybransonvacation.com, underwritten by Arch Red
                  Sky through Guesty Insurance Services. Flights aren&apos;t
                  covered, and full policy details are right there at checkout.
                </p>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className={`${centered ? "text-center" : ""} ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`${buttonClass} cursor-pointer`}
      >
        <ShieldCheck size={15} strokeWidth={2} aria-hidden className={!isDark ? "text-teal-600" : "text-sky-200"} />
        Why should I choose travel insurance?
      </button>
      {modal}
    </div>
  );
}
