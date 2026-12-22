import assert from "node:assert/strict";
import test from "node:test";
import {
  AMAZON_CART_ACTION,
  amazonCartFields,
  amazonProductUrl,
  buildSupplyOrderQuery,
  parseQuantity,
  parseSupplyOrderQuery,
  recordToSearchParams,
} from "./supply-order.ts";

const WOODLAND_QUERY = buildSupplyOrderQuery({
  property: "Woodland Retreat",
  items: [
    { asin: "B0747ZC625", quantity: 1, label: "Tide PODS 42 Count" },
    { asin: "B07YD3G991", quantity: 1, label: "Glad ForceFlex 110 Count" },
  ],
});

const HIDEAWAY_QUERY = buildSupplyOrderQuery({
  property: "Silver Dollar Hideaway",
  items: [{ asin: "B00AQM9ZX0", quantity: 1, label: "Fresh Roasted Coffee Breakfast Blend 42 Count" }],
});

test("parses the clean item query format used in owner emails", () => {
  const order = parseSupplyOrderQuery(
    "property=Woodland+Retreat&shipTo=Leave+at+lockbox&note=Guest+turnover+Friday&item=B0747ZC625:1:Tide+PODS+42+Count&item=B07YD3G991:2:Glad+ForceFlex+110+Count",
  );
  assert.equal(order.property, "Woodland Retreat");
  assert.equal(order.shipTo, "Leave at lockbox");
  assert.equal(order.note, "Guest turnover Friday");
  assert.deepEqual(order.items, [
    { asin: "B0747ZC625", quantity: 1, label: "Tide PODS 42 Count" },
    { asin: "B07YD3G991", quantity: 2, label: "Glad ForceFlex 110 Count" },
  ]);
  assert.deepEqual(order.malformed, []);
});

test("keeps colons inside labels and optional price hints", () => {
  const order = parseSupplyOrderQuery(
    "item=b0747zc625:1:Tide: PODS 42 Count:$18.49&item=B07YD3G991:1:Glad ForceFlex|$12.99",
  );
  assert.deepEqual(order.items, [
    {
      asin: "B0747ZC625",
      quantity: 1,
      label: "Tide: PODS 42 Count",
      priceHint: "$18.49",
    },
    {
      asin: "B07YD3G991",
      quantity: 1,
      label: "Glad ForceFlex",
      priceHint: "$12.99",
    },
  ]);
});

test("normalizes ASINs and bounds quantities to 1..99", () => {
  assert.equal(parseQuantity("1"), 1);
  assert.equal(parseQuantity("99"), 99);
  assert.equal(parseQuantity("0"), null);
  assert.equal(parseQuantity("100"), null);
  assert.equal(parseQuantity("1.5"), null);
  assert.equal(parseQuantity("-2"), null);
  assert.equal(parseQuantity("two"), null);

  const order = parseSupplyOrderQuery(
    "item=b0747zc625:1:Tide&item=SHORT:1:Bad&item=B07YD3G991:0:Zero&item=B00AQM9ZX0:100:TooMany&item=B00AQM9ZX0:2:Coffee",
  );
  assert.deepEqual(order.items, [
    { asin: "B0747ZC625", quantity: 1, label: "Tide" },
    { asin: "B00AQM9ZX0", quantity: 2, label: "Coffee" },
  ]);
  assert.equal(order.malformed.length, 3);
  assert.match(order.malformed[0].reason, /ASIN/);
  assert.match(order.malformed[1].reason, /Quantity/);
  assert.match(order.malformed[2].reason, /Quantity/);
});

test("returns an empty item list when the query has no valid items", () => {
  const empty = parseSupplyOrderQuery("");
  assert.deepEqual(empty.items, []);
  assert.equal(empty.property, undefined);

  const invalid = parseSupplyOrderQuery("property=Woodland+Retreat&item=not-an-asin");
  assert.equal(invalid.property, "Woodland Retreat");
  assert.deepEqual(invalid.items, []);
  assert.equal(invalid.malformed.length, 1);
});

