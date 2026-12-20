/** Shared site constants */

export const BOOK_URL = "https://notchcondos.guestybookings.com/";
export const PHONE = "314-565-0589";
export const PHONE_HREF = "tel:3145650589";
export const EMAIL = "summersvacationsllc@gmail.com";
export const FACEBOOK = "https://www.facebook.com/summersvacationsllc";

export type PropertyCard = {
  name: string;
  tag: string;
  sleeps: string;
  beds: string;
  area: string;
  slug: string;
  photo: string | null;
  blurb: string;
  badge?: string;
  /** Guesty booking site for this unit. Homepage pic + Book buttons go here. */
  bookUrl?: string;
  /** Public Airbnb listing URL. Leave "" until known — the button only renders when set. */
  airbnbUrl?: string;
  /** Public VRBO listing URL. Leave "" until known — the button only renders when set. */
  vrboUrl?: string;
  /**
   * COMING SOON flag — the single switch for a home that isn't bookable yet.
   * true  → "Coming Soon" banner/badges, no Book/Airbnb/VRBO links anywhere, only "Coming Soon — contact us".
   * Remove the line (or set false) to go live; also set bookUrl/airbnbUrl/vrboUrl at that point.
   */
  comingSoon?: boolean;
  /** Other names this home may carry in Guesty (title/nickname), so /api/listings maps it to this slug. */
  guestyAliases?: string[];
};

/** True while a home is flagged comingSoon in PROPERTIES (no booking links). */
export function isComingSoon(slug?: string | null): boolean {
  if (!slug) return false;
  return Boolean(PROPERTIES.find((p) => p.slug === slug)?.comingSoon);
}

export function bookingUrl(slug?: string | null): string {
  if (!slug) return BOOK_URL;
  return PROPERTIES.find((p) => p.slug === slug)?.bookUrl || BOOK_URL;
}

export type ChannelLinks = {
  /** Direct booking (Guesty booking site, or the main site fallback). Always set. */
  direct: string;
  airbnb?: string;
  vrbo?: string;
};

/**
 * Public /property/<pageSlug> URL overrides. The internal key (PROPERTIES.slug)
 * stays unchanged because kiosks, Jeb, guidebooks, reservations and photo
 * folders key off it. Old URLs 301 to the new ones in next.config.ts.
 */
export const PROPERTY_PAGE_SLUGS: Record<string, string> = {
  "silver-dollar-city-adventure-escape": "silver-dollar-adventure-escape",
  "remodeled-condo": "silver-dollar-hideaway",
};

/** Public property-page path for an internal property key. */
export function propertyPath(slug: string): string {
  return `/property/${PROPERTY_PAGE_SLUGS[slug] || slug}`;
}

/** Internal property key for a public /property/<pageSlug> URL segment. */
export function propertyKeyFromPageSlug(pageSlug: string): string {
  const hit = Object.entries(PROPERTY_PAGE_SLUGS).find(([, v]) => v === pageSlug);
  return hit ? hit[0] : pageSlug;
}

/** Where a guest can book this home. Empty/missing OTA URLs are omitted. */
export function channelLinks(slug?: string | null): ChannelLinks {
  const p = slug ? PROPERTIES.find((x) => x.slug === slug) : undefined;
  const clean = (u?: string) => (u && u.trim() ? u.trim() : undefined);
  return {
    direct: bookingUrl(slug),
    airbnb: clean(p?.airbnbUrl),
    vrbo: clean(p?.vrboUrl),
  };
}

