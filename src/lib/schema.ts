import { PROPERTY_DETAILS, type PropertyDetail } from "./property-details";
import { absoluteUrl } from "./seo";
import { EMAIL, FACEBOOK, PHONE, PROPERTIES, propertyPath, type PropertyCard } from "./site";
import { SITE_NAME, SITE_URL } from "./site-meta";

/**
 * Serialize JSON-LD safely for inline <script type="application/ld+json">.
 * Escapes "<" so closing script tags cannot break out of the element.
 */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const BUSINESS_PHONE_E164 = "+1-" + PHONE;

const SAME_AS_PROFILES = [
  FACEBOOK,
  "https://www.instagram.com/summersvacationsllc/",
  "https://www.youtube.com/@SummersVacationsLLC",
  "https://www.airbnb.com/h/summersvacationsllc",
];

/**
 * Site-wide JSON-LD graph for the homepage only: WebSite + LodgingBusiness + Organization.
 * Unverified [[CONFIRM]] fields (logo, streetAddress, lat/lng, aggregateRating) are omitted.
 */
export function buildSiteGraphJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: SITE_NAME,
        publisher: { "@id": `${SITE_URL}/#organization` },
        inLanguage: "en-US",
      },
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "Summers Vacations LLC",
        legalName: "Summers Vacations LLC",
        url: `${SITE_URL}/`,
        telephone: BUSINESS_PHONE_E164,
        email: EMAIL,
        sameAs: SAME_AS_PROFILES,
      },
      {
        "@type": ["LodgingBusiness", "LocalBusiness"],
        "@id": `${SITE_URL}/#business`,
        name: "My Branson Vacation (Summers Vacations LLC)",
        legalName: "Summers Vacations LLC",
        url: `${SITE_URL}/`,
        description:
          "Family-friendly vacation rental condos and a standalone house in Branson West and Indian Point, Missouri, near Silver Dollar City and Table Rock Lake, hosted by Branson property owners Brian and Chantel Summers.",
        telephone: BUSINESS_PHONE_E164,
        email: EMAIL,
        image: `${SITE_URL}/opengraph-image`,
        parentOrganization: { "@id": `${SITE_URL}/#organization` },
        areaServed: [
          { "@type": "City", name: "Branson West, MO" },
          { "@type": "Place", name: "Indian Point, Table Rock Lake, MO" },
          { "@type": "City", name: "Branson, MO" },
        ],
        address: {
          "@type": "PostalAddress",
          addressCountry: "US",
          addressRegion: "MO",
          addressLocality: "Branson West",
        },
        sameAs: SAME_AS_PROFILES,
      },
    ],
  };
}

function parseIntMatch(value: string, pattern: RegExp): number | undefined {
  const m = value.match(pattern);
  if (!m) return undefined;
  const n = Number.parseInt(m[1], 10);
  return Number.isFinite(n) ? n : undefined;
}

function isSeasonalChristmasPhoto(url: string): boolean {
  return /(christmas|xmas)/i.test(url);
}

/**
 * Pick up to 10 verified, non-seasonal gallery image URLs for a property.
 * Never includes hot-tub photos or scotts-unit paths.
 */
function pickSchemaImages(detail: PropertyDetail, card: PropertyCard): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (url?: string | null) => {
    if (!url || !url.startsWith("/")) return;
    if (/hot-?tub/i.test(url) || /scotts-unit/i.test(url)) return;
    if (isSeasonalChristmasPhoto(url)) return;
    const abs = absoluteUrl(url);
    if (!seen.has(abs)) {
      seen.add(abs);
      out.push(abs);
    }
  };

  push(detail.heroPhoto?.url);
  push(detail.featurePhoto?.url);
  push(card.photo);
  for (const item of detail.gallery) {
    push(item.url);
    if (out.length >= 10) break;
  }
  return out.slice(0, 10);
}

type AmenityFeature = {
  "@type": "LocationFeatureSpecification";
  name: string;
  value: boolean | string;
};

/**
 * Map verified property amenities to Google's VacationRental amenityFeature vocabulary.
 * Explicitly omits hotTub for Branson Family Haven, omits washerDryer on Hideaway
 * (coin laundry vs stacked washer/dryer [[CONFIRM]]), and omits wifi where not listed.
 */
