/** Stateless owner supply-order query parsing and untagged Amazon URL helpers. */

export const ASIN_PATTERN = /^[A-Z0-9]{10}$/i;
export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 99;
export const MAX_ITEMS = 40;
export const AMAZON_PRODUCT_ORIGIN = "https://www.amazon.com";
export const AMAZON_CART_ACTION = "https://www.amazon.com/gp/aws/cart/add.html";

const MAX_PROPERTY_LEN = 80;
const MAX_SHIP_TO_LEN = 80;
const MAX_NOTE_LEN = 240;
const MAX_LABEL_LEN = 120;
const MAX_PRICE_HINT_LEN = 24;
const MAX_FALLBACK_SLOTS = 50;

const PRICE_HINT_PATTERN = /^(?:\$\d+(?:\.\d{1,2})?|\d+\.\d{2})$/;

export type SupplyOrderItem = {
  asin: string;
  quantity: number;
  label?: string;
  priceHint?: string;
};

export type MalformedSupplyItem = {
  raw: string;
  reason: string;
};

export type SupplyOrder = {
  property?: string;
  shipTo?: string;
  note?: string;
  items: SupplyOrderItem[];
  malformed: MalformedSupplyItem[];
};

export type AmazonCartField = {
  name: string;
  value: string;
};

export type SearchParamRecord = Record<string, string | string[] | undefined>;

export function normalizeAsin(value: string | null | undefined): string | null {
  const asin = String(value ?? "")
    .trim()
    .toUpperCase();
  return ASIN_PATTERN.test(asin) ? asin : null;
}

export function parseQuantity(value: string | number | null | undefined): number | null {
  if (typeof value === "number") {
    if (!Number.isInteger(value)) return null;
    return value >= MIN_QUANTITY && value <= MAX_QUANTITY ? value : null;
  }
  const raw = String(value ?? "").trim();
  if (!/^[0-9]+$/.test(raw)) return null;
  const quantity = Number(raw);
  if (!Number.isInteger(quantity)) return null;
  return quantity >= MIN_QUANTITY && quantity <= MAX_QUANTITY ? quantity : null;
}

export function amazonProductUrl(asin: string): string {
  const normalized = normalizeAsin(asin);
  if (!normalized) {
    throw new Error("Cannot build an Amazon product URL without a valid ASIN.");
  }
  return `${AMAZON_PRODUCT_ORIGIN}/dp/${normalized}`;
}

export function amazonCartFields(items: readonly SupplyOrderItem[]): AmazonCartField[] {
  const merged = mergeItemsByAsin(items);
  const fields: AmazonCartField[] = [];
  merged.forEach((item, index) => {
    const slot = index + 1;
    fields.push({ name: `ASIN.${slot}`, value: item.asin });
    fields.push({ name: `Quantity.${slot}`, value: String(item.quantity) });
  });
  return fields;
}

export function recordToSearchParams(record: SearchParamRecord): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(record)) {
    if (value == null) continue;
    if (Array.isArray(value)) {
      for (const entry of value) params.append(key, entry);
    } else {
      params.append(key, value);
    }
  }
  return params;
}

export function parseSupplyOrderQuery(
  input: string | URLSearchParams | SearchParamRecord,
): SupplyOrder {
  const params = toSearchParams(input);
  const property = cleanText(firstParam(params, "property"), MAX_PROPERTY_LEN);
  const shipTo = cleanText(
    firstParam(params, "shipTo") ?? firstParam(params, "shipto"),
    MAX_SHIP_TO_LEN,
  );
  const note = cleanText(firstParam(params, "note"), MAX_NOTE_LEN);

  const itemValues = allParams(params, "item");
  const parsed =
    itemValues.length > 0 ? parseItemParams(itemValues) : parseAmazonFallback(params);

  return {
    ...(property ? { property } : {}),
    ...(shipTo ? { shipTo } : {}),
    ...(note ? { note } : {}),
    items: parsed.items.slice(0, MAX_ITEMS),
    malformed: parsed.malformed,
  };
}

export function buildSupplyOrderQuery(order: {
  property?: string;
  shipTo?: string;
  note?: string;
  items: readonly SupplyOrderItem[];
}): string {
  const params = new URLSearchParams();
  if (order.property) params.set("property", order.property);
  if (order.shipTo) params.set("shipTo", order.shipTo);
  if (order.note) params.set("note", order.note);
  for (const item of order.items) {
    params.append("item", encodeItemParam(item));
  }
  return params.toString();
}

export function encodeItemParam(item: SupplyOrderItem): string {
  const parts = [item.asin, String(item.quantity)];
  if (item.label) parts.push(item.label);
  const encoded = parts.join(":");
  return item.priceHint ? `${encoded}|${item.priceHint}` : encoded;
}

function toSearchParams(input: string | URLSearchParams | SearchParamRecord): URLSearchParams {
  if (typeof input === "string") {
    const trimmed = input.startsWith("?") ? input.slice(1) : input;
    return new URLSearchParams(trimmed);
  }
  if (input instanceof URLSearchParams) return input;
  return recordToSearchParams(input);
}

function firstParam(params: URLSearchParams, name: string): string | undefined {
  const direct = params.get(name);
  if (direct != null) return direct;
  const lower = name.toLowerCase();
  for (const [key, value] of params.entries()) {
    if (key.toLowerCase() === lower) return value;
  }
  return undefined;
}

function allParams(params: URLSearchParams, name: string): string[] {
  const lower = name.toLowerCase();
  const values: string[] = [];
  for (const [key, value] of params.entries()) {
    if (key.toLowerCase() === lower) values.push(value);
  }
  return values;
}

