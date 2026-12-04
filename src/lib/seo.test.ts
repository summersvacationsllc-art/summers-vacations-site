import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { PROPERTY_DETAILS } from "./property-details";
import { metadataForPropertyPage, publicPagePaths, ROBOTS_DISALLOW } from "./seo";
import { PROPERTIES, propertyPath } from "./site";

const BLOCKED_PREFIXES = [
  "/jeb",
  "/scan",
  "/reports",
  "/owners",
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
  assert.equal(paths.includes("/property/remodeled-condo"), true);
  for (const page of ["/branson", "/map", "/fall-guide"]) {
    assert.equal(paths.includes(page), true, page);
  }
  for (const blocked of BLOCKED_PREFIXES) {
    assert.equal(
      paths.some((page) => page === blocked || page.startsWith(`${blocked}/`)),
      false,
      blocked,
    );
  }
  assert.equal(new Set(paths).size, paths.length);
});

test("robots allows the public site and does not block guidebooks", () => {
  const rules = ROBOTS_DISALLOW as readonly string[];
  for (const blocked of [
    "/api/",
    "/jeb",
    "/scan",
    "/reports/",
    "/owners",
    "/kiosk.html",
    "/guidebook-test/",
  ]) {
    assert.equal(rules.includes(blocked), true, blocked);
  }
  assert.equal(rules.includes("/guidebook"), false);
  assert.equal(rules.some((rule) => rule.startsWith("/guidebook/")), false);
});

test("property metadata is unique, factual, and uses a real photo", () => {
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
    assert.equal(existsSync(path.join(process.cwd(), "public", url)), true, url);
    const alt = String(image.alt ?? "");
    assert.equal(/scott'?s/i.test(alt), false, alt);
    assert.equal(/\bunit\s*8\b/i.test(alt), false, alt);

    const twitter = meta.twitter;
    assert.equal(twitter && "images" in twitter ? String(twitter.images) : "", url);
  }

  assert.equal(PROPERTIES.length, 9);
  assert.match(String(metadataForPropertyPage("remodeled-condo").title), /Silver Dollar Hideaway/);
  assert.match(String(metadataForPropertyPage("silver-dollar-suite").title), /Silver Dollar Suite/);
  assert.match(String(metadataForPropertyPage("whistle-stop").title), /The Whistle Stop at Notch/);
  assert.match(
    String(metadataForPropertyPage("silver-dollar-adventure-escape").title),
    /Silver Dollar Adventure Escape/,
  );
});