function buildAmenityFeatures(
  slug: string,
  detail: PropertyDetail,
): AmenityFeature[] {
  const joined = detail.amenities.join(" | ").toLowerCase();
  const feats: AmenityFeature[] = [];
  const add = (name: string, value: boolean | string) => {
    if (!feats.some((f) => f.name === name)) {
      feats.push({ "@type": "LocationFeatureSpecification", name, value });
    }
  };

  if (/wi-?fi/.test(joined)) add("wifi", true);
  if (/kitchen/.test(joined)) add("kitchen", true);
  if (/fireplace/.test(joined)) add("fireplace", true);
  if (/tv/.test(joined)) add("tv", true);
  if (/air conditioning|smart thermostat/.test(joined)) add("ac", true);
  if (/pool/.test(joined)) {
    add("pool", true);
    add("poolType", "Outdoor");
  }
  if (/deck|patio|porch/.test(joined)) add("patio", true);
  if (/bbq|grill/.test(joined)) add("outdoorGrill", true);
  if (/crib|pack 'n play/.test(joined)) add("crib", true);

  // Hideaway laundry has a [[CONFIRM]] discrepancy (coin laundry vs stacked washer/dryer)
  if (slug !== "remodeled-condo" && /washer/.test(joined)) {
    add("washerDryer", true);
  }

  // Never emit hotTub on Branson Family Haven
  if (slug === "silver-dollar-suite" || /free parking/.test(joined)) {
    add("parkingType", "Free");
  }

  return feats;
}

/**
 * Build VacationRental JSON-LD for a single property page from verified site data.
 * Omits [[CONFIRM]] fields (latitude, longitude, streetAddress, Haven postalCode,
 * Double Condo integer occupancy, aggregateRating/review).
 */
export function buildVacationRentalJsonLd(internalSlug: string) {
  const detail = PROPERTY_DETAILS[internalSlug];
  const card = PROPERTIES.find((p) => p.slug === internalSlug);
  if (!detail || !card) return null;

  const url = absoluteUrl(propertyPath(internalSlug));
  const isHouse =
    internalSlug === "branson-family-haven" ||
    internalSlug === "silver-dollar-city-adventure-escape";
  const isHaven = internalSlug === "branson-family-haven";

  const bedrooms = parseIntMatch(detail.beds, /(d+)s*BR/i);
  const bathrooms = parseIntMatch(detail.beds, /(d+)s*BA/i);
  // Only emit occupancy when sleeps is an exact integer (skip "12+" on Double Condo)
  const exactSleeps = /^d+$/.test(detail.sleeps.trim())
    ? Number.parseInt(detail.sleeps.trim(), 10)
    : undefined;

  const containsPlace: Record<string, unknown> = {
    "@type": "Accommodation",
    additionalType: "EntirePlace",
    ...(exactSleeps !== undefined
      ? { occupancy: { "@type": "QuantitativeValue", value: exactSleeps } }
      : {}),
    ...(bedrooms !== undefined ? { numberOfBedrooms: bedrooms } : {}),
    ...(bathrooms !== undefined ? { numberOfBathroomsTotal: bathrooms } : {}),
    amenityFeature: buildAmenityFeatures(internalSlug, detail),
  };

  const sameAs = [card.airbnbUrl, card.vrboUrl]
    .map((u) => (u || "").trim())
    .filter(Boolean);

  const address: Record<string, string> = isHaven
    ? {
        "@type": "PostalAddress",
        addressCountry: "US",
        addressRegion: "MO",
        addressLocality: "Branson",
      }
    : {
        "@type": "PostalAddress",
        addressCountry: "US",
        addressRegion: "MO",
        addressLocality: "Branson West",
        postalCode: "65737",
      };

  return {
    "@context": "https://schema.org",
    "@type": "VacationRental",
    additionalType: isHouse ? "House" : "Condominium",
    "@id": `${url}#vacation-rental`,
    url,
    name: detail.name,
    identifier: detail.guestyId,
    description: detail.desc,
    brand: { "@type": "Brand", name: SITE_NAME },
    image: pickSchemaImages(detail, card),
    address,
    containsPlace,
    checkinTime: "16:00:00-06:00",
    checkoutTime: "10:00:00-06:00",
    knowsLanguage: ["en-US"],
    telephone: BUSINESS_PHONE_E164,
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

export function buildBreadcrumbJsonLd(
  items: { name: string; path: string }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function buildItemListJsonLd(
  name: string,
  items: { name: string; path: string }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      url: absoluteUrl(item.path),
      name: item.name,
    })),
  };
}

export function buildFaqJsonLd(
  entries: { question: string; answer: string }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: entries.map((e) => ({
      "@type": "Question",
      name: e.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: e.answer,
      },
    })),
  };
}
