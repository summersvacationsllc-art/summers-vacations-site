import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { PROPERTY_DETAILS } from "./property-details";
import {
  buildSiteGraphJsonLd,
  buildVacationRentalJsonLd,
  safeJsonLd,
} from "./schema";
import { metadataForPropertyPage, publicPagePaths, ROBOTS_DISALLOW } from "./seo";
import { PROPERTIES, propertyPath } from "./site";

const BLOCKED_PREFIXES = [
  "/jeb",
  "/scan",
  "/reports",
  "/kiosk.html",
  "/guidebook",
  "/guidebook-test",
  "/howto",
  "/api",
  "/contracts",
  "/photos",
  "/apply",
];

test("sitemap paths are the public marketing pages only", () => {
  const paths = publicPagePaths();
  assert.equal(paths[0], "/");
  assert.deepEqual(
    paths.filter((page) => page.startsWith("/property/")),
    PROPERTIES.map((property) => propertyPath(property.slug)),
  );
  assert.equal(paths.includes("/property/silver-dollar-suite"), true);
  assert.equal(paths.includes("/property/whistle-stop"), true);
  assert.equal(
    paths.includes("/property/silver-dollar-adventure-escape"),
    true,
  );
  assert.equal(paths.includes("/property/silver-dollar-city-adventure-escape"), false);
  assert.equal(paths.includes("/property/scotts-unit"), false);
  assert.equal(paths.includes("/property/remodeled-condo"), false);
  assert.equal(paths.includes("/property/silver-dollar-hideaway"), true);
  assert.equal(paths.includes("/fall-guide"), false);
  for (const page of [
    "/branson-west-vacation-rentals",
    "/branson-vacation-home-sleeps-16",
    "/branson",
    "/map",
    "/owners",
  ]) {
    assert.equal(paths.includes(page), true, page);
  }
  for (const blocked of BLOCKED_PREFIXES) {
    assert.equal(
      paths.some((page) => page === blocked || page.startsWith(`${blocked}/`) || page === `${blocked}.html`),
      false,
      blocked,
    );
  }
  assert.equal(new Set(paths).size, paths.length);
});

test("robots allows the public site, /owners, and guidebooks", () => {
  const rules = ROBOTS_DISALLOW as readonly string[];
  for (const blocked of [
    "/api/",
    "/jeb",
    "/scan",
    "/reports/",
    "/kiosk.html",
    "/guidebook-test/",
  ]) {
    assert.equal(rules.includes(blocked), true, blocked);
  }
  assert.equal(rules.includes("/owners"), false);
  assert.equal(rules.includes("/guidebook"), false);
  assert.equal(rules.some((rule) => rule.startsWith("/guidebook/")), false);
});

test("property metadata is unique, factual, and uses a real photo without scotts-unit or hot tub on Haven", () => {
  const titles = new Set<string>();
  const descriptions = new Set<string>();

  for (const card of PROPERTIES) {
    const pageSlug = propertyPath(card.slug).slice("/property/".length);
    const meta = metadataForPropertyPage(pageSlug);
    const detail = PROPERTY_DETAILS[card.slug];
    assert.ok(detail);
    const title = String(meta.title);
    const description = String(meta.description);
    assert.equal(description, detail.desc);
    assert.equal(title.includes(detail.name), true, title);
    assert.equal(title.includes(detail.beds), true, title);
    assert.equal(title.includes(`Sleeps ${detail.sleeps}`), true, title);
    assert.equal(titles.has(title), false, title);
    assert.equal(descriptions.has(description), false, card.slug);
    titles.add(title);
    descriptions.add(description);

    const visible = `${title}\n${description}`;
    assert.equal(/scott'?s/i.test(visible), false, visible);
    assert.equal(/\bunit\s*8\b/i.test(visible), false, visible);
    assert.equal(/\d+\s+\S+\s+(Ln|Lane|Road|Rd|Street|St|Trace)\b/i.test(visible), false, visible);

    assert.equal(meta.alternates?.canonical, propertyPath(card.slug));
    const images = meta.openGraph?.images;
    const image = Array.isArray(images) ? images[0] : images;
    if (!image || typeof image === "string" || !("url" in image)) {
      throw new Error(`missing og image for ${card.slug}`);
    }
    const url = String(image.url);
    assert.equal(url.startsWith("/property-photos/"), true, url);
    assert.equal(url.includes("scotts-unit"), false, url);
    assert.equal(existsSync(path.join(process.cwd(), "public", url)), true, url);
    const alt = String(image.alt ?? "");
    assert.equal(/scott'?s/i.test(alt), false, alt);
    assert.equal(/\bunit\s*8\b/i.test(alt), false, alt);

    const twitter = meta.twitter;
    assert.equal(twitter && "images" in twitter ? String(twitter.images) : "", url);

    if (card.slug === "branson-family-haven") {
      assert.equal(/hot\s*tub/i.test(JSON.stringify(detail)), false, "Haven still mentions hot tub");
    }
  }

  assert.equal(PROPERTIES.length, 9);
  assert.match(
    String(metadataForPropertyPage("silver-dollar-hideaway").title),
    /Silver Dollar Hideaway/,
  );
  assert.match(String(metadataForPropertyPage("silver-dollar-suite").title), /Silver Dollar Suite/);
  assert.match(String(metadataForPropertyPage("whistle-stop").title), /The Whistle Stop at Notch/);
  assert.match(
    String(metadataForPropertyPage("silver-dollar-adventure-escape").title),
    /Silver Dollar Adventure Escape/,
  );
});

test("JSON-LD builders output valid schema without forbidden terms or hotTub on Haven", () => {
  const siteJson = safeJsonLd(buildSiteGraphJsonLd());
  assert.ok(siteJson.includes("LodgingBusiness"));
  assert.ok(siteJson.includes("Organization"));
  assert.equal(/local branson (host|family)/i.test(siteJson), false);

  for (const card of PROPERTIES) {
    const vr = buildVacationRentalJsonLd(card.slug);
    assert.ok(vr, card.slug);
    const serialized = safeJsonLd(vr);
    assert.equal(/scotts-unit/i.test(serialized), false, card.slug);
    assert.equal(/scott'?s/i.test(serialized), false, card.slug);
    assert.equal(/\bunit\s*8\b/i.test(serialized), false, card.slug);
    assert.equal(/\[\[CONFIRM/i.test(serialized), false, card.slug);
    if (card.slug === "branson-family-haven") {
      assert.equal(/hot\s*tub/i.test(serialized), false, "Haven JSON-LD mentions hot tub");
    }
  }
});
