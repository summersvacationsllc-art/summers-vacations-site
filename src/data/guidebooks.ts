// ─── Guest Guidebook Data ───────────────────────────────────
// Per-property content for the guest app.
// Data sourced from Hostfully guidebooks + Guesty.

export interface SeasonalTheme {
  season: 'summer' | 'harvest' | 'christmas' | 'spring';
  name: string;
  emoji: string;
  sdcEvent: string;
  primaryColor: string;
  gradient: string;
  accentColor: string;
  tagline: string;
  pushMessage: string;
  featuredEvent: string;
  featuredLink: string;
  startDate: string; // MM-DD
  endDate: string;   // MM-DD
}

export const SEASONS: SeasonalTheme[] = [
  {
    season: 'summer',
    name: 'Summer Family Fun',
    emoji: '☀️',
    sdcEvent: 'Summer Celebration (Jun 6 – Aug 2)',
    primaryColor: '#0ea5e9',
    gradient: 'linear-gradient(135deg,#0284c7,#0ea5e9)',
    accentColor: '#0284c7',
    tagline: '☀️ Lake days, shows & family fun',
    pushMessage: 'Fall colors are coming — book your Harvest Fest getaway before rates go up!',
    featuredEvent: '🎆 SDC Night Sky Drone & Fireworks',
    featuredLink: 'https://www.silverdollarcity.com/theme-park/festivals/summer-celebration/',
    startDate: '06-01',
    endDate: '08-02',
  },
  {
    season: 'summer',
    name: 'Late Summer in Branson',
    emoji: '☀️',
    sdcEvent: 'Southern Gospel Picnic (Aug 27 – Sep 7)',
    primaryColor: '#0ea5e9',
    gradient: 'linear-gradient(135deg,#0284c7,#0ea5e9)',
    accentColor: '#0284c7',
    tagline: '☀️ Lake days, shows & family fun',
    pushMessage: '🙌 Southern Gospel Picnic is Aug 27–Sep 7 — next festival at Silver Dollar City.',
    featuredEvent: '🙌 Southern Gospel Picnic at SDC',
    featuredLink: 'https://www.silverdollarcity.com/theme-park/festivals/southern-gospel-picnic/',
    startDate: '08-03',
    endDate: '09-10',
  },
  {
    season: 'harvest',
    name: '🎃 Harvest Fest in Branson',
    emoji: '🎃',
    sdcEvent: 'Harvest Festival (Sep 11 – Oct 31)',
    primaryColor: '#c2410c',
    gradient: 'linear-gradient(135deg,#9a3412,#ea580c)',
    accentColor: '#fb923c',
    tagline: '🎃 Pumpkin nights, fall colors & cooler temps',
    pushMessage: '🎄 Christmas in Branson is magical — book your holiday trip now! Shows sell out fast!',
    featuredEvent: '🎃 Pumpkins in the City at SDC',
    featuredLink: 'https://www.silverdollarcity.com/theme-park/festivals/harvest-festival/',
    startDate: '09-11',
    endDate: '10-31',
  },
  {
    season: 'christmas',
    name: '🎄 Christmas in Branson',
    emoji: '🎄',
    sdcEvent: 'An Old Time Christmas (Nov 7 – Jan 2)',
    primaryColor: '#1e3a8a',
    gradient: 'linear-gradient(135deg,#1e3a8a,#3b82f6)',
    accentColor: '#fbbf24',
    tagline: '🎄 6.5M lights, shows & holiday magic',
    pushMessage: '🌱 Spring fishing and Dogwood blooms are right around the corner — start planning!',
    featuredEvent: '🎄 An Old Time Christmas at SDC',
    featuredLink: 'https://www.silverdollarcity.com/theme-park/festivals/christmas/',
    startDate: '11-01',
    endDate: '01-15',
  },
  {
    season: 'spring',
    name: '🌱 Spring in the Ozarks',
    emoji: '🌱',
    sdcEvent: 'Spring season',
    primaryColor: '#166534',
    gradient: 'linear-gradient(135deg,#166534,#22c55e)',
    accentColor: '#86efac',
    tagline: '🌱 Trout biting, trails blooming, summer ahead',
    pushMessage: '☀️ Summer family vacation spots are filling up — book your dates before they go!',
    featuredEvent: '🎣 Trout season & Dogwood Canyon',
    featuredLink: 'https://dogwoodcanyon.org/',
    startDate: '01-16',
    endDate: '05-31',
  },
];

export interface PropertyGuidebook {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  address: string;
  guestyListingId: string;
  /** Extra lookup names, e.g. the Guesty listing nickname used in stay links. */
  aliases?: string[];
  hostName: string;
  hostBio: string;
  hostPhone: string;
  hostEmail: string;

  checkIn: {
    time: string;
    type: string;
    doorCode: string;
    directions: string;
    parking: string;
    accessNote: string;
  };

  wifi: {
    network: string;
    password: string;
  };

  appliances: {
    coffeeMaker: { type: string; instructions?: string; youtube?: string };
    hvac: { type: string; instructions?: string; youtube?: string };
    tv: { type: string; streaming: string[] };
    washer: { instructions?: string; youtube?: string };
    stove?: string;
    /** Optional kitchen-section text (e.g. a short dishwasher note). */
    dishwasher?: string;
    fireplace?: { type: string; youtube?: string };
    waterFilter?: { youtube?: string };
    aroma360?: { youtube?: string };
    candles?: { youtube?: string };
  };

  amenities: string[];
  houseRules: string[];
  /** Optional intro paragraphs shown above houseRules. When set, the guidebook page renders this unit's houseRules verbatim instead of the shared Notch text. */
  houseRulesIntro?: string[];
  trash: string;
  emergency: {
    hospital: string;
    localContact: string;
    call911: string;
  };
  urgentCare: { name: string; address: string; phone: string; mapsUrl: string; distance: string }[];

  videos: { title: string; url: string }[];
}