function parseItemParams(values: string[]): {
  items: SupplyOrderItem[];
  malformed: MalformedSupplyItem[];
} {
  const items: SupplyOrderItem[] = [];
  const malformed: MalformedSupplyItem[] = [];
  for (const raw of values) {
    const parsed = parseItemToken(raw);
    if (parsed.ok) items.push(parsed.item);
    else malformed.push({ raw: clipRaw(raw), reason: parsed.reason });
  }
  return { items, malformed };
}

function parseItemToken(
  raw: string,
): { ok: true; item: SupplyOrderItem } | { ok: false; reason: string } {
  const token = raw.trim();
  if (!token) return { ok: false, reason: "Item value is empty." };

  const pipe = token.lastIndexOf("|");
  let body = token;
  let priceHint: string | undefined;
  if (pipe > 0) {
    const maybePrice = cleanText(token.slice(pipe + 1), MAX_PRICE_HINT_LEN);
    if (maybePrice && PRICE_HINT_PATTERN.test(maybePrice)) {
      priceHint = maybePrice;
      body = token.slice(0, pipe).trim();
    }
  }

  const firstColon = body.indexOf(":");
  const asinRaw = firstColon === -1 ? body : body.slice(0, firstColon);
  const asin = normalizeAsin(asinRaw);
  if (!asin) {
    return { ok: false, reason: "ASIN must be 10 letters or digits." };
  }

  if (firstColon === -1) {
    return { ok: true, item: compactItem({ asin, quantity: 1, priceHint }) };
  }

  const rest = body.slice(firstColon + 1);
  const secondColon = rest.indexOf(":");
  const quantityRaw = secondColon === -1 ? rest : rest.slice(0, secondColon);
  const quantity = parseQuantity(quantityRaw);
  if (quantity == null) {
    return { ok: false, reason: "Quantity must be a whole number from 1 to 99." };
  }

  let label: string | undefined;
  if (secondColon !== -1) {
    const labelAndMaybePrice = rest.slice(secondColon + 1);
    const extracted = extractTrailingPrice(labelAndMaybePrice);
    label = extracted.label;
    if (!priceHint) priceHint = extracted.priceHint;
  }

  return { ok: true, item: compactItem({ asin, quantity, label, priceHint }) };
}

function extractTrailingPrice(labelAndMaybePrice: string): {
  label?: string;
  priceHint?: string;
} {
  const lastColon = labelAndMaybePrice.lastIndexOf(":");
  if (lastColon === -1) {
    return { label: cleanText(labelAndMaybePrice, MAX_LABEL_LEN) };
  }
  const maybePrice = cleanText(labelAndMaybePrice.slice(lastColon + 1), MAX_PRICE_HINT_LEN);
  if (maybePrice && PRICE_HINT_PATTERN.test(maybePrice)) {
    return {
      label: cleanText(labelAndMaybePrice.slice(0, lastColon), MAX_LABEL_LEN),
      priceHint: maybePrice,
    };
  }
  return { label: cleanText(labelAndMaybePrice, MAX_LABEL_LEN) };
}

function parseAmazonFallback(params: URLSearchParams): {
  items: SupplyOrderItem[];
  malformed: MalformedSupplyItem[];
} {
  const items: SupplyOrderItem[] = [];
  const malformed: MalformedSupplyItem[] = [];
  for (let slot = 1; slot <= MAX_FALLBACK_SLOTS; slot += 1) {
    const asinRaw = firstParam(params, `ASIN.${slot}`) ?? firstParam(params, `asin.${slot}`);
    const quantityRaw =
      firstParam(params, `Quantity.${slot}`) ?? firstParam(params, `quantity.${slot}`);
    if (asinRaw == null && quantityRaw == null) {
      if (slot === 1) continue;
      break;
    }
    const raw = `ASIN.${slot}=${asinRaw ?? ""}&Quantity.${slot}=${quantityRaw ?? "1"}`;
    const asin = normalizeAsin(asinRaw);
    if (!asin) {
      malformed.push({ raw: clipRaw(raw), reason: "ASIN must be 10 letters or digits." });
      continue;
    }
    const quantity = quantityRaw == null || quantityRaw.trim() === "" ? 1 : parseQuantity(quantityRaw);
    if (quantity == null) {
      malformed.push({
        raw: clipRaw(raw),
        reason: "Quantity must be a whole number from 1 to 99.",
      });
      continue;
    }
    items.push({ asin, quantity });
  }
  return { items, malformed };
}

function mergeItemsByAsin(items: readonly SupplyOrderItem[]): SupplyOrderItem[] {
  const merged: SupplyOrderItem[] = [];
  const indexByAsin = new Map<string, number>();
  for (const item of items) {
    const asin = normalizeAsin(item.asin);
    const quantity = parseQuantity(item.quantity);
    if (!asin || quantity == null) continue;
    const existing = indexByAsin.get(asin);
    if (existing == null) {
      indexByAsin.set(asin, merged.length);
      merged.push({ asin, quantity });
      continue;
    }
    merged[existing] = {
      asin,
      quantity: Math.min(MAX_QUANTITY, merged[existing].quantity + quantity),
    };
  }
  return merged;
}

function compactItem(item: SupplyOrderItem): SupplyOrderItem {
  return {
    asin: item.asin,
    quantity: item.quantity,
    ...(item.label ? { label: item.label } : {}),
    ...(item.priceHint ? { priceHint: item.priceHint } : {}),
  };
}

function cleanText(value: string | null | undefined, maxLen: number): string | undefined {
  if (value == null) return undefined;
  const cleaned = value
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen)
    .trim();
  return cleaned || undefined;
}

function clipRaw(value: string): string {
  const trimmed = value.trim();
  return trimmed.length > 80 ? `${trimmed.slice(0, 77)}...` : trimmed;
}
