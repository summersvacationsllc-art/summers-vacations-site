import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, MapPin, Phone, Users } from "lucide-react";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildVacationRentalJsonLd,
  safeJsonLd,
} from "@/lib/schema";
import { bookingUrl, PHONE, PHONE_HREF } from "@/lib/site";
import { SITE_NAME } from "@/lib/site-meta";

export const metadata: Metadata = {
  title: {
    absolute: "Branson Vacation Home Sleeps 16 | Indian Point House",
  },
  description:
    "Standalone 5-bedroom, 4-bath Branson vacation home near Table Rock Lake at Indian Point, with a private yard, fire pit and gas grill. Sleeps 16.",
  alternates: {
    canonical: "/branson-vacation-home-sleeps-16",
  },
  openGraph: {
    title: "Branson Vacation Home Sleeps 16 | Indian Point House",
    description:
      "Standalone 5-bedroom, 4-bath Branson vacation home near Table Rock Lake at Indian Point, with a private yard, fire pit and gas grill. Sleeps 16.",
    url: "/branson-vacation-home-sleeps-16",
    type: "website",
    locale: "en_US",
    siteName: SITE_NAME,
    images: [
      {
        url: "/property-photos/branson-family-haven/aaa-house.jpg",
        alt: "Branson Family Haven standalone 5-bedroom house at Indian Point",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Branson Vacation Home Sleeps 16 | Indian Point House",
    description:
      "Standalone 5-bedroom, 4-bath Branson vacation home near Table Rock Lake at Indian Point, with a private yard, fire pit and gas grill. Sleeps 16.",
    images: ["/property-photos/branson-family-haven/aaa-house.jpg"],
  },
};

const FAQS = [
  {
    question: "How many people does Branson Family Haven sleep?",
    answer: "Branson Family Haven sleeps up to 16 guests across 5 bedrooms and 4 bathrooms.",
  },
  {
    question: "What is the bedroom and bathroom layout?",
    answer:
      "Bedroom 1 has a king bed, Bedroom 2 has two bunk beds, Bedroom 3 has a king bed, Bedroom 4 has two queen beds, and Bedroom 5 has a queen bed, plus 4 bathrooms.",
  },
  {
    question: "Does the house have a private yard and fire pit?",
    answer:
      "Yes. It is a standalone house with a private yard, deck with outdoor seating, a gas BBQ grill, and a fire pit.",
  },
  {
    question: "Is boat and trailer parking available?",
    answer:
      "Yes, boat and trailer parking is available for guests bringing a boat to Table Rock Lake.",
  },
  {
    question: "What are check-in, check-out, and quiet hours?",
    answer:
      "Check-in is 4:00 PM, check-out is 10:00 AM, and quiet hours are 10:00 PM to 8:00 AM.",
  },
  {
    question: "Is smoking allowed?",
    answer: "No smoking or vaping inside or on the decks.",
  },
];

const HAVEN_PHOTOS = [
  {
    src: "/property-photos/branson-family-haven/web/DJI_0197.jpg",
    alt: "Aerial view of Branson Family Haven at Indian Point near Table Rock Lake",
    caption: "Standalone house at Indian Point near Table Rock Lake",
  },
  {
    src: "/property-photos/branson-family-haven/airbnb/08-deck-seating.jpg",
    alt: "Wicker seating on the deck at Branson Family Haven",
    caption: "Private deck with outdoor seating",
  },
  {
    src: "/property-photos/branson-family-haven/airbnb/12-bunk-room.jpg",
    alt: "Kids bunk room with two bunk beds at Branson Family Haven",
    caption: "Bedroom 2: two bunk beds for the kids",
  },
  {
    src: "/property-photos/branson-family-haven/airbnb/44-pool.jpg",
    alt: "Community pool access for Branson Family Haven guests",
    caption: "Access to 2 community pools",
  },
  {
    src: "/property-photos/branson-family-haven/boat-trailer-parking.jpg",
    alt: "Boat and trailer parking near Branson Family Haven at Indian Point",
    caption: "Boat and trailer parking available",
  },
];

export default function BransonVacationHomeSleeps16Page() {
  const bookHref = bookingUrl("branson-family-haven");
  const havenSchema = buildVacationRentalJsonLd("branson-family-haven");
  const breadcrumbSchema = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    {
      name: "Branson Vacation Home Sleeps 16",
      path: "/branson-vacation-home-sleeps-16",
    },
  ]);
  const faqSchema = buildFaqJsonLd(FAQS);

  return (
    <main className="min-h-screen bg-white text-slate-800">
      {havenSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(havenSchema) }}
        />
      )}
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
              href="/property/branson-family-haven"
              className="hidden sm:inline text-sm font-semibold text-slate-600 hover:text-[#0c4a6e] no-underline"
            >
              Full Property Page
            </Link>
            <a
              href={bookHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-book text-xs px-5 py-2.5 rounded-full no-underline inline-flex items-center gap-1.5"
            >
              Book Branson Family Haven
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
              <span className="text-white font-semibold">
                Indian Point Vacation Home (Sleeps 16)
              </span>
            </nav>
            <h1 className="font-display text-3xl sm:text-5xl font-bold leading-tight text-white">
              Branson Vacation Home That Sleeps 16, at Indian Point
            </h1>
            <p className="mt-4 text-sky-100 text-base sm:text-lg leading-relaxed">
              Branson Family Haven is a standalone 5-bedroom, 4-bath house at Indian Point near
              Table Rock Lake — with a private yard, deck, gas BBQ grill, fire pit, and room for
              the whole crew. As Branson property owners, Brian &amp; Chantel Summers take care of
              every detail.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/property/branson-family-haven"
                className="btn-book px-6 py-3 rounded-full text-sm no-underline inline-flex items-center gap-2"
              >
                View Full Gallery &amp; Book
                <ArrowRight size={16} strokeWidth={2.5} />
              </Link>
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
              src="/property-photos/branson-family-haven/aaa-house.jpg"
              alt="Branson Family Haven standalone 5-bedroom house with big deck and yard"
              className="w-full h-auto block"
            />
          </div>
        </div>
      </section>

      {/* The House & Where Everyone Sleeps */}
      <section className="py-14 sm:py-16 px-4">
        <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-8">
          <div className="bg-white rounded-2xl p-6 border border-sky-100 shadow-sm">
            <h2 className="font-display text-2xl font-bold text-[#0c4a6e]">
              The standalone Indian Point house
            </h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              Built for family reunions and multi-family lake trips, Branson Family Haven features
              a bright, open living, dining, and kitchen space, board games, in-unit washer and
              dryer, high-speed Wi-Fi, Roku Smart TV, and a private yard and deck.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#0ea5e9] bg-sky-50 px-3 py-1.5 rounded-full">
              <Users size={14} />
              5 Bedrooms · 4 Bathrooms · Sleeps 16
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 border border-sky-100 shadow-sm">
            <h2 className="font-display text-2xl font-bold text-[#0c4a6e]">
              Where everyone sleeps
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-700">
              {[
                "Bedroom 1: King bed",
                "Bedroom 2: Two bunk beds",
                "Bedroom 3: King bed",
                "Bedroom 4: Two queen beds",
                "Bedroom 5: Queen bed",
                "4 full bathrooms so nobody waits in line",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <CheckCircle2 size={15} className="text-[#0ea5e9] mt-0.5 shrink-0" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Kitchen, Outdoors, Community, Location */}
      <section className="py-14 sm:py-16 px-4 bg-sky-50">
        <div className="max-w-6xl mx-auto grid sm:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl p-6 border border-sky-100">
            <h2 className="font-display text-xl font-bold text-[#0c4a6e]">
              Kitchen &amp; dining for the whole crew
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Full kitchen equipped with a Whirlpool range, dishwasher, microwave, and a spacious
              dining table so everyone can gather for breakfast before hitting Table Rock Lake.
            </p>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-sky-100">
            <h2 className="font-display text-xl font-bold text-[#0c4a6e]">
              Private yard, deck &amp; fire pit
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Step out to the private deck with outdoor furniture, fire up the gas BBQ grill, and
              wrap up the evening around the fire pit in your own yard.
            </p>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-sky-100">
            <h2 className="font-display text-xl font-bold text-[#0c4a6e]">
              Community amenities &amp; boat parking
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Enjoy access to 2 community pools, a playground, and boat and trailer parking right
              in the neighborhood.
            </p>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-sky-100">
            <h2 className="font-display text-xl font-bold text-[#0c4a6e]">
              Near Table Rock Lake &amp; Indian Point
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Located at Indian Point, just minutes from Table Rock Lake marinas and Silver Dollar
              City. Great for family reunions, multi-family trips, and summer lake weeks.
            </p>
            <div className="mt-3 flex flex-wrap gap-4 text-sm font-semibold">
              <Link href="/map" className="text-[#0c4a6e] hover:text-[#0ea5e9] inline-flex items-center gap-1">
                <MapPin size={14} /> Branson Map
              </Link>
              <Link href="/branson" className="text-[#0c4a6e] hover:text-[#0ea5e9]">
                Branson Live Guide →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Photo Highlights */}
      <section className="py-14 sm:py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0c4a6e] mb-6">
            Real photos of Branson Family Haven
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {HAVEN_PHOTOS.map((photo) => (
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
          <div className="mt-8 text-center">
            <Link
              href="/property/branson-family-haven"
              className="btn-book inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm no-underline"
            >
              See All Photos &amp; Check Availability
              <ArrowRight size={15} />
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

      <footer className="py-8 px-4 bg-[#0c4a6e] text-center text-sky-200 text-sm">
        <div className="flex flex-wrap justify-center gap-6">
          <Link href="/" className="text-sky-200 hover:text-amber-300 no-underline">
            ← Home
          </Link>
          <Link
            href="/property/branson-family-haven"
            className="text-sky-200 hover:text-amber-300 no-underline"
          >
            Branson Family Haven Property Page
          </Link>
          <a href={PHONE_HREF} className="text-sky-200 hover:text-amber-300 no-underline">
            {PHONE}
          </a>
        </div>
      </footer>
    </main>
  );
}
