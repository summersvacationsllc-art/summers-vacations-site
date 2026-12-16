/**
 * Server-only Wi-Fi details. The browser bundle must not import this module.
 *
 * Optional overrides, read on the server only. A blank value does not clear
 * the built-in one. Do not put these in a NEXT_PUBLIC_ variable.
 *   GUIDEBOOK_WIFI_NETWORK_<SLUG>
 *   GUIDEBOOK_WIFI_PASSWORD_<SLUG>
 * <SLUG> is the guidebook slug, uppercase, with hyphens turned into underscores:
 *   GUIDEBOOK_WIFI_NETWORK_THE_PENTHOUSE
 *   GUIDEBOOK_WIFI_PASSWORD_THE_PENTHOUSE
 *   GUIDEBOOK_WIFI_NETWORK_RUSTIC_OZARK_RETREAT
 *   GUIDEBOOK_WIFI_PASSWORD_RUSTIC_OZARK_RETREAT
 *   GUIDEBOOK_WIFI_NETWORK_DOUBLE_CONDO
 *   GUIDEBOOK_WIFI_PASSWORD_DOUBLE_CONDO
 *   GUIDEBOOK_WIFI_NETWORK_BRANSON_FAMILY_HAVEN
 *   GUIDEBOOK_WIFI_PASSWORD_BRANSON_FAMILY_HAVEN
 *   GUIDEBOOK_WIFI_NETWORK_WOODLAND_RETREAT
 *   GUIDEBOOK_WIFI_PASSWORD_WOODLAND_RETREAT
 *   GUIDEBOOK_WIFI_NETWORK_REMODELED_CONDO
 *   GUIDEBOOK_WIFI_PASSWORD_REMODELED_CONDO
 *   GUIDEBOOK_WIFI_NETWORK_SILVER_DOLLAR_CITY_ADVENTURE_ESCAPE
 *   GUIDEBOOK_WIFI_PASSWORD_SILVER_DOLLAR_CITY_ADVENTURE_ESCAPE
 * Homes with no details (Silver Dollar Suite, The Whistle Stop) are absent.
 */
import "server-only";

type WifiSecret = { network: string; password: string };

const WIFI: Record<string, WifiSecret> = {
  "the-penthouse": { network: "MyAltice 3a35c7", password: "linen-680-659" },
  "rustic-ozark-retreat": { network: "MyOptimum d6d285", password: "3616-cyan-52" },
  "double-condo": {
    network: "Unit 7: MyOptimum d6d285 / Unit 11: MyAltice 3a35c7",
    password: "Unit 7: 3616-cyan-52 / Unit 11: linen-680-659",
  },
  "branson-family-haven": { network: "44 Timber Trace", password: "welcome44" },
  "woodland-retreat": { network: "My Optimum c950bf", password: "brick-148-543" },
  "remodeled-condo": { network: "MyAltice 34f945", password: "3259-lavender-11" },
  "silver-dollar-city-adventure-escape": { network: "midwestaf", password: "Nebraska!!" },
};

function envName(slug: string, kind: "NETWORK" | "PASSWORD"): string {
  return `GUIDEBOOK_WIFI_${kind}_${slug.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}`;
}

function overridden(name: string, fallback: string): string {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : fallback;
}

export function getWifiCredentials(slug: string): WifiSecret | null {
  const base = WIFI[slug];
  if (!base) return null;
  const network = overridden(envName(slug, "NETWORK"), base.network);
  const password = overridden(envName(slug, "PASSWORD"), base.password);
  if (!network || !password) return null;
  return { network, password };
}