// ─── Common values shared across all properties ──────────
const COMMON = {
  hostName: "Brian Summers",
  hostBio:
    `Hi there! I'm Brian Summers, and I'm thrilled to welcome you to one of our properties in the beautiful Branson West area. I'm a full-time paramedic, fireman, and rescue specialist with ${new Date().getFullYear() - 2000} years of experience. I bring that same dedication to making sure your vacation is stress-free and memorable.`,
  hostPhone: "314-565-0589",
  hostEmail: "summersvacationsllc@gmail.com",
  checkInTime: "4:00 PM",
  accessNote:
    "We have keyless entry. Your door code will be sent in your booking messages before check-in. Check your booking messages for check-in instructions.",
  hospital: "Cox Medical Center Branson — 525 Branson Landing Blvd, Branson, MO",
  localContact: "Brian: 314-565-0589",
  call911: "Call 911 for life-threatening emergencies. For non-emergency police: Stone County Sheriff (417) 357-6116.",
  trash: "Please take your trash to the on-site dumpster.",
  houseRules: [
    "No smoking inside the unit",
    "Quiet hours: 10 PM – 8 AM",
    "No parties or events",
    "Pool rules must be followed at all times",
    "Please leave used dishes in the sink",
  ],
  commonVideos: [
    { title: "Access Codes & Instructions", url: "https://www.youtube.com/watch?v=2DvVB7xTuNk" },
    { title: "Laundry Room", url: "https://www.youtube.com/watch?v=IlJQi1S0NRI" },
    { title: "Playground", url: "https://www.youtube.com/watch?v=unj-zG9wtdU" },
    { title: "Private Lake Trail", url: "https://www.youtube.com/watch?v=VGmH8k_656A" },
    { title: "Boat & Trailer Parking", url: "https://www.youtube.com/watch?v=nCJsHxMO_Ok" },
  ],
  commonAmenities: [
    "High-speed WiFi",
    "Full kitchen",
    "Barbecue grill",
    "Pool access",
    "Private lake access",
    "Playground",
    "Deck/patio",
  ],
  // Shared community info for all Notch Lane properties
  communityInfo: {
    pool: "The pool is open from 8 AM to 10 PM. No glass containers in the pool area. Children must be supervised at all times. Pool towels are provided in the unit — please do not take bath towels to the pool. No diving or running.",
    lake: "The private lake (pond) is a short walk from the property. Catch-and-release fishing is allowed. The walking trail circles the lake. Please supervise children near the water.",
    trail: "A scenic walking trail circles the private lake. The trail is maintained year-round. Perfect for a morning walk or evening stroll.",
    playground: "Children's playground is located near the main pool area. Equipment includes swings and a slide. Adult supervision required.",
    horseshoes: "Horseshoe pits are located by the larger pool. Horseshoes are left at the pit — no need to bring your own.",
    basketball: "A basketball court is available near the pool area. Basketballs are on the rack by the court.",
    bbq: "Charcoal barbecue grills are available on the property. Charcoal is NOT provided — please bring your own. Please clean the grill after use. The grill is shared — be considerate of other guests.",
    laundry: "Coin-operated laundry facility is located near the main pool. Washers and dryers accept quarters. Detergent is available for purchase. A starter supply of detergent pods is provided in the unit.",
    smoking: "No smoking tobacco, marijuana, or vaping inside the buildings/units, on decks (front or rear), walkways, pool areas, or playgrounds. Smoking tobacco (no marijuana) and vaping are permitted in the parking lot and street only. This is per HOA rules.",
  },
};

const NOTCH_URGENT_CARE = [
  {
    name: "CoxHealth Center Branson West (Walk-In)",
    address: "18452 MO-13, Branson West, MO 65737",
    phone: "(417) 272-8911",
    mapsUrl: "https://maps.google.com/?q=CoxHealth+Center+Branson+West+18452+MO-13+Branson+West+MO+65737",
    distance: "~5 min drive",
  },
  {
    name: "CoxHealth Urgent Care Branson",
    address: "525 Branson Landing Blvd, Suite 100, Branson, MO 65616",
    phone: "(417) 348-8646",
    mapsUrl: "https://maps.google.com/?q=CoxHealth+Urgent+Care+525+Branson+Landing+Blvd+Branson+MO",
    distance: "~15 min drive",
  },
];

const HAVEN_URGENT_CARE = [
  {
    name: "Total Point Urgent Care Branson",
    address: "3250 Shepherd of the Hills Expy, Branson, MO 65616",
    phone: "(417) 248-2093",
    mapsUrl: "https://maps.google.com/?q=Total+Point+Urgent+Care+3250+Shepherd+of+the+Hills+Expy+Branson+MO",
    distance: "~10 min drive",
  },
  {
    name: "CoxHealth Urgent Care Branson",
    address: "525 Branson Landing Blvd, Suite 100, Branson, MO 65616",
    phone: "(417) 348-8646",
    mapsUrl: "https://maps.google.com/?q=CoxHealth+Urgent+Care+525+Branson+Landing+Blvd+Branson+MO",
    distance: "~15 min drive",
  },
];

/** Guest-facing climate note for Silver Dollar Adventure Escape. */
export const SUITE_ARRIVAL =
  "Private, no-step entrance next to your carport. Arrival details are sent privately for your reservation.";
/** Silver Dollar Suite (Suite-only booking): front door only, per ACCESS-CODE-RULE-2026-11-09. */
export const SUITE_FRONT_DOOR =
  "Your door code opens the front door to the Suite. The stairwell door stays locked during your stay.";
export const STAIRWELL_DOORS_CLOSED =
  "Please keep stairwell doors closed — we run dual heating and cooling, so an open door wastes both.";
export const UPSTAIRS_DOWNSTAIRS_DOOR =
  "Please keep the door between upstairs and downstairs closed. On hot, humid days the AC takes a long time to cool the house back down if it's left open.";

/** Bath-towel sentence for Silver Dollar Adventure Escape. Edit this when the towel count is confirmed. */
export const ADVENTURE_ESCAPE_TOWEL_LOCATION = "Bath towels are provided for your stay.";

/**
 * Roku guest-mode card for every unit except Branson Family Haven.
 * Haven keeps its own wording in the guidebook page.
 */
export const ROKU_GUEST_MODE_OTHER =
  "The TV is a Roku Smart TV set up for guest mode.\n" +
  "📋 How to use:\n" +
  "1. Press the Home button on the Roku remote\n" +
  "2. Select your favorite streaming app (Netflix, Hulu, Disney+, Prime Video, and more)\n" +
  "3. Sign in with your own account — your credentials are automatically removed at checkout\n" +
  "4. To switch apps, press Home and select another\n" +
  "💡 Tip: The TV remembers nothing between guests. Sign in, enjoy, and everything is cleared when you leave!";

