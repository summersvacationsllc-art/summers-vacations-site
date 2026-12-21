import type { Metadata } from "next";
import { PROPERTY_DETAILS, type PropertyDetail } from "./property-details";
import { PROPERTIES, propertyKeyFromPageSlug, propertyPath, type PropertyCard } from "./site";
import { SITE_NAME, SITE_URL } from "./site-meta";

/**
 * Paths blocked in robots.txt. `/reports` is included with `/reports/` because
 * a trailing-slash prefix does not match the reports index itself.
 * `/guidebook` is intentionally absent.
 */
export const ROBOTS_DISALLOW = [
  "/api/",
  "/jeb",
  "/scan",
  "/reports",
  "/reports/",
  "/kiosk.html",
  "/guidebook-test/",
] as const;

/** Public marketing pages besides the homepage and the property listings. */
const MARKETING_PATHS = [
  "/branson-west-vacation-rentals",
  "/branson-vacation-home-sleeps-16",
  "/branson",
  "/map",
  "/fall-guide",
  "/owners",
] as const;

export function publicPagePaths(): string[] {
  return ["/", ...PROPERTIES.map((property) => propertyPath(property.slug)), ...MARKETING_PATHS];
}

/** Absolute URL matching Next's metadataBase resolution (homepage has no trailing slash). */
export function absoluteUrl(path: string): string {
  if (path === "/") return SITE_URL;
  return new URL(path, `${SITE_URL}/`).href;
}

function featureLabel(tag: string): string {
  return tag.replace(/[🔥🏡✨]/g, "").replace(/\s+/g, " ").trim();
}

export function propertyPageTitle(detail: PropertyDetail): string {
  const feature = featureLabel(detail.tag);
  const facts = `${detail.beds} · Sleeps ${detail.sleeps}`;
  const middle = feature ? `${feature} · ${facts}` : facts;
  return `${detail.name} | ${middle} | ${SITE_NAME}`;
}

type ShareImage = { url: string; alt: string };

function shareImage(detail: PropertyDetail, card: PropertyCard): ShareImage | null {
  if (detail.heroPhoto?.url) {
    return { url: detail.heroPhoto.url, alt: detail.heroPhoto.caption || detail.name };
  }
  if (card.photo) {
    return { url: card.photo, alt: detail.name };
  }
  if (detail.featurePhoto?.url) {
    return {
      url: detail.featurePhoto.url,
      alt: detail.featurePhoto.caption || `${detail.name} photo`,
    };
  }
  const first = detail.gallery[0];
  if (first?.url) {
    return { url: first.url, alt: first.caption || `${detail.name} photo` };
  }
  return null;
}

export function metadataForPropertyPage(pageSlug: string): Metadata {
  const key = propertyKeyFromPageSlug(pageSlug);
  const detail = PROPERTY_DETAILS[key];
  const card = PROPERTIES.find((property) => property.slug === key);
  if (!detail || !card) {
    return { title: `Property not found | ${SITE_NAME}` };
  }

  const path = propertyPath(key);
  const title = propertyPageTitle(detail);
  const description = detail.desc;
  const image = shareImage(detail, card);

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      type: "website",
      locale: "en_US",
      siteName: SITE_NAME,
      ...(image ? { images: [{ url: image.url, alt: image.alt }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(image ? { images: [image.url] } : {}),
    },
  };
}