/** Curated real property photos — paths must match files on disk in public/property-photos/. */
export const PROPERTIES: PropertyCard[] = [
  {
    name: "The Penthouse",
    tag: "Top Floor · Views",
    sleeps: "6",
    beds: "2BR",
    area: "Branson West",
    slug: "the-penthouse",
    photo: "/property-photos/penthouse/aaa-christmas-cover.jpg",
    blurb: "Deck with mountain views and a cozy top-floor retreat.",
    bookUrl:
      "https://bransonpenthouse.guestybookings.com/en/properties?minOccupancy=1&adults=1",
    airbnbUrl: "https://www.airbnb.com/rooms/866812230966422815",
    vrboUrl: "https://www.vrbo.com/4922479",
  },
  {
    name: "Rustic Ozark Retreat",
    tag: "Cozy · Fireplace",
    sleeps: "6",
    beds: "2BR",
    area: "Branson West",
    slug: "rustic-ozark-retreat",
    photo: "/property-photos/rustic-ozark-retreat/aaa-christmas-cover.jpg",
    blurb: "Porch overlooking the Ozarks — that mountain-getaway feel.",
    bookUrl:
      "https://rusticozarkretreat.guestybookings.com/en/properties?minOccupancy=1&adults=1",
    airbnbUrl: "https://www.airbnb.com/rooms/864359255098863365",
    vrboUrl: "https://www.vrbo.com/4922480",
  },
  {
    name: "Woodland Retreat",
    tag: "Family · Bunks",
    sleeps: "6",
    beds: "2BR",
    area: "Branson West",
    slug: "woodland-retreat",
    photo: "/property-photos/woodland-retreat/aaa-christmas-cover.jpg",
    blurb: "Kids love the bunk room. Parents love the open living space.",
    bookUrl:
      "https://woodlandretreat.guestybookings.com/en/properties?minOccupancy=1&adults=1",
    airbnbUrl: "https://www.airbnb.com/rooms/1287974404964958218",
    vrboUrl: "https://www.vrbo.com/4927502",
  },
  {
    name: "Double Condo",
    tag: "Best Value",
    sleeps: "12+",
    beds: "4BR",
    area: "Branson West",
    slug: "double-condo",
    photo: "/property-photos/double-condo/aaa-doublecondo.jpg",
    blurb: "Two units, two kitchens — reunions and big families done right.",
    badge: "🔥 Best Value",
    bookUrl: "https://notchcondos.guestybookings.com/properties/68eeb561cce11f00119cac37",
    airbnbUrl: "https://www.airbnb.com/rooms/1365192095570273110",
    vrboUrl: "https://www.vrbo.com/4922482",
  },
  {
    name: "Branson Family Haven",
    tag: "House · Groups",
    sleeps: "16",
    beds: "5BR · 4BA",
    area: "Indian Point",
    slug: "branson-family-haven",
    photo: "/property-photos/branson-family-haven/aaa-house.jpg",
    // Guesty also has a second "Indian Point" listing for this same house.
    guestyAliases: ["Indian Point", "Branson Family Haven / Indian Point"],
    blurb: "Standalone 5BR house with yard, fire pit, and room for the whole crew.",
    badge: "🏡 House",
    bookUrl: "https://bransonfamilyhaven.guestybookings.com/",
    airbnbUrl: "https://www.airbnb.com/rooms/1622735625063665266",
    vrboUrl: "https://www.vrbo.com/5183812",
  },
  {
    name: "Silver Dollar Hideaway",
    tag: "First Floor · Remodeled",
    sleeps: "6",
    beds: "2BR",
    area: "Branson West",
    slug: "remodeled-condo",
    photo: "/property-photos/silver-dollar-hideaway/aaa-living.jpg",
    blurb: "Fresh remodel, first-floor access — no stairs into the unit. About a mile from Silver Dollar City; 15–20 minutes from the shows.",
    badge: "✨ New",
    bookUrl: "https://notchcondos.guestybookings.com/properties/6abe3566a78519004a84f031",
    airbnbUrl: "https://www.airbnb.com/rooms/1128338659082307697",
    vrboUrl: "https://www.vrbo.com/5557690",
    guestyAliases: [
      "No-Stairs Condo",
      "NEW Remodeled Condo w/NO Stairs",
      "scotts-unit",
      "Silver Dollar Hideaway",
      "Silver Dollar Hideaway - Remodeled, No Stairs!",
    ],
  },
  {
    // Top floor only of 189 Notch Ln, Bldg 21, Unit 1 (Guesty 6aea02aaf9dffe005a3939fc).
    // Direct booking via the same Guesty Booking Engine as Adventure Escape (live availability,
    // quote, and Stripe checkout on the listing's own payment processor). Airbnb/VRBO left blank on purpose.
    name: "Silver Dollar Suite",
    tag: "Top Floor · Suite",
    sleeps: "4",
    beds: "2BR · 2BA",
    area: "Branson West",
    slug: "silver-dollar-suite",
    photo: "/property-photos/silver-dollar-suite/living-room-tree.jpg",
    blurb: "Top-floor suite with a king and a queen bedroom (each with its own bath), a fireplace living room, and its own no-step entrance and carport. About a mile from Silver Dollar City.",
    badge: "✨ New",
    bookUrl: "https://notchcondos.guestybookings.com/properties/6aea02aaf9dffe005a3939fc",
    airbnbUrl: "",
    vrboUrl: "",
    guestyAliases: ["Silver Dollar Suite"],
  },
  {
    name: "Silver Dollar Adventure Escape",
    tag: "Game Room · Bunk Room",
    sleeps: "14",
    beds: "4BR · 4BA",
    area: "Branson West",
    slug: "silver-dollar-city-adventure-escape",
    photo: "/property-photos/silver-dollar-city-adventure-escape/aaa-bunk-game-room.jpg",
    blurb: "Game room with a classic Galaga arcade and foosball, plus a kids' bunk room. About a mile from Silver Dollar City; 15–20 minutes from the shows.",
    badge: "✨ New",
    bookUrl: "https://notchcondos.guestybookings.com/properties/6ac5359ccf46940012ad0a4e",
    airbnbUrl: "https://www.airbnb.com/rooms/1790565072540440390",
    vrboUrl: "https://www.vrbo.com/5537910",
    guestyAliases: [
      "Klein's condo",
      "!NOT189",
      "Mile from the Magic",
      "Family Fun Retreat Near SDC Sleeps 14",
      "Silver Dollar Adventure Escape",
    ],
  },
  {
    name: "The Whistle Stop at Notch",
    tag: "Train Room · Bunks",
    sleeps: "6",
    beds: "2BR · 2BA",
    area: "Branson West",
    slug: "whistle-stop",
    photo: "/property-photos/whistle-stop/live-01.jpg",
    blurb:
      "Notch Estates condo with a king bedroom and a train bedroom: a queen plus twin-over-twin bunks. Sleeps 6.",
    bookUrl: "https://notchcondos.guestybookings.com/properties/6b03056bac3f0e0013080487",
    airbnbUrl: "https://www.airbnb.com/rooms/1816989605960227773",
    vrboUrl: "",
    guestyAliases: ["WhistleStop", "The Whistle Stop at Notch"],
  },
];

