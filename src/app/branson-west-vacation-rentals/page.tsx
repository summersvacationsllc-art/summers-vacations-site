import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, MapPin, Phone, Users } from "lucide-react";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildItemListJsonLd,
  safeJsonLd,
} from "@/lib/schema";
import { BOOK_URL, PHONE, PHONE_HREF, PROPERTIES, propertyPath } from "@/lib/site";
import { SITE_NAME } from "@/lib/site-meta";

export const metadata: Metadata = {
  title: {
    absolute: "Branson West Vacation Rentals | Notch Estates Condos",
  },
  description:
    "Family-friendly Branson West vacation rental condos in Notch Estates, about 1 mile from Silver Dollar City, with a lake, pools and playground.",
  alternates: {
    canonical: "/branson-west-vacation-rentals",
  },
  openGraph: {
    title: "Branson West Vacation Rentals | Notch Estates Condos",
    description:
      "Family-friendly Branson West vacation rental condos in Notch Estates, about 1 mile from Silver Dollar City, with a lake, pools and playground.",
    url: "/branson-west-vacation-rentals",
    type: "website",
    locale: "en_US",
    siteName: SITE_NAME,
    images: [
      {
        url: "/property-photos/notch-estates/01-notch-estates-sign.jpg",
        alt: "Welcome to Notch Estates, about 1 mile from Silver Dollar City",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Branson West Vacation Rentals | Notch Estates Condos",
    description:
      "Family-friendly Branson West vacation rental condos in Notch Estates, about 1 mile from Silver Dollar City, with a lake, pools and playground.",
    images: ["/property-photos/notch-estates/01-notch-estates-sign.jpg"],
  },
};

const NOTCH_SLUGS = [
  "the-penthouse",
  "rustic-ozark-retreat",
  "woodland-retreat",
  "double-condo",
  "remodeled-condo",
  "silver-dollar-suite",
  "silver-dollar-city-adventure-escape",
  "whistle-stop",
] as const;

const CARD_SUMMARIES: Record<string, { anchor: string; summary: string; photo: string; alt: string }> = {
  "the-penthouse": {
    anchor: "The Penthouse: top-floor Notch Estates condo with mountain views",
    summary: "Top-floor condo with a mountain-view deck, electric fireplace, and Keurig coffee bar. 2BR · Sleeps 6.",
    photo: "/property-photos/penthouse/fall/02-porch.jpg",
    alt: "The Penthouse covered porch in Notch Estates, Branson West",
  },
  "rustic-ozark-retreat": {
    anchor: "Rustic Ozark Retreat: cozy Notch Estates condo with log beds and fireplace",
    summary: "Log beds, electric fireplace, covered deck, and Keurig coffee bar. 2BR · Sleeps 6.",
    photo: "/property-photos/rustic-ozark-retreat/fall/01-porch.jpg",
    alt: "Rustic Ozark Retreat covered front porch in Branson West",
  },
  "woodland-retreat": {
    anchor: "Woodland Retreat: family Branson West condo with bunk room",
    summary: "Family-friendly condo with a kids' bunk room, games, pack 'n play, and fireplace. 2BR · Sleeps 6.",
    photo: "/property-photos/woodland-retreat/fall/07.jpg",
    alt: "Woodland Retreat living area in Notch Estates, Branson West",
  },
  "double-condo": {
    anchor: "Double Condo: 4-bedroom Notch Estates group condo sleeping 12+",
    summary: "Combines The Penthouse and Rustic Ozark Retreat — two kitchens, two coffee bars, two fireplaces. 4BR · Sleeps 12+.",
    photo: "/property-photos/double-condo/aaa-doublecondo.jpg",
    alt: "Double Condo living space in Notch Estates, Branson West",
  },
  "remodeled-condo": {
    anchor: "Silver Dollar Hideaway: first-floor Branson West condo with no stairs",
    summary: "Freshly remodeled first-floor condo with no stairs into the unit, open living room, and full kitchen. 2BR · Sleeps 6.",
    photo: "/property-photos/silver-dollar-hideaway/aaa-living.jpg",
    alt: "Silver Dollar Hideaway open living room in Notch Estates, Branson West",
  },
  "silver-dollar-suite": {
    anchor: "Silver Dollar Suite: top-floor Branson West suite with no-step entrance",
    summary: "Top-floor 2BR/2BA suite with a fireplace living room, private no-step entrance, and its own carport. Sleeps 4.",
    photo: "/property-photos/silver-dollar-suite/front-exterior.jpg",
    alt: "Silver Dollar Suite covered porch and no-step entry in Branson West",
  },
  "silver-dollar-city-adventure-escape": {
    anchor: "Silver Dollar Adventure Escape: 4BR Branson West townhouse with game room",
    summary: "4BR/4BA townhouse with a Galaga arcade game, foosball table, and kids' bunk room. Sleeps 14.",
    photo: "/property-photos/silver-dollar-city-adventure-escape/aaa-bunk-game-room.jpg",
    alt: "Silver Dollar Adventure Escape bunk and game room in Branson West",
  },
  "whistle-stop": {
    anchor: "The Whistle Stop at Notch: Branson West condo with train bunk bedroom",
    summary: "Notch Estates condo with a king master bedroom and a train-themed bedroom with queen plus twin-over-twin bunks. 2BR/2BA · Sleeps 6.",
    photo: "/property-photos/whistle-stop/live-01.jpg",
    alt: "The Whistle Stop at Notch interior in Branson West",
  },
};

const FAQS = [
  {
    question: "Where are your Branson West vacation rentals?",
    answer:
      "Our condos are in Notch Estates in Branson West, Missouri, about 1 mile from Silver Dollar City.",
  },
  {
    question: "How far are the condos from Silver Dollar City?",
    answer:
      "Notch Estates is about 1 mile from Silver Dollar City, putting you minutes from the park entrance and Table Rock Lake.",
  },
  {
    question: "What is there to do in Notch Estates?",
    answer:
      "The community has a 5-acre catch-and-release fishing lake with a covered dock, a nature trail, a children's playground, a basketball court, picnic pavilions with charcoal grills, and a horseshoe pit. The community pool is open seasonally, May through September.",
  },
  {
    question: "Do you have a Branson condo for a large group or family reunion?",
    answer:
      "Yes. The Double Condo combines The Penthouse and Rustic Ozark Retreat for 4 bedrooms and 4 baths and sleeps 12+. Silver Dollar Adventure Escape is a 4-bedroom, 4-bath townhouse that sleeps 14.",
  },
  {
    question: "Do you have a condo with no stairs?",
    answer:
      "Silver Dollar Hideaway is a first-floor condo with no stairs into the unit. Silver Dollar Suite has a private, no-step entrance and its own carport.",
  },
  {
    question: "What are check-in and check-out times?",
    answer: "Check-in is 4:00 PM and check-out is 10:00 AM.",
  },
  {
    question: "Is smoking allowed?",
    answer: "No smoking or vaping inside or on the decks.",
  },
  {
    question: "How do I book direct?",
    answer:
      "Open the home you want, choose Book Your Stay, and pick your dates. You can also call 314-565-0589.",
  },
];

const COMMUNITY_PHOTOS = [
  {
    src: "/property-photos/notch-estates/03-lake-covered-dock.jpg",
    alt: "5-acre catch-and-release fishing lake and covered dock in Notch Estates, Branson West",
    caption: "Catch-and-release fishing lake & covered dock",
  },
  {
    src: "/property-photos/notch-estates/06-lake-dock-fishing.jpg",
    alt: "Fishing from the covered dock at Notch Estates in Branson West",
    caption: "Quiet morning fishing on the lake",
  },
  {
    src: "/property-photos/notch-estates/07-nature-trail.jpg",
    alt: "Wooded nature trail in Notch Estates, Branson West",
    caption: "Wooded nature trail (note: rocky and steep down to the lake)",
  },
  {
    src: "/property-photos/notch-estates/08-playground.jpg",
    alt: "Children's playground in Notch Estates, Branson West",
    caption: "Children's playground",
  },
  {
    src: "/property-photos/notch-estates/12-pool.jpg",
    alt: "Seasonal outdoor community pool in Notch Estates, Branson West",
    caption: "Seasonal community pool (May–September)",
  },
];

export default function BransonWestVacationRentalsPage() {
  const notchHomes = NOTCH_SLUGS.map((slug) =>
    PROPERTIES.find((p) => p.slug === slug),
  ).filter((p): p is NonNullable<typeof p> => Boolean(p));

  const itemListSchema = buildItemListJsonLd(
    "Notch Estates vacation rentals in Branson West, MO",
    notchHomes.map((home) => ({
      name: home.name,
      path: propertyPath(home.slug),
    })),
  );

  const breadcrumbSchema = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Branson West Vacation Rentals", path: "/branson-west-vacation-rentals" },
  ]);

  const faqSchema = buildFaqJsonLd(FAQS);

  return (
    <main className="min-h-screen bg-white text-slate-800">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(itemListSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(faqSchema) }}
      />

      {/* Top Navigation */}
      <nav className="sticky top-0 z-50 bg-white/95 backdrop-blur border-b border-sky-100">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 no-underline">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-extrabold text-white bg-gradient-to-br from-[#0c4a6e] to-[#0ea5e9]">
              MB
            </div>
            <span className="text-sm font-bold text-[#0c4a6e]">
              My Branson Vacation
            </span>
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/map"
              className="hidden sm:inline text-sm font-semibold text-slate-600 hover:text-[#0c4a6e] no-underline"
            >
              Branson Map
            </Link>
            <Link
              href="/branson"
              className="hidden sm:inline text-sm font-semibold text-slate-600 hover:text-[#0c4a6e] no-underline"
            >
              Live Guide
            </Link>
            <a
              href={BOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-book text-xs px-5 py-2.5 rounded-full no-underline inline-flex items-center gap-1.5"
            >
              Book Your Stay
              <ArrowRight size={14} strokeWidth={2.5} />
            </a>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="bg-gradient-to-br from-[#0c4a6e] via-[#0c4a6e] to-[#0ea5e9] text-white py-14 sm:py-20 px-4">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <nav aria-label="Breadcrumb" className="text-xs text-sky-200 mb-4">
              <Link href="/" className="text-sky-200 hover:text-amber-300 no-underline">
                Home
              </Link>
              <span className="mx-2">/</span>
              <span className="text-white font-semibold">Branson West Vacation Rentals</span>
            </nav>
            <h1 className="font-display text-3xl sm:text-5xl font-bold leading-tight text-white">
              Branson West Vacation Rentals Near Silver Dollar City
            </h1>
            <p className="mt-4 text-sky-100 text-base sm:text-lg leading-relaxed">
              Clean, family-friendly condos in Notch Estates, Branson West — about 1 mile from
              Silver Dollar City. Real photos of our real places, and as Branson property owners,
              Brian and Chantel Summers answer directly.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="#notch-condos"
                className="btn-book px-6 py-3 rounded-full text-sm no-underline inline-flex items-center gap-2"
              >
                Explore Notch Estates Condos
                <ArrowRight size={16} strokeWidth={2.5} />
              </a>
              <a
                href={PHONE_HREF}
                className="px-5 py-3 rounded-full text-sm font-semibold border border-white/30 text-white hover:bg-white/10 no-underline inline-flex items-center gap-2"
              >
                <Phone size={15} />
                {PHONE}
              </a>
            </div>
          </div>
          <div className="rounded-2xl overflow-hidden shadow-xl bg-sky-950/30">
            <img
              src="/property-photos/notch-estates/01-notch-estates-sign.jpg"
              alt="Welcome to Notch Estates, about 1 mile from Silver Dollar City"
              className="w-full h-auto block"
            />
          </div>
        </div>
      </section>

      {/* 8 Notch Estates Condos */}
      <section id="notch-condos" className="py-14 sm:py-20 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-10">
            <span className="text-xs font-extrabold tracking-widest uppercase text-[#0ea5e9]">
              Notch Estates · Branson West, MO
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0c4a6e] mt-1">
              Notch Estates condos in Branson West
            </h2>
            <p className="mt-3 text-slate-600 leading-relaxed">
              Every stay below sits inside Notch Estates in Branson West. Open any home for full
              photo galleries, room details, and direct booking.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {notchHomes.map((home) => {
              const info = CARD_SUMMARIES[home.slug];
              const href = propertyPath(home.slug);
              return (
                <article
                  key={home.slug}
                  className="bg-white rounded-2xl border border-sky-100 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col"
                >
                  <Link href={href} className="block bg-sky-50">
                    <img
                      src={info.photo}
                      alt={info.alt}
                      loading="lazy"
                      className="w-full h-auto block"
                    />
                  </Link>
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#0ea5e9] mb-1">
                      <Users size={13} />
                      <span>
                        {home.beds} · Sleeps {home.sleeps}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#0c4a6e]">
                      <Link href={href} className="text-[#0c4a6e] hover:text-[#0ea5e9] no-underline">
                        {home.name}
                      </Link>
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed flex-1">
                      {info.summary}
                    </p>
                    <Link
                      href={href}
                      className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[#0c4a6e] hover:text-[#0ea5e9] no-underline"
                    >
                      {info.anchor}
                      <ArrowRight size={14} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why stay in Notch Estates */}
      <section className="py-14 sm:py-16 px-4 bg-sky-50">
        <div className="max-w-7xl mx-auto">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0c4a6e]">
            Why stay in Notch Estates
          </h2>
          <p className="mt-3 text-slate-600 max-w-3xl leading-relaxed">
            Notch Estates gives families room to unwind between park days — wooded Ozark scenery
            with community amenities right on property. Please note: the trail down to the lake is
            a bit rocky and steep.
          </p>
          <ul className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm text-slate-700">
            {[
              "5-acre catch-and-release fishing lake with a covered dock",
              "Wooded nature trail",
              "Children's playground",
              "Basketball court & horseshoe pit",
              "Picnic pavilions with charcoal grills",
              "Seasonal outdoor community pool (May–September)",
            ].map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 bg-white rounded-xl px-4 py-3 border border-sky-100"
              >
                <CheckCircle2 size={16} className="text-[#0ea5e9] mt-0.5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {COMMUNITY_PHOTOS.map((photo) => (
              <figure
                key={photo.src}
                className="bg-white rounded-2xl overflow-hidden border border-sky-100 shadow-sm m-0"
              >
                <img
                  src={photo.src}
                  alt={photo.alt}
                  loading="lazy"
                  className="w-full h-auto block"
                />
                <figcaption className="px-4 py-2.5 text-xs text-slate-600">
                  {photo.caption}
                </figcaption>
              </figure>
            ))}
          </div>

          <div className="mt-6">
            <Link
              href="/map"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0c4a6e] hover:text-[#0ea5e9] no-underline"
            >
              <MapPin size={15} />
              See Notch Estates on our interactive Branson map
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* Location, Groups, Easy-Access, Kids */}
      <section className="py-14 sm:py-16 px-4">
        <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-8">
          <div className="bg-white rounded-2xl p-6 border border-sky-100 shadow-sm">
            <h2 className="font-display text-2xl font-bold text-[#0c4a6e]">
              Close to Silver Dollar City and Branson attractions
            </h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Every Notch Estates condo sits about 1 mile from Silver Dollar City — ideal for
              summer coasters, Harvest Festival, and Old Time Christmas. You are also minutes from
              Table Rock Lake, Dogwood Canyon, and Branson Landing.
            </p>
            <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold">
              <Link href="/branson" className="text-[#0c4a6e] hover:text-[#0ea5e9]">
                Branson Live Guide →
              </Link>
              <Link href="/map" className="text-[#0c4a6e] hover:text-[#0ea5e9]">
                Interactive Map →
              </Link>
              <Link href="/fall-guide" className="text-[#0c4a6e] hover:text-[#0ea5e9]">
                Fall Guide →
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-sky-100 shadow-sm">
            <h2 className="font-display text-2xl font-bold text-[#0c4a6e]">
              Condos for bigger groups and reunions
            </h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Traveling with extended family?{" "}
              <Link href="/property/double-condo" className="font-semibold text-[#0c4a6e]">
                Double Condo
              </Link>{" "}
              combines The Penthouse and Rustic Ozark Retreat for 4 bedrooms, 4 baths, two full
              kitchens, two coffee bars, and two fireplaces (sleeps 12+). Note: because Double
              Condo uses those same two physical units, it is unavailable whenever either unit is
              booked separately.{" "}
              <Link
                href="/property/silver-dollar-adventure-escape"
                className="font-semibold text-[#0c4a6e]"
              >
                Silver Dollar Adventure Escape
              </Link>{" "}
              is a 4-bedroom, 4-bath townhouse with a Galaga arcade game, foosball, and a kids&apos;
              bunk room (sleeps 14).
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-sky-100 shadow-sm">
            <h2 className="font-display text-2xl font-bold text-[#0c4a6e]">
              No-stairs and easy-access options
            </h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              <Link href="/property/silver-dollar-hideaway" className="font-semibold text-[#0c4a6e]">
                Silver Dollar Hideaway
              </Link>{" "}
              is a freshly remodeled first-floor condo with no stairs into the unit, smart-lock
              self check-in, and free parking right outside.{" "}
              <Link href="/property/silver-dollar-suite" className="font-semibold text-[#0c4a6e]">
                Silver Dollar Suite
              </Link>{" "}
              offers a private, no-step entrance and its own carport.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-sky-100 shadow-sm">
            <h2 className="font-display text-2xl font-bold text-[#0c4a6e]">
              Condos with kids in mind
            </h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              <Link href="/property/woodland-retreat" className="font-semibold text-[#0c4a6e]">
                Woodland Retreat
              </Link>{" "}
              includes a kids&apos; bunk room, games, and a pack &apos;n play / travel crib.{" "}
              <Link href="/property/whistle-stop" className="font-semibold text-[#0c4a6e]">
                The Whistle Stop at Notch
              </Link>{" "}
              features a train-themed bedroom with twin-over-twin bunks.{" "}
              <Link
                href="/property/silver-dollar-adventure-escape"
                className="font-semibold text-[#0c4a6e]"
              >
                Silver Dollar Adventure Escape
              </Link>{" "}
              adds a dedicated game room and bunk room.
            </p>
          </div>
        </div>
      </section>

      {/* Standalone Indian Point House link (no comparison) */}
      <section className="py-10 px-4 bg-amber-50/70 border-y border-amber-100">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="font-display text-2xl font-bold text-[#0c4a6e]">
            Looking for a house instead?
          </h2>
          <p className="mt-2 text-slate-700">
            We also host a standalone 5-bedroom, 4-bath house at Indian Point on Table Rock Lake
            that sleeps 16.
          </p>
          <Link
            href="/branson-vacation-home-sleeps-16"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[#0c4a6e] hover:text-[#0ea5e9] no-underline"
          >
            See our Indian Point vacation home (sleeps 16)
            <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      {/* Book Direct + Meet Your Hosts */}
      <section className="py-14 sm:py-16 px-4">
        <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-8">
          <div className="bg-sky-50 rounded-2xl p-6 border border-sky-100">
            <h2 className="font-display text-2xl font-bold text-[#0c4a6e]">
              Book direct
            </h2>
            <p className="mt-3 text-sm text-slate-700 leading-relaxed">
              Book direct to skip OTA guest fees — or use the Airbnb and VRBO links on each
              property page if you prefer. Check-in is 4:00 PM and check-out is 10:00 AM.
            </p>
            <a
              href={BOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-book mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm no-underline"
            >
              Book Your Stay
              <ArrowRight size={15} />
            </a>
          </div>

          <div className="bg-sky-50 rounded-2xl p-6 border border-sky-100">
            <h2 className="font-display text-2xl font-bold text-[#0c4a6e]">
              Meet your hosts
            </h2>
            <p className="mt-3 text-sm text-slate-700 leading-relaxed">
              As Branson property owners, Brian &amp; Chantel Summers handle guest questions
              personally and keep every home stocked and spotless. Call {PHONE} anytime you need
              help picking the right condo for your trip.
            </p>
            <Link
              href="/#why-us"
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#0c4a6e] hover:text-[#0ea5e9] no-underline"
            >
              Why families book with us
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-14 sm:py-16 px-4 bg-sky-50">
        <div className="max-w-4xl mx-auto">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0c4a6e] mb-6">
            Frequently asked questions
          </h2>
          <div className="space-y-4">
            {FAQS.map((faq) => (
              <div
                key={faq.question}
                className="bg-white rounded-2xl p-5 border border-sky-100 shadow-sm"
              >
                <h3 className="text-base font-bold text-[#0c4a6e] m-0">
                  {faq.question}
                </h3>
                <p className="mt-2 mb-0 text-sm text-slate-600 leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Plan your trip */}
      <section className="py-12 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="font-display text-2xl font-bold text-[#0c4a6e]">
            Plan your Branson trip
          </h2>
          <div className="mt-4 flex flex-wrap justify-center gap-4 text-sm font-semibold">
            <Link href="/branson" className="px-4 py-2 rounded-full bg-sky-50 text-[#0c4a6e] hover:bg-sky-100 no-underline">
              Branson Live Guide
            </Link>
            <Link href="/map" className="px-4 py-2 rounded-full bg-sky-50 text-[#0c4a6e] hover:bg-sky-100 no-underline">
              Interactive Branson Map
            </Link>
            <Link href="/fall-guide" className="px-4 py-2 rounded-full bg-sky-50 text-[#0c4a6e] hover:bg-sky-100 no-underline">
              Branson Fall Guide
            </Link>
            <a
              href="https://mybransonapp.com"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-full bg-sky-50 text-[#0c4a6e] hover:bg-sky-100 no-underline"
            >
              Free Pocket Guidebook (mybransonapp.com)
            </a>
          </div>
        </div>
      </section>

      <footer className="py-8 px-4 bg-[#0c4a6e] text-center text-sky-200 text-sm">
        <div className="flex flex-wrap justify-center gap-6">
          <Link href="/" className="text-sky-200 hover:text-amber-300 no-underline">
            ← Home
          </Link>
          <a href={PHONE_HREF} className="text-sky-200 hover:text-amber-300 no-underline">
            {PHONE}
          </a>
          <Link href="/owners" className="text-sky-200 hover:text-amber-300 no-underline">
            List Your Property
          </Link>
        </div>
      </footer>
    </main>
  );
}
