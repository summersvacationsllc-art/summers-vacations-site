import Link from "next/link";
import { ArrowRight, Snowflake, TreePine, Car, CheckCircle2, CalendarDays } from "lucide-react";

/**
 * TEMPORARY "Christmas in the Snow — Open Dec 13–18" homepage section.
 *
 * To turn it OFF after Dec 18 (or sooner): set SNOW_WEEK_SECTION_ENABLED to false.
 * It also hides itself automatically at/after SNOW_WEEK_SECTION_ENDS_AT, so it
 * disappears once the window has passed even if nobody flips the switch.
 *
 * To remove it completely: delete this file and the two lines in
 * src/app/(home)/page.tsx that import and render <ChristmasSnowWeekSection />.
 *
 * Booking pathways (all stay on mybransonvacation.com):
 * - Header "Check Availability" -> /#stays, the homepage homes grid (the site has
 *   no /book or /availability route; the homepage "Book Your Stay" buttons go to
 *   the external Guesty booking site).
 * - Unit name -> /property/<slug>, the home's details page.
 * - "Book Now" -> /property/<slug>. Each property page's own "Book Your Stay"
 *   button opens that home's direct booking page, so guests see details first
 *   and book from the home's page. Property pages have no booking anchor id
 *   (the only #book id is on the Airbnb/VRBO card), so no anchor is used.
 *
 * Open dates come from the Guesty pull on Sat Dec 12, 2026, 7:47 AM CT.
 * Text and links only — no unit photos (not every unit has verified 2026
 * Christmas interior photos). No prices, discounts, showtimes or addresses.
 */
export const SNOW_WEEK_SECTION_ENABLED = true;

/** End of Fri Dec 18, 2026 in Central Time (midnight starting Sat Dec 19, CST = UTC-6). */
export const SNOW_WEEK_SECTION_ENDS_AT = "2026-12-19T06:00:00Z";

/** Homepage homes grid — the site's on-site place to browse every home. */
const CHECK_AVAILABILITY_HREF = "/#stays";

type SnowWeekStay = {
  name: string;
  dates: string;
  href: string;
  note?: string;
};

const SNOW_WEEK_STAYS: SnowWeekStay[] = [
  {
    name: "Branson Family Haven",
    dates: "Open Dec 13–18",
    href: "/property/branson-family-haven",
    note: "2-night minimum",
  },
  {
    name: "Rustic Ozark Retreat",
    dates: "Open Dec 13–17",
    href: "/property/rustic-ozark-retreat",
  },
  {
    name: "Silver Dollar Adventure Escape",
    dates: "Open Dec 13–17",
    href: "/property/silver-dollar-adventure-escape",
    note: "2-night minimum",
  },
  {
    name: "Silver Dollar Suite",
    dates: "Open Dec 13–17",
    href: "/property/silver-dollar-suite",
  },
  {
    name: "The Whistle Stop",
    dates: "Open Dec 13–17",
    href: "/property/whistle-stop",
  },
  {
    name: "Silver Dollar Hideaway",
    dates: "Open Dec 13–14 & 16–17",
    href: "/property/silver-dollar-hideaway",
  },
  {
    name: "The Penthouse",
    dates: "Open Dec 16",
    href: "/property/the-penthouse",
  },
  {
    name: "Double Condo",
    dates: "Open Dec 16",
    href: "/property/double-condo",
  },
];

export default function ChristmasSnowWeekSection({ now }: { now?: Date }) {
  if (!SNOW_WEEK_SECTION_ENABLED) return null;
  if ((now ?? new Date()).getTime() >= Date.parse(SNOW_WEEK_SECTION_ENDS_AT)) {
    return null;
  }

  return (
    <section
      id="christmas-in-the-snow"
      aria-labelledby="christmas-in-the-snow-heading"
      className="relative z-10 px-4 sm:px-6 pt-12 sm:pt-16"
    >
      <div className="max-w-7xl mx-auto rounded-3xl overflow-hidden border border-sky-100 shadow-lg shadow-sky-900/5 bg-gradient-to-br from-[#0c4a6e] via-[#0c4a6e] to-[#0e7490]">
        <div className="px-5 sm:px-10 pt-8 sm:pt-10 pb-6 sm:pb-8 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-white/15 text-amber-300 border border-white/20">
            <Snowflake size={13} aria-hidden="true" />
            Snow week · Dec 13–18
          </div>
          <h2
            id="christmas-in-the-snow-heading"
            className="font-display mt-4 text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight"
          >
            Christmas in the Snow —{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-300 to-teal-300">
              Open Dec 13–18
            </span>
          </h2>
          <p className="mt-4 text-base sm:text-lg text-sky-100/90 max-w-3xl mx-auto leading-relaxed">
            About 4.6 inches of snow is in the Branson forecast for Monday,
            Dec 14. Picture Christmas lights glowing through fresh Ozark snow,
            then coming back to a cozy stay with a Christmas tree, close to
            Branson&apos;s holiday lights.
          </p>

          <ul className="mt-6 flex flex-col sm:flex-row sm:flex-wrap justify-center gap-2.5 sm:gap-3 text-sm text-left sm:text-center">
            {[
              {
                icon: Snowflake,
                text: "Weather-adjusted rates for the snow week",
              },
              {
                icon: Car,
                text: "Plowed, maintained parking and access",
              },
              {
                icon: CheckCircle2,
                text: "Salted driveways and walkways at our Notch Estates homes",
              },
              {
                icon: TreePine,
                text: "Cozy Christmas-tree stays near Branson's holiday lights",
              },
            ].map(({ icon: Icon, text }) => (
              <li
                key={text}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-sky-50 font-semibold"
              >
                <Icon size={15} className="text-teal-300 shrink-0" aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>

          <div className="mt-7 flex justify-center">
            <a
              href={CHECK_AVAILABILITY_HREF}
              className="btn-book inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full text-sm sm:text-base no-underline"
            >
              <CalendarDays size={18} strokeWidth={2.5} aria-hidden="true" />
              Check Availability
              <ArrowRight size={18} strokeWidth={2.5} aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="bg-white/95 px-4 sm:px-8 py-6 sm:py-8">
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {SNOW_WEEK_STAYS.map((s) => (
              <li
                key={s.href}
                className="h-full flex flex-col justify-between gap-3 rounded-2xl border border-sky-100 bg-white p-4 shadow-sm"
              >
                <div>
                  <h3 className="text-base font-extrabold">
                    <Link
                      href={s.href}
                      className="text-[#0c4a6e] hover:text-[#0ea5e9] transition-colors no-underline"
                    >
                      {s.name}
                    </Link>
                  </h3>
                  <div className="mt-1.5 inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-700 border border-teal-100">
                    {s.dates}
                  </div>
                  {s.note && (
                    <div className="mt-1.5 text-xs text-slate-500">{s.note}</div>
                  )}
                  <div className="mt-2">
                    <Link
                      href={s.href}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#0ea5e9] no-underline hover:underline"
                    >
                      See details
                      <ArrowRight size={13} strokeWidth={2.5} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
                <Link
                  href={s.href}
                  aria-label={`Book Now: ${s.name}, ${s.dates}`}
                  className="btn-book inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full text-sm no-underline"
                >
                  Book Now
                  <ArrowRight size={14} strokeWidth={2.5} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-center text-xs text-slate-500">
            Open dates as of Dec 12. Availability can change, so check the home&apos;s
            page for your dates.
          </p>
        </div>
      </div>
    </section>
  );
}