/** Real property photos for the mosaic / gallery strip (2–3 per property folder).
 *  `pos` = CSS object-position for the square/4:5 crops (keeps the subject in frame).
 *  `fit: "contain"` shows the whole photo (letterboxed) instead of cropping it to the tile. */
export const GALLERY_PHOTOS: { src: string; alt: string; pos?: string; fit?: "contain" }[] = [
  // Penthouse — 2026 Christmas (host grid uses the first three)
  { src: "/property-photos/penthouse/aaa-xmas-porch.jpg", alt: "Penthouse entry porch decorated for Christmas", fit: "contain" },
  { src: "/property-photos/penthouse/aaa-xmas-coffee.jpg", alt: "Penthouse coffee bar decorated for Christmas", fit: "contain" },
  { src: "/property-photos/penthouse/aaa-xmas-living.jpg", alt: "Penthouse living room decorated for Christmas", fit: "contain" },
  // Rustic Ozark — porch and living have 2026 Christmas photos; deck does not
  { src: "/property-photos/rustic-ozark-retreat/aaa-xmas-porch.jpg", alt: "Rustic Ozark Retreat front entry decorated for Christmas", fit: "contain" },
  { src: "/property-photos/rustic-ozark-retreat/aaa-fall-deck.jpg", alt: "Covered deck with fall garland" },
  { src: "/property-photos/rustic-ozark-retreat/aaa-xmas-living.jpg", alt: "Rustic Ozark Retreat living room decorated for Christmas", fit: "contain" },
  // Woodland — kitchen has a 2026 Christmas photo; deck and living room do not
  { src: "/property-photos/woodland-retreat/aaa-fall-deck.jpg", alt: "Woodland deck in the trees" },
  { src: "/property-photos/woodland-retreat/aaa-fall-living.jpg", alt: "Living room dressed for fall" },
  { src: "/property-photos/woodland-retreat/aaa-xmas-kitchen.jpg", alt: "Woodland kitchen with Christmas accents", fit: "contain" },
  // Extra deck views (Penthouse Christmas deck; Rustic deck stays fall)
  { src: "/property-photos/penthouse/aaa-xmas-deck.jpg", alt: "Penthouse covered deck with forest views", fit: "contain" },
  { src: "/property-photos/penthouse/aaa-xmas-deck.jpg", alt: "Penthouse deck with Christmas garland", fit: "contain" },
  { src: "/property-photos/rustic-ozark-retreat/aaa-fall-deck.jpg", alt: "Rustic covered deck with fall garland" },
  // Double Condo
  { src: "/property-photos/double-condo/aaa-doublecondo.jpg", alt: "Double condo living area" },
  { src: "/property-photos/double-condo/0849C14C-3CDE-471E-9D7F-85A81FA21DD2_1_105_c.jpeg", alt: "Kitchen ready for groups" },
  { src: "/property-photos/double-condo/01FAF5EF-0304-4FC3-A02D-B31260D55472_1_105_c.jpeg", alt: "Spacious double condo suite" },
  // Branson Family Haven
  { src: "/property-photos/branson-family-haven/114C6EBF-D9C1-4E79-8777-DDB797DD6931_1_105_c.jpeg", alt: "Bright family living space" },
  { src: "/property-photos/branson-family-haven/DJI_0197.jpeg", alt: "Family Haven from above" },
  { src: "/property-photos/branson-family-haven/IMG_9172.jpeg", alt: "Haven living room" },
  // Silver Dollar Hideaway
  { src: "/property-photos/silver-dollar-hideaway/aaa-living.jpg", alt: "Silver Dollar Hideaway open living room" },
  { src: "/property-photos/silver-dollar-hideaway/aaa-kitchen.jpg", alt: "Remodeled kitchen with island" },
  { src: "/property-photos/silver-dollar-hideaway/aaa-living-deck.jpg", alt: "Living room looking out to the deck" },
  // Klein's condo / Silver Dollar Adventure Escape
  { src: "/property-photos/silver-dollar-city-adventure-escape/04-gaming-zone-foosball.jpg", alt: "Gaming Zone with foosball" },
  { src: "/property-photos/silver-dollar-city-adventure-escape/01-bunk-game-room-cover.jpg", alt: "Bunk room meets game room, the kids' favorite hangout" },
  { src: "/property-photos/silver-dollar-city-adventure-escape/02-living-room-sectional.jpg", alt: "Living room with a big sectional" },
];

