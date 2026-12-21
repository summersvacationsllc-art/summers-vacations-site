/**
 * Towel location cards for the guest guidebook.
 *
 * One shared copy for every 2-bed, 2-bath unit that sleeps six, plus a
 * four-set exception for Silver Dollar Suite. Add another sleeps-six unit
 * by pointing its guidebook id at TOWEL_LOCATION_SLEEPS_SIX.
 *
 * Silver Dollar Hideaway keeps guidebook id `remodeled-condo`. Guest-facing
 * copy never uses that id.
 */

export type TowelLocation = {
  /** When false, the copy is stored but the guidebook does not render it. */
  show: boolean;
  body: string;
  /** Sentence that follows the bold "At checkout:" label. */
  checkout: string;
};

export const TOWEL_LOCATION_SLEEPS_SIX: Omit<TowelLocation, "show"> = {
  body: "Four sets of towels are stored under the sink in the hallway bathroom, and two sets are in the master bathroom, six sets in all.",
  checkout: "Leave your used towels on the hallway bathroom shower floor.",
};

/** Silver Dollar Suite only. The Klein house does not use this card. */
export const TOWEL_LOCATION_SUITE: Omit<TowelLocation, "show"> = {
  body: "Two sets of towels in the master bathroom and two sets in the hallway bathroom, four sets in all.",
  checkout: "Leave your used towels in the hallway bathroom.",
};

export const TOWEL_LOCATIONS: Record<string, TowelLocation> = {
  "woodland-retreat": { ...TOWEL_LOCATION_SLEEPS_SIX, show: true },
  "the-penthouse": { ...TOWEL_LOCATION_SLEEPS_SIX, show: true },
  "rustic-ozark-retreat": { ...TOWEL_LOCATION_SLEEPS_SIX, show: true },
  // Silver Dollar Hideaway. Slug stays remodeled-condo.
  "remodeled-condo": { ...TOWEL_LOCATION_SLEEPS_SIX, show: true },
  "the-whistle-stop": { ...TOWEL_LOCATION_SLEEPS_SIX, show: true },
  "silver-dollar-suite": { ...TOWEL_LOCATION_SUITE, show: true },
};

export function publishedTowelLocation(propertyId: string): TowelLocation | undefined {
  const entry = TOWEL_LOCATIONS[propertyId];
  if (!entry?.show) return undefined;
  return entry;
}

export function towelLocationCardHtml(location: Pick<TowelLocation, "body" | "checkout">): string {
  return `${location.body}<br><br><strong>At checkout:</strong> ${location.checkout}`;
}