export const guidebooks: Record<string, PropertyGuidebook> = {
  // ─── THE PENTHOUSE ──────────────────────────────────────
  "the-penthouse": {
    id: "the-penthouse",
    slug: "the-penthouse",
    name: "The Penthouse",
    shortName: "Penthouse",
    address: "550 Notch Ln, Building 9, Unit 11, Branson West, MO 65737",
    guestyListingId: "68eeb58d873b002c39d38657",
    ...COMMON,

    checkIn: {
      time: "4:00 PM",
      type: "keyless",
      doorCode: "Sent in your booking messages before check-in.",
      directions:
        "Drive down Notch Ln. Building 9 will be the last building on the right side just before the circle turn around.",
      parking:
        "On-street parking is readily available. Park at your convenience any of the spots available.",
      accessNote: COMMON.accessNote,
    },

    wifi: { network: "MyAltice 3a35c7", password: "linen-680-659" },

    appliances: {
      coffeeMaker: {
        type: "Keurig K-Duo Plus",
        instructions: "Use your favorite K-Cup pods. Reservoir fills from the top.",
        youtube: "https://www.youtube.com/watch?v=9VvWwr4lEzg",
      },
      hvac: { type: "Ecobee Smart Thermostat", instructions: "Set between 68-72°F for comfort and efficiency.", youtube: "https://www.youtube.com/watch?v=i3fdeYQORFM" },
      tv: { type: "Smart TV with Roku Streaming", streaming: ["Netflix", "Hulu", "Disney+", "Prime Video"] },
      washer: { instructions: "Coin laundry available on property by the main pool.", youtube: "https://www.youtube.com/watch?v=IlJQi1S0NRI" },
      fireplace: { type: "Electric Fireplace", youtube: "https://www.youtube.com/watch?v=lcq7bG2Mh8E" },
      waterFilter: { youtube: "https://www.youtube.com/watch?v=awyb9DSggcg" },
      aroma360: { youtube: "https://www.youtube.com/watch?v=Th_8nI2pdjM" },
      candles: { youtube: "https://www.youtube.com/watch?v=nmuM_oBuME8" },
    },

    amenities: [
      ...COMMON.commonAmenities,
      "Coffee bar with Keurig K-Duo Plus",
      "Electric fireplace",
      "Roku Smart TV",
      "Aroma 360 diffuser",
    ],
    houseRules: COMMON.houseRules,
    trash: COMMON.trash,
    emergency: { hospital: COMMON.hospital, localContact: COMMON.localContact, call911: COMMON.call911 },
    urgentCare: NOTCH_URGENT_CARE,

    videos: [
      { title: "Coffee Bar Tour", url: "https://www.youtube.com/watch?v=s8OHxzMKVd8" },
      { title: "Keurig K-Duo Plus", url: "https://www.youtube.com/watch?v=9VvWwr4lEzg" },
      { title: "Aroma 360 Diffuser", url: "https://www.youtube.com/watch?v=Th_8nI2pdjM" },
      { title: "Water Filter", url: "https://www.youtube.com/watch?v=awyb9DSggcg" },
      { title: "Electric Fireplace", url: "https://www.youtube.com/watch?v=lcq7bG2Mh8E" },
      { title: "Electric Candle & Lantern", url: "https://www.youtube.com/watch?v=nmuM_oBuME8" },
      ...COMMON.commonVideos,
    ],
  },

  // ─── RUSTIC OZARK RETREAT ──────────────────────────────
  "rustic-ozark-retreat": {
    id: "rustic-ozark-retreat",
    slug: "rustic-ozark-retreat",
    name: "Rustic Ozark Retreat",
    shortName: "Rustic Ozark",
    address: "550 Notch Ln, Building 9, Unit 7, Branson West, MO 65737",
    guestyListingId: "68eeb5866f48002c3d470a6c",
    ...COMMON,

    checkIn: {
      time: "4:00 PM",
      type: "keyless",
      doorCode: "Sent in your booking messages before check-in.",
      directions:
        "Drive down Notch Ln. Building 9 will be the last building on the right side just before the circle turn around.",
      parking:
        "On-street parking is readily available. Park at your convenience any of the spots available.",
      accessNote: COMMON.accessNote,
    },

    wifi: { network: "MyOptimum d6d285", password: "3616-cyan-52" },

    appliances: {
      coffeeMaker: {
        type: "Keurig K-Duo Plus",
        instructions: "Use your favorite K-Cup pods. Reservoir fills from the top.",
        youtube: "https://www.youtube.com/watch?v=9VvWwr4lEzg",
      },
      hvac: {
        type: "Ecobee Smart Thermostat",
        instructions: "Set between 68-72°F for comfort and efficiency.",
        youtube: "https://www.youtube.com/watch?v=i3fdeYQORFM",
      },
      tv: { type: "Smart TV with Roku Streaming", streaming: ["Netflix", "Hulu", "Disney+", "Prime Video"] },
      washer: { instructions: "Coin laundry available on property by the main pool.", youtube: "https://www.youtube.com/watch?v=IlJQi1S0NRI" },
      fireplace: { type: "Electric Fireplace", youtube: "https://www.youtube.com/watch?v=ZMgLcwV4Hwc" },
      candles: { youtube: "https://www.youtube.com/watch?v=ljN3qBYoZ7k" },
    },

    amenities: [
      ...COMMON.commonAmenities,
      "Coffee bar with Keurig K-Duo Plus",
      "Electric fireplace",
      "Roku Smart TV",
    ],
    houseRules: COMMON.houseRules,
    trash: COMMON.trash,
    emergency: { hospital: COMMON.hospital, localContact: COMMON.localContact, call911: COMMON.call911 },
    urgentCare: NOTCH_URGENT_CARE,

    videos: [
      { title: "Finding the Building", url: "https://youtu.be/qTRxLgEop-Q" },
      { title: "Coffee Bar Tour", url: "https://www.youtube.com/watch?v=s8OHxzMKVd8" },
      { title: "Keurig K-Duo Plus", url: "https://www.youtube.com/watch?v=9VvWwr4lEzg" },
      { title: "Ecobee Thermostat", url: "https://www.youtube.com/watch?v=i3fdeYQORFM" },
      { title: "Electric Fireplace", url: "https://www.youtube.com/watch?v=ZMgLcwV4Hwc" },
      { title: "Electronic Candles & Lantern", url: "https://www.youtube.com/watch?v=ljN3qBYoZ7k" },
      ...COMMON.commonVideos,
    ],
  },

  // ─── DOUBLE CONDO (Penthouse + Rustic Ozark combo) ─────
  "double-condo": {
    id: "double-condo",
    slug: "double-condo",
    name: "Double Condo",
    shortName: "Double",
    address: "550 Notch Ln, Building 9, Units 7 & 11, Branson West, MO 65737",
    guestyListingId: "68eeb561cce1002c364dfb89",
    ...COMMON,

    checkIn: {
      time: "4:00 PM",
      type: "keyless",
      doorCode: "Sent in your booking messages before check-in.",
      directions:
        "Drive down Notch Ln. Building 9 will be the last building on the right side just before the circle turn around.",
      parking:
        "On-street parking is readily available. Please park both units' vehicles considerately.",
      accessNote: COMMON.accessNote,
    },

    wifi: {
      network: "Unit 7: MyOptimum d6d285 / Unit 11: MyAltice 3a35c7",
      password: "Unit 7: 3616-cyan-52 / Unit 11: linen-680-659",
    },

    appliances: {
      coffeeMaker: {
        type: "Keurig K-Duo Plus (both units)",
        instructions: "Both units have Keurig K-Duo Plus coffee makers.",
        youtube: "https://www.youtube.com/watch?v=9VvWwr4lEzg",
      },
      hvac: { type: "Ecobee Smart Thermostats (both units)", instructions: "Set between 68-72°F.", youtube: "https://www.youtube.com/watch?v=i3fdeYQORFM" },
      tv: { type: "Smart TV with Roku Streaming", streaming: ["Netflix", "Hulu", "Disney+", "Prime Video"] },
      washer: { instructions: "Coin laundry available on property by the main pool.", youtube: "https://www.youtube.com/watch?v=IlJQi1S0NRI" },
      fireplace: { type: "Electric Fireplaces (both units)", youtube: "https://www.youtube.com/watch?v=lcq7bG2Mh8E" },
      waterFilter: { youtube: "https://www.youtube.com/watch?v=awyb9DSggcg" },
    },

    amenities: [
      ...COMMON.commonAmenities,
      "Two full units (sleeps larger groups)",
      "Coffee bar in each unit",
      "Electric fireplaces",
      "Roku Smart TVs",
      "Charcoal BBQ grills (in front of buildings and by pools)",
      "2 pools",
      "Playground",
      "Horseshoe pit",
      "Basketball court",
      "Walking trails around private lake",
      "Catch-and-release lake",
    ],
    houseRules: COMMON.houseRules,
    trash: COMMON.trash,
    emergency: { hospital: COMMON.hospital, localContact: COMMON.localContact, call911: COMMON.call911 },
    urgentCare: NOTCH_URGENT_CARE,

    videos: [
      { title: "Coffee Bar Tour", url: "https://www.youtube.com/watch?v=s8OHxzMKVd8" },
      { title: "Keurig K-Duo Plus", url: "https://www.youtube.com/watch?v=9VvWwr4lEzg" },
      { title: "Aroma 360 Diffuser", url: "https://www.youtube.com/watch?v=Th_8nI2pdjM" },
      { title: "Water Filter", url: "https://www.youtube.com/watch?v=awyb9DSggcg" },
      ...COMMON.commonVideos,
    ],
  },

  // ─── BRANSON FAMILY HAVEN ──────────────────────────────
  "branson-family-haven": {
    id: "branson-family-haven",
    slug: "branson-family-haven",
    name: "Branson Family Haven",
    shortName: "Family Haven",
    address: "44 Timber Trace Lane, Branson, MO 65616",
    guestyListingId: "6993c5d31547001e711bc7ed",
    // Guesty listing nickname is "Indian Point"; stay links use /guidebook/{{listing}}.
    aliases: ["Indian Point", "indian-point", "indianpoint"],
    ...COMMON,

    checkIn: {
      time: "4:00 PM",
      type: "keyless",
      doorCode: "Sent in your booking messages before check-in.",
      directions:
        "From Highway 76: Head west toward Table Rock Lake. Turn left onto Indian Point Road. Continue 3-4 miles, turn left onto Myrtle Lane, then left onto Timber Trace Lane. 44 Timber Trace will be on your right.",
      parking:
        "Park in the driveway. Boat and trailer parking is in the upper lot by the blue shed.",
      accessNote:
        "We have keyless entry. Your door code will be sent in your booking messages before check-in. It is active at 4:00 PM on check-in day.",
    },

    wifi: { network: "44 Timber Trace", password: "welcome44" },

    appliances: {
      coffeeMaker: {
        type: "Mr. Coffee 12-Cup Programmable Coffeemaker (BVMC-MSX23)",
        instructions:
          "Mr. Coffee 12-cup programmable drip coffee maker (model BVMC-MSX23) in the kitchen. Add water and ground coffee, then press Brew Now. For a bolder cup, press Strong before Brew Now. The warming plate turns off automatically after 4 hours.",
        youtube: "https://www.youtube.com/watch?v=oEg_z4lHvzU",
      },
      hvac: {
        type: "Ecobee Smart Thermostat (guest mode)",
        instructions:
          "Thermostat on main level wall. Tap the screen, then use the up and down arrows or the slider to set the temperature. The thermostat is in guest mode, so settings and schedules are locked. If something needs changing, text Brian at 314-565-0589.",
        youtube: "https://www.youtube.com/watch?v=i3fdeYQORFM",
      },
      tv: { type: "Smart TV with Roku Streaming", streaming: ["Netflix", "Hulu", "Disney+", "Prime Video"] },
      washer: {
        instructions:
          "LG WashTower (model WKE100HVA/01): a stacked washer and dryer in one unit, with one control panel in the center. To start a normal wash: load the washer (if using a detergent pod, put it in the drum before the clothes; otherwise add HE detergent to the dispenser drawer), close the door, press Power, select the Normal cycle, and press Start/Pause. The door locks and a melody plays when the cycle is done.",
        youtube: "https://www.youtube.com/watch?v=wHJ9o73fp6c",
      },
      stove: "Whirlpool WFE515S0JS electric range",
    },

    amenities: [
      "Full kitchen with Whirlpool electric range (WFE515S0JS)",
      "Top-freezer refrigerator (Whirlpool WRT518SZFM)",
      "Dishwasher (Whirlpool WDT730HAMZ1)",
      "Over-the-range microwave (Whirlpool WML55011HS)",
      "Washer & dryer in the house (LG WashTower WKE100HVA/01)",
      "Roku Smart TV",
      "High-speed WiFi",
      "2 community pools and a hot tub",
      "Master Forge propane grill under the deck, next to the fence (see the Gas Grill card)",
      "Driveway parking",
      "Boat & trailer parking",
      "Games & activities",
      "Dimmable can lights downstairs",
    ],
    // Haven is a standalone house on Indian Point, so it gets house wording
    // instead of the shared condo rules. Same list and order as COMMON.houseRules.
    houseRules: [
      "No smoking inside the house",
      "Quiet hours: 10 PM – 8 AM",
      "No parties or events",
      "Community pool and hot tub rules must be followed at all times",
      "Please leave used dishes in the sink",
    ],
    trash: "Please take your trash to the on-site dumpster.",
    emergency: { hospital: COMMON.hospital, localContact: COMMON.localContact, call911: COMMON.call911 },
    urgentCare: HAVEN_URGENT_CARE,

    // Explicit Haven list: COMMON.commonVideos is Notch Estates footage
    // (laundry room, playground, lake trail, boat parking) and doesn't apply here.
    videos: [
      { title: "Access Codes & Instructions", url: "https://www.youtube.com/watch?v=2DvVB7xTuNk" },
      { title: "Lights", url: "https://www.youtube.com/watch?v=X_E7oarX4GY" },
      { title: "LG WashTower Washer & Dryer", url: "https://www.youtube.com/watch?v=wHJ9o73fp6c" },
      { title: "Whirlpool Dishwasher", url: "https://www.youtube.com/watch?v=oZQDeCHFOeo" },
      { title: "Whirlpool Microwave", url: "https://www.youtube.com/watch?v=2nn3-S9f9U4" },
      { title: "Whirlpool Range", url: "https://www.youtube.com/watch?v=8s7a81-iGsk" },
      { title: "Whirlpool Refrigerator", url: "https://www.youtube.com/watch?v=WPkHAU4z06I" },
      { title: "Mr. Coffee Coffee Maker", url: "https://www.youtube.com/watch?v=oEg_z4lHvzU" },
      { title: "Ecobee Thermostat", url: "https://www.youtube.com/watch?v=i3fdeYQORFM" },
      { title: "Gas Grill: Lighting with a Match", url: "https://www.youtube.com/watch?v=psMyuaFvhFU" },
    ],
  },

  // ─── WOODLAND RETREAT (499 Notch Ln, Building 14, Unit 6) ──
  "woodland-retreat": {
    id: "woodland-retreat",
    slug: "woodland-retreat",
    name: "Woodland Retreat",
    shortName: "Woodland",
    address: "499 Notch Ln, Building 14, Unit 6, Branson West, MO 65737",
    guestyListingId: "68eecd33a359002c338a2a55",
    ...COMMON,

    checkIn: {
      time: "4:00 PM",
      type: "keyless",
      doorCode: "Sent in your booking messages before check-in.",
      directions:
        "Turn into Notch Estates. Building 14 is directly across from the small pool on the left.",
      parking:
        "You can park in the driveway for Building 14, Unit 6.",
      accessNote: COMMON.accessNote,
    },

    wifi: { network: "My Optimum c950bf", password: "brick-148-543" },

    appliances: {
      coffeeMaker: {
        type: "Mr. Coffee Coffee Maker",
        instructions: "Standard drip coffee maker in the kitchen.",
        youtube: "https://www.youtube.com/watch?v=74MuwGbmJFc",
      },
      hvac: { type: "Ecobee Smart Thermostat", instructions: "Thermostat in the unit.", youtube: "https://www.youtube.com/watch?v=i3fdeYQORFM" },
      tv: { type: "Smart TV with Roku Streaming", streaming: ["Netflix", "Hulu", "Disney+", "Prime Video"] },
      washer: { instructions: "Coin laundry available on property by the main pool.", youtube: "https://www.youtube.com/watch?v=IlJQi1S0NRI" },
    },

    amenities: [
      ...COMMON.commonAmenities,
      "Roku Smart TV",
      "Mr. Coffee coffee maker",
      "Bunk beds (children's room)",
      "Electric fireplace",
      "Games",
    ],
    houseRules: COMMON.houseRules,
    trash: COMMON.trash,
    emergency: { hospital: COMMON.hospital, localContact: COMMON.localContact, call911: COMMON.call911 },
    urgentCare: NOTCH_URGENT_CARE,

    videos: [
      { title: "Mr. Coffee Coffee Maker", url: "https://www.youtube.com/watch?v=74MuwGbmJFc" },
      ...COMMON.commonVideos,
    ],
  },

  // ─── SCOTT'S UNIT (Remodeled Condo · 289 Notch #6) ─────
  "remodeled-condo": {
    id: "remodeled-condo",
    slug: "remodeled-condo",
    name: "Silver Dollar Hideaway",
    shortName: "Hideaway",
    address: "289 Notch Lane, Unit 6, Branson West, MO 65737",
    guestyListingId: "6abe3566a78519004a84f031",
    aliases: [
      "scotts-unit",
      "scotts unit",
      "scott's unit",
      "No-Stairs Condo",
      "no-stairs",
      "no stairs condo",
    ],
    ...COMMON,

    checkIn: {
      time: "4:00 PM",
      type: "keyless",
      doorCode: "Sent in your booking messages before check-in.",
      directions:
        "While you're staying with us: turn into Notch Estates on Notch Lane. Your home is 289 Notch Lane, Unit 6 — a first-floor condo with no stairs into the unit. Look for building/unit signage for #6.",
      parking:
        "Park in the spaces near Unit 6 / 289 Notch Lane. Please don't block neighboring driveways, walkways, or dumpster access.",
      accessNote:
        "We have keyless entry. Your door code will be sent in your booking messages before check-in. It works from 4:00 PM on arrival day until 10:00 AM checkout.",
    },

    wifi: { network: "MyAltice 34f945", password: "3259-lavender-11" },

    appliances: {
      coffeeMaker: {
        type: "Black & Decker drip coffee pot",
        instructions:
          "While you're staying with us, the Black & Decker drip coffee pot is on the kitchen counter, and coffee grounds, sugar, and filters are next to it.",
      },
      hvac: {
        type: "Ecobee Smart Thermostat",
        instructions:
          "Ecobee smart thermostat in the living area. Set between 68–72°F for comfort and efficiency. Please don't switch the system to extreme temps or hold modes overnight.",
        youtube: "https://www.youtube.com/watch?v=i3fdeYQORFM",
      },
      tv: {
        type: "Smart TV",
        streaming: ["Netflix", "Hulu", "Disney+", "Prime Video"],
      },
      washer: {
        instructions:
          "Coin-operated laundry is available near the main pool (same Notch Estates facility as our other condos). A starter supply of detergent pods is in the unit when stocked.",
        youtube: "https://www.youtube.com/watch?v=IlJQi1S0NRI",
      },
      stove:
        "Full kitchen with stove/oven, microwave, refrigerator, freezer, toaster, kettle, cookware, dishes, and silverware.",
    },

    amenities: [
      ...COMMON.commonAmenities,
      "First-floor — no stairs into the unit",
      "Fresh remodel",
      "Full kitchen",
      "Ecobee smart thermostat",
      "Smart TV",
      "Outdoor community pool",
      "On-site fishing lake",
      "Private entrance",
    ],
    // Occupancy and smoking copy updated 2026-11-19 (Brian, Airbnb no-fines house rules). Keep in sync with public/kiosk.html (scotts-unit).
    houseRulesIntro: [
      "BY BOOKING THIS PROPERTY YOU AGREE TO ABIDE BY THE HOUSE RULES. Max 6 guests including children (HOA limit).",
    ],
    houseRules: [
      "1. CHECK-OUT is 10AM. CHECK-IN is 4PM.",
      "2. VISITORS - People other than those in the Guest party set forth in the reservation may not stay overnight in the property. Any other person in the property is the sole responsibility of Guest.",
      "3. QUIET HOURS – NOTCH ESTATES HOA Quiet Hours are 10PM-8AM",
      "4. No smoking or vaping inside or on decks, porches or walkways; tobacco only in the parking lot or street; no marijuana. The HOA may fine smoking violations; any HOA fine or extra cleaning may be requested through Airbnb's Resolution Center.",
      "5. PROPERTY - Keep the property and all furnishings in good order",
      "6. APPLIANCES - Only use appliances for their intended uses",
      "7. PETS - Pets or animals of any kind are NOT allowed for nightly rental units per HOA rules.",
      "8. PARKING - On-street parking is readily available. Park at your convenience any of the spots available. Trailer/boat parking is available in the designated area.",
      "9. SEPTIC- DO NOT FLUSH anything other than toilet paper. No feminine products, personal or baby wipes should be flushed at any time. If it is found that feminine products have been flushed and clog the septic system, you will be charged for damages.",
      "10. HOUSEKEEPING - There is no daily housekeeping service. While linens and bath towels are included in the unit and laundered upon Guest departure, daily maid service is not included in the rental rate. We suggest you bring beach towels for the pool.",
      "11. THERMOSTAT (ECOBEE) - Set between 68-72°F for comfort and efficiency.",
      "12. BUNK BEDS - Children under the age of 6 should not use the top bunk. Guests assume any and all risks related to accessing, sleeping in, and otherwise using bunk beds.",
      "13. CABLE TELEVISION AND INTERNET: Cable Television and internet is provided, and service level has been chosen by the owner. No refund of rents shall be given for outages, content, lack of content, speed, access problems, lack of knowledge of use, or personal preferences with regard to Internet service.",
      "14. ROKU AND CABLE - Roku and cable available in the master bedroom and living room.",
      "15. ILLEGAL ACTIVITY - Any illegal activity will be grounds for immediate removal from the property and forfeit any refund and security deposit.",
      "16. FIREARMS: Only legally owned and permitted firearms shall be allowed on the premises according to State and local laws.",
      "17. USE OF PROPERTY: Guests expressly acknowledge and agree that the Agreement is for transient occupancy of the Property, and that Guests do not intend to make the property a residence or household.",
      "18. OWNERSHIP - All of the units are privately owned; the owners are not responsible for any accidents, injuries or illness that occurs while on the premises or its facilities. The Homeowners are not responsible for the loss of personal belongings or valuables of the guest. By accepting this reservation, it is agreed that all guests are expressly assuming the risk of any harm arising from their use of the premises or others whom they invite to use the premise.",
      "19. HOST LIABILITY: The Guest shall hereby indemnify and hold harmless the Host against any and all claims of personal injury or property damage or loss arising from use of the premises regardless of the nature of the accident, injury or loss. Guest expressly recognize that any insurance for property damage or loss which the Host may maintain on the property does not cover the personal property of Guest, and that Guest should purchase their own insurance if such coverage is desired.",
      "20. TERMINATION: Should the Guest violate any of the terms of this agreement, the rental period shall be terminated immediately. The Guests waive all rights to process if they fail to vacate the premises upon termination of the rental period. The Guests shall vacate the premises at the expiration time and date of the agreement.",
    ],
    trash: "Please take your trash to the on-site dumpster.",
    emergency: { hospital: COMMON.hospital, localContact: COMMON.localContact, call911: COMMON.call911 },
    urgentCare: NOTCH_URGENT_CARE,

    videos: [
      { title: "Access Codes & Instructions", url: "https://www.youtube.com/watch?v=2DvVB7xTuNk" },
      { title: "Laundry Room", url: "https://www.youtube.com/watch?v=IlJQi1S0NRI" },
      { title: "Playground", url: "https://www.youtube.com/watch?v=unj-zG9wtdU" },
      { title: "Private Lake Trail", url: "https://www.youtube.com/watch?v=VGmH8k_656A" },
      { title: "Boat & Trailer Parking", url: "https://www.youtube.com/watch?v=nCJsHxMO_Ok" },
    ],
  },

  // ─── SILVER DOLLAR ADVENTURE ESCAPE (189 Notch, Bldg 21, Unit 1) ──
  "silver-dollar-city-adventure-escape": {
    id: "silver-dollar-city-adventure-escape",
    slug: "silver-dollar-city-adventure-escape",
    name: "Silver Dollar Adventure Escape",
    shortName: "Adventure Escape",
    address: "189 Notch Lane, Bldg 21, Unit 1, Branson West, MO 65737",
    guestyListingId: "6ac5359ccf46940012ad0a4e",
    aliases: [
      "klein",
      "sdc adventure escape",
      "sdc-adventure-escape",
      "adventure escape",
      "silver dollar city adventure escape",
      "silver dollar adventure escape",
      "189 notch lane",
    ],
    hostName: COMMON.hostName,
    hostBio: COMMON.hostBio,
    hostPhone: COMMON.hostPhone,
    hostEmail: COMMON.hostEmail,

    checkIn: {
      time: "4:00 PM",
      type: "self",
      doorCode: "",
      directions:
        "189 Notch Lane, Bldg 21, Unit 1, Branson West. Silver Dollar City is about a mile away, roughly 3 minutes by car.",
      parking:
        "Free parking right outside your door. Boat parking is first come, first served.",
      accessNote: `Self check-in. Instructions were emailed before arrival. Your door code opens both the front door and the stairwell door. ${UPSTAIRS_DOWNSTAIRS_DOOR}`,
    },

    // Wi-Fi network and password match the in-unit kiosk.
    wifi: { network: "midwestaf", password: "Nebraska!!" },

    appliances: {
      coffeeMaker: {
        type: "Keurig & Black & Decker drip",
        instructions: "Morning Coffee: Start your day your way! The kitchen has two coffee makers, a Keurig for quick single cups with pods and a Black & Decker drip machine for brewing a full pot. Enjoy! The coffee station is in the kitchen, with a toaster and blender nearby.",
        youtube: "https://youtu.be/LPvmRArY4Qs",
      },
      hvac: {
        type: "Heat & A/C",
        instructions: `${UPSTAIRS_DOWNSTAIRS_DOOR} Before checkout, set the thermostat to 60°F for heat or 75°F for A/C.`,
      },
      tv: {
        type: "TVs and game console in the game zone",
        streaming: [],
      },
      washer: {
        instructions: "Washer and dryer are in the unit.",
        youtube: "https://youtu.be/fZis6dNsSHE",
      },
    },

    amenities: [
      "Game room with an arcade cabinet, foosball, and board games",
      "Bunk room with beanbags, books, and toys",
      "Full kitchen with stainless appliances, dishwasher, coffee station, toaster, and blender",
      "Washer and dryer in the unit",
      "Open living area with a big sectional",
      "Desk",
      "High chair and pack 'n play",
      "Covered front patio and a deck with outdoor dining",
      "Free parking outside the door",
      "Catch-and-release fishing pond",
      "Walking trails, playground, and basketball court",
      "Community pools are seasonal and closed for the season",
    ],
    houseRulesIntro: [
      "Welcome to Silver Dollar Adventure Escape — a 4-bedroom, 4-bath townhouse that sleeps 14. Silver Dollar City is about a mile away, roughly 3 minutes by car.",
    ],
    houseRules: [
      "Up to 14 guests. No unregistered guests.",
      "No pets.",
      "No smoking, vaping, or marijuana.",
      "No parties or events.",
      "Quiet hours: 10 PM – 8 AM.",
      "The fireplace is decorative only.",
      "Please keep stairwell doors closed — we run dual heating and cooling, so an open door wastes both.",
      "Two exterior cameras, one at the front and one at the back. None inside.",
      "Charcoal grill outside only. Bring your own charcoal.",
    ],
    trash: "Please take your trash to the on-site dumpster.",
    emergency: { hospital: COMMON.hospital, localContact: COMMON.localContact, call911: COMMON.call911 },
    urgentCare: NOTCH_URGENT_CARE,

    videos: [
      { title: "Coffee Makers (Keurig & Black & Decker)", url: "https://youtu.be/LPvmRArY4Qs" },
      { title: "Microwave", url: "https://youtu.be/9LSLin-DBU4" },
      { title: "Glass-Top Range", url: "https://youtu.be/kvYy4XFpz0s" },
      { title: "Dishwasher", url: "https://youtu.be/dVR1ssnmWco" },
      { title: "Washer & Dryer", url: "https://youtu.be/fZis6dNsSHE" },
      { title: "Roku TV", url: "https://youtu.be/cSPPDr33s3E" },
      { title: "Playground", url: "https://www.youtube.com/watch?v=unj-zG9wtdU" },
      { title: "Private Lake Trail", url: "https://www.youtube.com/watch?v=VGmH8k_656A" },
      { title: "Boat & Trailer Parking", url: "https://www.youtube.com/watch?v=nCJsHxMO_Ok" },
    ],
  },
  // ─── SILVER DOLLAR SUITE (189 Notch Ln, Bldg 21, Unit 1 · TOP FLOOR ONLY) ──
  // Copied from Silver Dollar Adventure Escape (Nov 11, 2026, per Brian) and adapted for the
  // top floor only: 2BR/2BA, king + queen, sleeps 4, no lower-level rooms. Suite-only bookings
  // get the front-door code only (ACCESS-CODE-RULE-2026-11-09). Public page: no access codes,
  // no Wi-Fi password and no door-code explanation; those go in private arrival messages.
  "silver-dollar-suite": {
    id: "silver-dollar-suite",
    slug: "silver-dollar-suite",
    name: "Silver Dollar Suite",
    shortName: "Silver Dollar Suite",
    address: "189 Notch Ln, Building 21, Unit 1, Branson West, MO 65737",
    guestyListingId: "6aea02aaf9dffe005a3939fc",
    aliases: ["silver dollar suite", "silver-dollar-suite"],
    hostName: COMMON.hostName,
    hostBio: COMMON.hostBio,
    hostPhone: COMMON.hostPhone,
    hostEmail: COMMON.hostEmail,

    checkIn: {
      time: "4:00 PM",
      type: "self",
      doorCode: "",
      directions:
        "189 Notch Lane, Bldg 21, Unit 1, Branson West. Silver Dollar Suite is the top floor, with its own private, no-step entrance next to your carport. Silver Dollar City is about a mile away, roughly 3 minutes by car.",
      parking:
        "Park in your own carport. Boat parking is first come, first served.",
      accessNote: `Self check-in. Instructions were emailed before arrival. ${SUITE_FRONT_DOOR} ${STAIRWELL_DOORS_CLOSED}`,
    },

    // No network name or password in this guidebook. Details stay in the pre-arrival email.
    wifi: { network: "", password: "" },

    appliances: {
      coffeeMaker: {
        type: "Keurig & Black & Decker drip",
        instructions: "Morning Coffee: Start your day your way! The kitchen has two coffee makers, a Keurig for quick single cups with pods and a Black & Decker drip machine for brewing a full pot. Enjoy! The coffee station is in the kitchen, with a toaster and blender nearby.",
        youtube: "https://youtu.be/LPvmRArY4Qs",
      },
      hvac: {
        type: "Heat & A/C",
        instructions: `${STAIRWELL_DOORS_CLOSED} Before checkout, set the thermostat to 60°F for heat or 75°F for A/C.`,
      },
      tv: {
        type: "Roku TV",
        streaming: [],
      },
      washer: {
        instructions: "Washer and dryer are in the unit.",
        youtube: "https://youtu.be/fZis6dNsSHE",
      },
    },

    amenities: [
      "Top floor only: 2 bedrooms, 2 bathrooms, sleeps 4",
      "Bedroom 1: king bed · Bedroom 2: queen bed",
      "Full kitchen with stainless appliances, dishwasher, coffee station, toaster, and blender",
      "Washer and dryer in the unit",
      "Open living area with a big sectional",
      "Desk",
      "High chair and pack 'n play",
      "Board games, children's books, and toys",
      "Covered front patio and a deck with outdoor dining",
      "Private, no-step entrance and your own carport",
      "Catch-and-release fishing pond",
      "Walking trails, playground, and basketball court",
      "Community pools are seasonal and closed for the season",
    ],
    houseRulesIntro: [
      "Welcome to Silver Dollar Suite — the top floor of 189 Notch Lane: 2 bedrooms, 2 baths, sleeps 4. Silver Dollar City is about a mile away, roughly 3 minutes by car.",
      "Your stay is for the top-floor Suite only. The game room, bunk room, and lower-level bedrooms and bathrooms are not part of this booking.",
    ],
    houseRules: [
      "Up to 4 guests. No unregistered guests.",
      "No pets.",
      "No smoking, vaping, or marijuana.",
      "No parties or events.",
      "Quiet hours: 10 PM – 8 AM.",
      "The fireplace is decorative only.",
      "Please keep stairwell doors closed — we run dual heating and cooling, so an open door wastes both.",
      "Two exterior cameras, one at the front and one at the back. None inside.",
      "Charcoal grill outside only. Bring your own charcoal.",
    ],
    trash: "Please take your trash to the on-site dumpster.",
    emergency: { hospital: COMMON.hospital, localContact: COMMON.localContact, call911: COMMON.call911 },
    urgentCare: NOTCH_URGENT_CARE,

    videos: [
      { title: "Coffee Makers (Keurig & Black & Decker)", url: "https://youtu.be/LPvmRArY4Qs" },
      { title: "Microwave", url: "https://youtu.be/9LSLin-DBU4" },
      { title: "Glass-Top Range", url: "https://youtu.be/kvYy4XFpz0s" },
      { title: "Dishwasher", url: "https://youtu.be/dVR1ssnmWco" },
      { title: "Washer & Dryer", url: "https://youtu.be/fZis6dNsSHE" },
      { title: "Roku TV", url: "https://youtu.be/cSPPDr33s3E" },
      { title: "Playground", url: "https://www.youtube.com/watch?v=unj-zG9wtdU" },
      { title: "Private Lake Trail", url: "https://www.youtube.com/watch?v=VGmH8k_656A" },
      { title: "Boat & Trailer Parking", url: "https://www.youtube.com/watch?v=nCJsHxMO_Ok" },
    ],
  },

  // ─── THE WHISTLE STOP AT NOTCH (321 Notch Ln, Bldg 18, Unit 3) ──
  // Starter guest guide. No network name, password, or door code in this file.
  // Contact is the booking conversation. Brian will fill in the rest later.
  "the-whistle-stop": {
    id: "the-whistle-stop",
    slug: "the-whistle-stop",
    name: "The Whistle Stop at Notch",
    shortName: "Whistle Stop",
    address: "321 Notch Lane, Building 18, Unit 3, Branson West, MO 65737",
    guestyListingId: "6b03056bac3f0e0013080487",
    aliases: [
      "whistle-stop",
      "whistlestop",
      "WhistleStop",
      "The Whistle Stop",
      "Whistle Stop",
      "the whistle stop at notch",
    ],
    hostName: "Brian & Chantel",
    hostBio:
      "While you're staying with us at The Whistle Stop at Notch, message us right here in your booking conversation if you need anything.",
    hostPhone: "",
    hostEmail: "",

    checkIn: {
      time: "4:00 PM",
      type: "keyless",
      doorCode: "Sent in your booking messages before check-in.",
      directions: "321 Notch Lane, Building 18, Unit 3, Branson West, MO 65737.",
      parking: "Message us in your booking conversation if you need help with parking.",
      accessNote:
        "We have keyless entry. Your door code is sent in your booking messages before check-in, and it activates at 4:00 PM on check-in day.",
    },

    wifi: { network: "", password: "" },

    appliances: {
      coffeeMaker: { type: "" },
      hvac: { type: "" },
      tv: { type: "", streaming: [] },
      washer: {
        instructions: "Washer and dryer are in the unit.",
      },
      dishwasher: "The condo has a full kitchen with a dishwasher.",
    },

    amenities: [
      "2 bedrooms, 2 bathrooms, sleeps 6",
      "King bed",
      "Queen plus two twins",
      "Dishwasher",
      "No fireplace",
      "No garage",
      "Seasonal community pool (May–September)",
      "Catch-and-release fishing pond",
      "Playground",
    ],
    houseRulesIntro: [
      "Children and infants are welcome. This is a family condo, not an adults-only stay.",
      "While you're staying with us, please respect the neighbors. Notch Estates is a quiet community, and it is home to many people.",
    ],
    houseRules: [
      "Check-in is 4:00 PM. Checkout is 10:00 AM.",
      "No pets.",
      "No smoking, marijuana, or vaping inside the condo or on decks. Tobacco and vaping are permitted in the parking lot and street only, per HOA rules.",
      "No parties or events.",
      "Quiet hours: 10 PM – 8 AM (Notch Estates HOA).",
      "Please take your trash to the on-site dumpster.",
      "No unregistered guests.",
      "No rearranging furniture.",
      "No illegal substances.",
      "Towels stay in the condo.",
      "Accidents happen. Please let us know right away if something breaks. Minor issues are usually no charge. For larger issues, we'll agree on cost before you leave.",
    ],
    trash: "Please take your trash to the on-site dumpster.",
    emergency: {
      hospital: "Cox Medical Center Branson — 525 Branson Landing Blvd, Branson, MO",
      localContact: "Message us right here in your booking conversation.",
      call911:
        "Call 911 for life-threatening emergencies. For non-emergency police: Stone County Sheriff (417) 357-6116.",
    },
    urgentCare: NOTCH_URGENT_CARE,

    videos: [
      { title: "Playground", url: "https://www.youtube.com/watch?v=unj-zG9wtdU" },
      { title: "Private Lake Trail", url: "https://www.youtube.com/watch?v=VGmH8k_656A" },
    ],
  },
};

export function getGuidebook(slug: string): PropertyGuidebook | undefined {
  // Try slug match first, then name match for Guesty listing names
  const lower = slug.toLowerCase().trim();
  return guidebooks[slug] || Object.values(guidebooks).find(gb => gb.name.toLowerCase() === lower || gb.shortName.toLowerCase() === lower || (gb.aliases || []).some(a => a.toLowerCase() === lower));
}

export function getGuidebookByName(name: string): PropertyGuidebook | undefined {
  const lower = name.toLowerCase().trim();
  return Object.values(guidebooks).find(gb => gb.name.toLowerCase() === lower || gb.shortName.toLowerCase() === lower);
}

export function getAllGuidebookSlugs(): string[] {
  return Object.keys(guidebooks);
}