/** Adventure carousel — loaded from public/adventure-photos/manifest.json.
 *  Drop photos in public/adventure-photos/, update manifest.json with filenames and captions. */
export const ADVENTURE_PHOTOS: { src: string; label: string }[] = [];

export const ACTIVITIES = [
  {
    emoji: "🎢",
    title: "Silver Dollar City",
    desc: "World-class coasters, crafts, and festivals — minutes from our condos.",
    tip: "Minutes from Indian Point",
    href: "https://www.silverdollarcity.com/",
    color: "from-sky-500 to-teal-500",
  },
  {
    emoji: "🚤",
    title: "Table Rock Lake",
    desc: "Boating, swimming, pontoons, and sunsets that stop the whole family mid-sentence.",
    tip: "Indian Point access",
    href: "https://www.mostateparks.com/park/table-rock-state-park",
    color: "from-lake to-navy",
  },
  {
    emoji: "🎭",
    title: "Shows & Theaters",
    desc: "From Sight & Sound epics to country, comedy, and magic on the Strip.",
    tip: "Book seats early",
    href: "https://www.explorebranson.com/events-branson/shows/",
    color: "from-amber-500 to-orange-500",
  },
  {
    emoji: "🌲",
    title: "Dogwood Canyon",
    desc: "Trails, wildlife, tram rides, and pure Ozarks beauty for all ages.",
    tip: "Great half-day trip",
    href: "https://dogwoodcanyon.org/",
    color: "from-teal-500 to-emerald-600",
  },
  {
    emoji: "🎣",
    title: "Fishing Fun",
    desc: "Bass on Table Rock, trout on Taneycomo — or cast at our private lake.",
    tip: "Catch & release on-site",
    href: "https://mdc.mo.gov/fishing/fishing-prospects/areas/lake-taneycomo",
    color: "from-cyan-500 to-sky-600",
  },
  {
    emoji: "🛍️",
    title: "Branson Landing",
    desc: "Shopping, dining, fountains, and live entertainment along the waterfront.",
    tip: "Evening favorite",
    href: "https://www.explorebranson.com/",
    color: "from-violet-500 to-fuchsia-500",
  },
];