test("falls back to Amazon ASIN.n and Quantity.n parameters", () => {
  const order = parseSupplyOrderQuery(
    "ASIN.1=B0747ZC625&Quantity.1=1&ASIN.2=b07yd3g991&Quantity.2=3&ASIN.3=bad&Quantity.3=1",
  );
  assert.deepEqual(order.items, [
    { asin: "B0747ZC625", quantity: 1 },
    { asin: "B07YD3G991", quantity: 3 },
  ]);
  assert.equal(order.malformed.length, 1);
});

test("prefers item params over Amazon fallback fields", () => {
  const order = parseSupplyOrderQuery(
    "item=B00AQM9ZX0:1:Coffee&ASIN.1=B0747ZC625&Quantity.1=4",
  );
  assert.deepEqual(order.items, [{ asin: "B00AQM9ZX0", quantity: 1, label: "Coffee" }]);
});

test("reads repeated item values from a Next.js searchParams record", () => {
  const order = parseSupplyOrderQuery(
    recordToSearchParams({
      property: "Silver Dollar Hideaway",
      item: ["B00AQM9ZX0:1:Fresh Roasted Coffee Breakfast Blend 42 Count"],
    }),
  );
  assert.equal(order.property, "Silver Dollar Hideaway");
  assert.deepEqual(order.items, [
    {
      asin: "B00AQM9ZX0",
      quantity: 1,
      label: "Fresh Roasted Coffee Breakfast Blend 42 Count",
    },
  ]);
});

test("builds strictly untagged Amazon /dp/ASIN product URLs", () => {
  const url = amazonProductUrl("b0747zc625");
  assert.equal(url, "https://www.amazon.com/dp/B0747ZC625");
  assert.equal(url.includes("?"), false);
  assert.equal(/[?&]tag=/i.test(url), false);
  assert.equal(/associatetag/i.test(url), false);
  assert.throws(() => amazonProductUrl("nope"));
});

test("builds an untagged Amazon cart POST payload with ASIN.n and Quantity.n", () => {
  const order = parseSupplyOrderQuery(WOODLAND_QUERY);
  const fields = amazonCartFields(order.items);
  assert.equal(AMAZON_CART_ACTION, "https://www.amazon.com/gp/aws/cart/add.html");
  assert.equal(AMAZON_CART_ACTION.includes("?"), false);
  assert.deepEqual(fields, [
    { name: "ASIN.1", value: "B0747ZC625" },
    { name: "Quantity.1", value: "1" },
    { name: "ASIN.2", value: "B07YD3G991" },
    { name: "Quantity.2", value: "1" },
  ]);
  const serialized = JSON.stringify({ action: AMAZON_CART_ACTION, fields });
  assert.equal(/associatetag/i.test(serialized), false);
  assert.equal(fields.some((field) => field.name.toLowerCase() === "tag"), false);
  assert.equal(fields.some((field) => /tag=/i.test(field.value)), false);
});

test("example owner-email queries parse to the requested Woodland and Hideaway items", () => {
  const woodland = parseSupplyOrderQuery(WOODLAND_QUERY);
  assert.equal(woodland.property, "Woodland Retreat");
  assert.deepEqual(
    woodland.items.map((item) => item.asin),
    ["B0747ZC625", "B07YD3G991"],
  );

  const hideaway = parseSupplyOrderQuery(HIDEAWAY_QUERY);
  assert.equal(hideaway.property, "Silver Dollar Hideaway");
  assert.deepEqual(hideaway.items, [
    {
      asin: "B00AQM9ZX0",
      quantity: 1,
      label: "Fresh Roasted Coffee Breakfast Blend 42 Count",
    },
  ]);
});

test("implementation files never include affiliate tags", async () => {
  const { readFile } = await import("node:fs/promises");
  const files = [
    "src/lib/supply-order.ts",
    "src/app/supply-order/page.tsx",
    "src/app/supply-order/SupplyOrderView.tsx",
  ];
  for (const file of files) {
    const source = await readFile(file, "utf8");
    assert.equal(/associatetag/i.test(source), false, file);
    assert.equal(/[?&]tag=/i.test(source), false, file);
    assert.equal(/\bname=["']tag["']/i.test(source), false, file);
  }
});
