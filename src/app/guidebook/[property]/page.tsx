"use client";

import { useState, useEffect, useRef } from "react";
import { normalizeStayDate, stayMode, doorWindow, stayDateLabel, isIsoDate, type StayDate, type DoorState } from "@/lib/stay-window";
import dynamic from "next/dynamic";
import { getGuidebook, SEASONS, UPSTAIRS_DOWNSTAIRS_DOOR, SUITE_FRONT_DOOR, STAIRWELL_DOORS_CLOSED, ROKU_GUEST_MODE_OTHER, ADVENTURE_ESCAPE_TOWEL_LOCATION, type PropertyGuidebook, type SeasonalTheme } from "@/data/guidebooks";
import { publishedTowelLocation, towelLocationCardHtml } from "@/data/towel-location";
import { STREAMING_HELP_HTML, STREAMING_HELP_SUBTITLE, STREAMING_HELP_TITLE } from "@/data/streaming";
import type { WeatherPayload } from "@/lib/weather";
import FishingMagazine from "@/components/FishingMagazine";
import ShowsMagazine from "@/components/ShowsMagazine";
import GuidebookGate, { type StayInfo } from "@/components/GuidebookGate";
import { isGateSlug } from "@/lib/guidebook-gate-core";

const GuideMap = dynamic(() => import("@/app/map/GuideMap"), { ssr: false });

const season = (): SeasonalTheme => {
  const now = new Date();
  const md = `${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  return SEASONS.find(s => s.endDate >= md && s.startDate <= md) || SEASONS[0];
};

const T = season();
const S = (light = '', dark = '') => ({ backgroundColor: T.primaryColor, backgroundImage: T.gradient, ...(light ? { color: light } : {}), ...(dark ? { color: dark } : {}) });

type HomeChip = { e: string; t: string; d: string; l: string };

function clipLabel(s: string, n = 30) {
  const t = (s || '').trim();
  return t.length > n ? t.slice(0, n - 1) + '…' : t;
}

/** Home 2×2 — season window + live report JSON. Never a hardcoded ended festival. */
function homeHighlights(theme: SeasonalTheme, showsData: any, attractionsData: any, golfData: any): HomeChip[] {
  const chips: HomeChip[] = [{
    e: theme.emoji,
    t: clipLabel(theme.featuredEvent.replace(/^\S+\s/, ''), 32),
    d: theme.sdcEvent,
    l: theme.featuredLink,
  }];
  const shows = Array.isArray(showsData?.shows) ? showsData.shows : [];
  const evening = shows.find((s: any) => typeof s?.sortMinutes === 'number' && s.sortMinutes >= 1020) || shows[0];
  if (evening?.name) {
    chips.push({
      e: evening.icon || '🎭',
      t: clipLabel(evening.name, 30),
      d: [evening.time, evening.venue].filter(Boolean).join(' · ') || 'Today',
      l: evening.url || 'https://www.bransonshows.com/showByDate.cfm',
    });
  }
  const attrs = Array.isArray(attractionsData?.attractions) ? attractionsData.attractions : [];
  const attr = attrs.find((a: any) => a?.name && !/silver dollar city/i.test(a.name));
  if (attr?.name) {
    chips.push({
      e: '🎢',
      t: clipLabel(attr.name, 30),
      d: clipLabel(String(attr.tag || 'Adventure'), 24),
      l: attr.url || 'https://www.silverdollarcity.com/',
    });
  }
  const courses = Array.isArray(golfData?.courses) ? golfData.courses : [];
  const course = courses.find((c: any) => c?.featured) || courses[0];
  if (course?.name) {
    chips.push({
      e: '⛳',
      t: clipLabel(String(course.name).split('—')[0], 30),
      d: course.tag || course.drive || 'Golf nearby',
      l: course.url || 'https://bigcedar.com/golf/',
    });
  }
  return chips.slice(0, 4);
}

const GATE_KEY = (slug: string) => `svs_gb_gate_v1:${slug}`;
const GATE_TTL_MS = 60 * 86400_000; // remember a submit or skip on this device for 60 days

export default function GuidebookPage({ params, searchParams: spPromise }: {
  params: Promise<{ property: string }>;
  searchParams: Promise<{ code?: string; name?: string; conf?: string; confirmation?: string; checkin?: string; checkout?: string; checkintime?: string; listing?: string; from?: string; unit?: string }>;
}) {
  const [prop, setProp] = useState<PropertyGuidebook | null>(null);
  const [tab, setTab] = useState('home');
  const [mode, setMode] = useState<'guest'|'branson'>('branson');
  // Pilot units (Rustic, Woodland): the unit-specific stay info (stay card, door code, address, Wi-Fi,
  // house manual) stays locked until the visitor submits the inline form. All public Branson content is open.
  const [gateState, setGateState] = useState<'checking' | 'form' | 'collapsed' | 'thanks' | 'unlocked'>('checking');
  const [stay, setStay] = useState<StayInfo | null>(null);
  const [fromAirbnb, setFromAirbnb] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [checkin, setCheckin] = useState<StayDate | null>(null);
  const [checkout, setCheckout] = useState<StayDate | null>(null);
  const [checkinTime, setCheckinTime] = useState('');
  const [fromKiosk, setFromKiosk] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [fishingData, setFishingData] = useState<any>(null);
  const [showsData, setShowsData] = useState<any>(null);
  const [golfData, setGolfData] = useState<any>(null);
  const [diningData, setDiningData] = useState<any>(null);
  const [attractionsData, setAttractionsData] = useState<any>(null);
  const [weather, setWeather] = useState<WeatherPayload | null>(null);

  useEffect(() => {
    (async () => {
      const p = await params;
      const sp = await spPromise;
      // Accept both slug and Guesty listing name (decode URI encoding first)
      const raw = decodeURIComponent(p.property);
      const gb = getGuidebook(raw);
      if (!gb) return;
      setProp(gb);
      // Door codes are never read from the URL (links sent earlier may still carry ?code=).
      if (sp.name && !isGateSlug(gb.slug)) setGuestName(sp.name);
      if (sp.from === 'airbnb') setFromAirbnb(true);
      // Dates: raw YYYY-MM-DD (original), Guesty text ("Oct 20th, 2026"), or junk kept verbatim.
      const ci = normalizeStayDate(sp.checkin);
      const co = normalizeStayDate(sp.checkout);
      setCheckin(ci);
      setCheckout(co);
      if (sp.checkintime) setCheckinTime(sp.checkintime);
      if (sp.from === 'kiosk') setFromKiosk(true);
      // Auto-detect mode based on checkout date
      // City guidebook is the base. Property house-manual only while booked.
      setMode(stayMode(ci, co, Date.now()));
      // No usable dates but a door code / confirmation: look up the real stay
      // from Guesty. Any miss, error or timeout keeps the behavior set above.
      const usable = (d: StayDate | null) => !!d && d.source !== 'raw';
      const conf = sp.conf || sp.confirmation || '';
      if (!(usable(ci) && usable(co)) && (conf || sp.name)) {
        void (async () => {
          try {
            const q = new URLSearchParams({ property: gb.slug });
            if (sp.name) q.set('name', sp.name);
            if (conf) q.set('conf', conf);
            const ctl = new AbortController();
            const timer = setTimeout(() => ctl.abort(), 8000);
            const r = await fetch(`/api/guidebook-stay?${q}`, { cache: 'no-store', signal: ctl.signal });
            clearTimeout(timer);
            if (!r.ok) return;
            const d = await r.json();
            if (!d?.ok || !isIsoDate(d.checkin) || !isIsoDate(d.checkout) || d.checkout <= d.checkin) return;
            // A date already in the link must agree with the lookup, or we ignore it.
            if (usable(ci) && ci!.value !== d.checkin) return;
            if (usable(co) && co!.value !== d.checkout) return;
            const lci: StayDate = { value: d.checkin, source: 'lookup' };
            const lco: StayDate = { value: d.checkout, source: 'lookup' };
            setCheckin(lci);
            setCheckout(lco);
            setMode(stayMode(lci, lco, Date.now()));
          } catch { /* keep current behavior */ }
        })();
      }
      // Whistle Stop cover is a local photo shown at its real ratio. Do not pull
      // listing photos into the cropped strip for this slug.
      if (gb.guestyListingId && gb.id !== "the-whistle-stop") {
        try {
          const res = await fetch(`/api/photos?listingId=${gb.guestyListingId}`);
          const data = await res.json();
          if (data.ok && data.photos) {
            setPhotos(data.photos.map((p: {url:string}) => p.url).slice(0, 8));
          }
        } catch { /* silent */ }
      }
      // Fetch live data for all tabs
      try { const r=await fetch('/api/fishing-report');const d=await r.json();if(d.ok)setFishingData(d); } catch {}
      try { const r=await fetch('/api/shows');const d=await r.json();if(d.ok)setShowsData(d); } catch {}
      try { const r=await fetch('/api/golf');const d=await r.json();if(d.ok)setGolfData(d); } catch {}
      try { const r=await fetch('/api/dining');const d=await r.json();if(d.ok)setDiningData(d); } catch {}
      try { const r=await fetch('/api/attractions');const d=await r.json();if(d.ok)setAttractionsData(d); } catch {}
      try { const r=await fetch('/api/weather');const d=await r.json();if(d.ok)setWeather(d as WeatherPayload); } catch {}
    })();
  }, [params, spPromise]);

  const gatedUnit = !!prop && isGateSlug(prop.slug) && !fromKiosk;
  const applyStay = (st: StayInfo) => {
    setStay(st);
    setGuestName(st.firstName);
    const lci: StayDate = { value: st.ci, source: 'lookup' };
    const lco: StayDate = { value: st.co, source: 'lookup' };
    setCheckin(lci);
    setCheckout(lco);
    setMode(stayMode(lci, lco, Date.now()));
    setGateState('unlocked');
  };
  useEffect(() => {
    if (!prop || !isGateSlug(prop.slug) || fromKiosk) return;
    const slug = prop.slug;
    (async () => {
      let how = '';
      try {
        const v = JSON.parse(localStorage.getItem(GATE_KEY(slug)) || 'null');
        if (v && typeof v.at === 'number' && Date.now() - v.at < GATE_TTL_MS) how = String(v.how || '');
      } catch { /* private mode: ask again */ }
      if (how === 'skipped') { setGateState('collapsed'); return; }
      if (how === 'submitted') {
        try {
          const r = await fetch('/api/guidebook-gate/stay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug }), cache: 'no-store' });
          const d = r.ok ? await r.json() : null;
          if (d?.stay) { applyStay(d.stay as StayInfo); return; }
        } catch { /* fall through */ }
        setGateState('thanks');
        return;
      }
      setGateState('form');
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prop, fromKiosk]);

  // Handle browser back button for tab navigation
  useEffect(() => {
    const handler = (e: PopStateEvent) => {
      const prev = (e.state as {tab?:string})?.tab;
      if (prev) setTab(prev);
    };
    window.addEventListener('popstate', handler);
    return () => window.removeEventListener('popstate', handler);
  }, []);

  useEffect(() => {
    if (mode === 'branson' && tab === 'guide') setTab('home');
  }, [mode, tab]);

  if (!prop) return <div className="min-h-screen bg-sky-50 flex items-center justify-center"><p className="text-sky-700">Loading...</p></div>;

  const T = season();
  // Silver Dollar Suite (top floor only): only shows confirmed, secret-free content.
  const isSuite = prop && prop.id === 'silver-dollar-suite';
  const isNotch = prop && prop.id !== 'branson-family-haven' && !isSuite;
  const isPenthouse = prop && prop.id === 'the-penthouse';
  const isRustic = prop && prop.id === 'rustic-ozark-retreat';
  const isDouble = prop && prop.id === 'double-condo';
  const isHaven = prop && prop.id === 'branson-family-haven';
  const isWoodland = prop && prop.id === 'woodland-retreat';
  const isKlein = prop && prop.id === 'silver-dollar-city-adventure-escape';
  const isWhistle = prop && prop.id === 'the-whistle-stop';
  // Silver Dollar Suite uses Adventure Escape's guidebook, adapted for the top floor only.
  const isSDC = isKlein || isSuite;
  const today = new Date();
  // ── Time-gated door code (all properties) ──────
  const win = doorWindow(checkin, checkout, checkinTime, today.getTime());
  const doorState: DoorState = win.state;
  const locked = gatedUnit && gateState !== 'unlocked';
  // Door code only ever comes from the verified stay (server, inside the stay window); never from the URL or storage.
  let doorDisplay = (gatedUnit && stay?.state === 'ready' && stay.code) ? stay.code : prop.checkIn.doorCode;
  let checkinLabel = '';
  let doorNote = '';
  if (doorState === 'before') {
    doorDisplay = 'Available at check-in';
    checkinLabel = stayDateLabel(checkin, win.ciDate);
  } else if (doorState === 'early') {
    doorNote = 'Not active until ' + win.ciTime;
    checkinLabel = stayDateLabel(checkin, win.ciDate);
  } else if (doorState === 'after') {
    doorDisplay = 'Stay ended';
  }
  const doorBg = doorState === 'ready'
    ? { background: 'linear-gradient(135deg,#0ea5e9,#0284c7)' }
    : doorState === 'early'
      ? { background: 'linear-gradient(135deg,#fbbf24,#f59e0b)' }
      : doorState === 'before'
        ? { background: 'linear-gradient(135deg,#93c5fd,#60a5fa)' }
        : { background: 'linear-gradient(135deg,#d1d5db,#9ca3af)' };
  const doorTag = doorState === 'ready' ? '✦ Ready'
    : doorState === 'early' ? '⏳ Waiting'
    : doorState === 'before' ? '🕐 Upcoming' : '🏁 Ended';
  const isActive = doorState === 'ready' || doorState === 'early';
  const wifiVisible = isActive ? prop.wifi.network : 'Available at check-in';
  const wifiNote = isActive ? '' : '🔒';
  const hasWifiCreds = !!(prop.wifi.network || prop.wifi.password);
  const todayFormatted = today.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const todayWx = weather?.days?.[0];
  const upcomingWx = (weather?.days || []).slice(1, 3);
  const styles = {
    bar: { background: T.gradient },
    tabActive: { color: T.accentColor },
    tabBar: { background: '#0c4a6e' },
  };

  const tabBtn = (id: string, svg: string, label: string) => (
    <button key={id} onClick={() => { setTab(id); contentRef.current?.scrollTo(0,0); window.history.pushState({tab:id}, '', ''); }}
      className={`flex-shrink-0 w-16 flex flex-col items-center justify-center gap-1 border-none font-inherit cursor-pointer transition-colors`}
      style={{ color: tab === id ? T.accentColor : '#8b7355', fontFamily: 'inherit' }}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">{svg.includes('<') ? <g dangerouslySetInnerHTML={{ __html: svg }} /> : <path d={svg} />}</svg>
      <span className="text-[9px] font-semibold tracking-wider whitespace-nowrap">{label}</span>
    </button>
  );

  const sectionTitle = (emoji: string, text: string) => (
    <h2 className="font-serif text-lg text-sky-900 px-3.5 pt-4 pb-2" style={{ fontFamily: "'DM Serif Display', serif" }}>
      <span className="mr-1">{emoji}</span>{text}
    </h2>
  );

  const card = (icon: string, title: string, meta: string, tag?: [string, string], desc?: string) => (
    <div className="bg-white rounded-lg px-3.5 py-3 mx-3.5 mb-1 border border-sky-100">
      <div className="flex items-center gap-2">
        <span className="text-2xl flex-shrink-0">{icon}</span>
        <div className="flex-1">
          <div className="text-[13px] font-bold text-sky-900">{title}</div>
          <div className="text-[11px] text-sky-200 mt-0.5">{meta}</div>
        </div>
        {tag && <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded whitespace-nowrap flex-shrink-0 ${tag[0] === 'r' ? 'bg-teal-50 text-teal-800' : tag[0] === 'b' ? 'bg-blue-50 text-blue-800' : tag[0] === 'g' ? 'bg-green-50 text-green-800' : 'bg-sky-100 text-sky-700'}`}>{tag[1]}</span>}
      </div>
      {desc && <div className="text-[11px] text-sky-700 mt-1.5 ml-9 leading-relaxed">{desc}</div>}
    </div>
  );

  const linkCard = (href: string, icon: string, title: string, meta: string, tag?: [string, string], desc?: string) => (
    <a href={href} target="_blank" rel="noopener" className="block bg-white rounded-lg px-3.5 py-3 mx-3.5 mb-1 border border-sky-100 hover:shadow-sm transition-shadow no-underline text-inherit">
      <div className="flex items-center gap-2">
        <span className="text-2xl flex-shrink-0">{icon}</span>
        <div className="flex-1">
          <div className="text-[13px] font-bold text-sky-900">{title}</div>
          <div className="text-[11px] text-sky-700 mt-0.5">{meta}</div>
        </div>
        {tag && <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded whitespace-nowrap flex-shrink-0 ${tag[0] === 'r' ? 'bg-red-50 text-red-800' : tag[0] === 'b' ? 'bg-blue-50 text-blue-800' : tag[0] === 'g' ? 'bg-green-50 text-green-800' : tag[0] === 'p' ? 'bg-purple-50 text-purple-800' : 'bg-teal-50 text-teal-800'}`}>{tag[1]}</span>}
      </div>
      {desc && <div className="text-[11px] text-sky-700 mt-1.5 ml-9 leading-relaxed">{desc}</div>}
    </a>
  );

  const guideItem = (iconBg: string, icon: string, title: string, desc: string, body?: string, startOpen = false) => (
    <div className="bg-white rounded-lg mb-1 border border-sky-100 overflow-hidden">
      <details className="group" {...(startOpen ? { open: true } : {})}>
        <summary className="flex items-center gap-2 px-3.5 py-3 cursor-pointer list-none">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-base flex-shrink-0" style={{ background: iconBg }}>{icon}</div>
          <div className="flex-1">
            <div className="text-[13px] font-bold text-sky-900">{title}</div>
            <div className="text-[11px] text-sky-700 mt-0.5">{desc}</div>
          </div>
          <span className="text-sky-200 text-sm transition-transform group-open:rotate-90">›</span>
        </summary>
        {body && <div className="px-3 pb-2.5 ml-9 text-[12px] text-sky-700 leading-relaxed border-t border-stone-50 pt-2"><div dangerouslySetInnerHTML={{ __html: body }} /></div>}
      </details>
    </div>
  );

  const towel = publishedTowelLocation(prop.id);
  const towelCard = towel
    ? guideItem("#dbeafe", "🛁", "Towel location", "Where to find towels", towelLocationCardHtml(towel))
    : null;

  const btn = (href: string, label: string, style: string) => (
    <a href={href} target="_blank" rel="noopener" className={`text-[11px] font-semibold px-3 py-1.5 rounded-md no-underline inline-block ${style}`}>{label}</a>
  );

  const backToTablet = () => {
    try {
      const fully = (window as unknown as { fully?: { loadStartUrl?: () => void } }).fully;
      if (fully?.loadStartUrl) {
        fully.loadStartUrl();
        return;
      }
    } catch { /* browser */ }
    const unit = prop?.slug || '';
    window.location.href = unit ? `/kiosk.html?unit=${encodeURIComponent(unit)}` : '/kiosk.html';
  };

  const showCard = gatedUnit && gateState !== 'checking' && (mode === 'guest' || !checkout);
  const rememberGate = (how: 'submitted' | 'skipped') => {
    try { localStorage.setItem(GATE_KEY(prop.slug), JSON.stringify({ at: Date.now(), how })); } catch { /* ignore */ }
  };
  const lnk = 'underline text-sky-800 bg-transparent border-0 cursor-pointer p-0 text-[12.5px]';
  const renderStayCard = () => {
    if (gateState === 'form') {
      const lciOk = checkin && checkin.source !== 'raw' && isIsoDate(checkin.value);
      const lcoOk = checkout && checkout.source !== 'raw' && isIsoDate(checkout.value);
      return (
        <GuidebookGate
          slug={prop.slug}
          checkin={lciOk && lcoOk ? checkin!.value : ''}
          checkout={lciOk && lcoOk ? checkout!.value : ''}
          airbnbHint={fromAirbnb}
          onSkip={() => { rememberGate('skipped'); setGateState('collapsed'); }}
          onSubmitted={(st) => { rememberGate('submitted'); if (st) applyStay(st); else setGateState('thanks'); window.scrollTo?.(0, 0); }}
        />
      );
    }
    if (gateState === 'collapsed') {
      return (
        <div className="mx-3.5 mt-[-10px] relative z-10 rounded-xl bg-white border border-sky-200 shadow-md px-3.5 py-2.5 flex items-center gap-2">
          <span className="text-lg">🔑</span>
          <span className="text-[12.5px] text-slate-700 flex-1">Your door code and stay details are in your booking messages.</span>
          <button type="button" className={lnk} onClick={() => setGateState('form')}>Unlock here</button>
        </div>
      );
    }
    if (gateState === 'thanks') {
      return (
        <div className="mx-3.5 mt-[-10px] relative z-10 rounded-2xl bg-white border border-sky-200 shadow-lg p-4">
          <div className="text-[15px] font-extrabold text-sky-950">Thanks! We&apos;ve got your details.</div>
          <p className="text-[13px] text-slate-700 mt-1.5 mb-2 leading-snug">
            We couldn&apos;t match this page to your booking yet, so your door code and check-in details are in your booking messages. The rest of this guidebook is yours to keep.
          </p>
          <button type="button" className={lnk} onClick={() => setGateState('form')}>Enter different details</button>
        </div>
      );
    }
    if (gateState === 'unlocked' && stay) {
      const label = stayDateLabel({ value: stay.ci, source: 'lookup' }, 0) + ' → ' + stayDateLabel({ value: stay.co, source: 'lookup' }, 0);
      const channel = stay.airbnb ? 'Your door code is also in your Airbnb messages.' : 'Also sent in your booking messages before check-in.';
      let big = '';
      let small = '';
      if (stay.state === 'ready' && stay.code) { big = stay.code; if (doorState === 'early') small = 'Not active until ' + win.ciTime; }
      else if (stay.state === 'before') small = 'Your code will appear here on check-in day';
      else if (stay.state === 'after') small = 'Stay ended';
      else small = stay.airbnb ? 'Your door code is in your Airbnb messages.' : prop.checkIn.doorCode;
      return (
        <section aria-label="Your stay" className="mx-3.5 mt-[-10px] relative z-10 rounded-2xl bg-white border border-sky-200 shadow-lg p-4">
          <p className="text-[13.5px] text-slate-800 mt-0 mb-3 leading-snug">
            <strong>Welcome, {stay.firstName}!</strong>{' '}Your stay info is below. Save this guidebook to your home screen. It updates every morning with what&apos;s happening in Branson, and it&apos;s yours to keep long after checkout.
          </p>
          <div className="rounded-xl px-3.5 py-3 mb-3" style={doorBg}>
            <div className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: '#1e3a5f' }}>Your Door Code</div>
            {big ? (
              <div className="font-extrabold tracking-[4px] text-3xl" style={{ color: '#0b2540' }} data-testid="door-code">{big}</div>
            ) : (
              <div className="text-[15px] font-bold mt-0.5" style={{ color: '#1e3a5f' }} data-testid="door-code-note">{small}</div>
            )}
            {big && small && <div className="text-[11px] mt-0.5 font-semibold" style={{ color: '#92400e' }}>⏳ {small}</div>}
            {stay.state !== 'after' && (big || stay.state === 'before') && <div className="text-[11.5px] mt-1" style={{ color: '#1e3a5f' }}>{channel}</div>}
          </div>
          <div className="grid grid-cols-2 gap-2 text-[12.5px]">
            <div className="bg-sky-50 rounded-lg px-3 py-2"><div className="text-[10.5px] uppercase tracking-wide text-sky-700 font-semibold">Your dates</div><div className="font-bold text-sky-950">{label}</div></div>
            <div className="bg-sky-50 rounded-lg px-3 py-2"><div className="text-[10.5px] uppercase tracking-wide text-sky-700 font-semibold">Times</div><div className="font-bold text-sky-950">In {prop.checkIn.time} · Out 10:00 AM</div></div>
          </div>
          <p className="text-[12px] text-slate-600 mt-3 mb-0">Address, Wi‑Fi, parking and your house manual are unlocked below and in the Guide tab.</p>
        </section>
      );
    }
    return null;
  };

  return (
    <div className={`${tab === 'map' ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'} w-full bg-sky-50 flex flex-col max-w-md mx-auto relative`} style={{ fontFamily: "'Plus Jakarta Sans', -apple-system, sans-serif" }}>
      {fromKiosk && (
        <button
          type="button"
          onClick={backToTablet}
          className="sticky top-0 z-30 w-full text-left font-bold text-white px-4 py-3 border-0"
          style={{ background: '#0284c7' }}
        >
          ← Back to tablet
        </button>
      )}
      {/* Notch spacer */}
      {!fromKiosk && <div className="h-[34px]" />}

      {/* Brand Bar */}
      <div className="flex items-center gap-2 px-3.5 pb-2.5 flex-shrink-0" style={{ background: '#0c4a6e', paddingTop: '8px' }}>
        <div className="w-8 h-8 rounded-lg flex items-center justify-center text-[13px] font-extrabold flex-shrink-0" style={{ background: 'linear-gradient(135deg,#0ea5e9,#0284c7)', color: '#ffffff' }}>SV</div>
        <div className="flex-1 text-center">
          <div className="text-base font-bold tracking-wider" style={{ color: '#ffffff' }}>Summers Vacations</div>
          <div className="text-[10px]" style={{ color: '#ffffff' }}>Branson, Missouri</div>
        </div>
        <div className="text-[10px] text-right" style={{ color: '#ffffff' }}>{mode === 'guest' ? todayFormatted : 'Checked out'}</div>
      </div>

      {/* Mode Toggle */}
      <div className="flex gap-2 px-3.5 py-1 flex-shrink-0 justify-center" style={{ background: '#0c4a6e' }}>
        <div className="text-[10px] font-semibold px-3 py-1 rounded-full text-white"
          style={{ background: T.accentColor }}>{mode === 'guest' ? '🏠 Guest Mode' : '🌊 Branson Mode'}</div>
      </div>

      {/* Seasonal Banner */}
      <div className="px-3.5 py-1.5 flex items-center gap-2 flex-shrink-0" style={styles.bar}>
        <span className="text-lg">{T.emoji}</span>
        <span className="text-[12px] font-semibold text-white flex-1">{T.name}</span>
        <a href={T.featuredLink} target="_blank" rel="noopener" className="text-[10px] font-semibold px-2 py-0.5 rounded-full no-underline" style={{ background: T.accentColor, color: '#ffffff' }}>See Event</a>
      </div>

      {/* Content */}
      <div ref={contentRef} className={tab === 'map' ? 'flex-1 min-h-0 overflow-hidden' : 'flex-1 overflow-y-auto scroll-smooth pb-2'} style={{ scrollbarWidth: 'none' }}
        onScroll={(e) => setIsScrolled((e.target as HTMLDivElement).scrollTop > 10)}>

        {/* ═══ HOME ═══ */}
        {tab === 'home' && (
          <>
            {mode === 'guest' ? (
              <>
                <div className="px-4 pt-3 pb-4" style={styles.bar}>
                  <h1 className="font-serif text-2xl" style={{ fontFamily: "'DM Serif Display', serif", color: '#ffffff' }}>
                    {guestName ? `Welcome, ${guestName}!` : `Welcome to ${prop.name}!`} 🤠
                  </h1>
                  <div className="text-[13px] mt-0.5" style={{ color: '#ffffff' }}>{prop.name} • Check-in at {prop.checkIn.time}</div>
                </div>
                {gatedUnit ? null : (isKlein || isSuite) ? (
                <div className="mx-3.5 mt-[-10px] relative z-10 rounded-xl px-3.5 py-3 shadow-lg bg-white border border-sky-100">
                  <div className="text-[12px] font-semibold uppercase tracking-wider text-sky-900">Check-in</div>
                  <div className="text-[13px] font-bold text-sky-900 mt-1">Self check-in. Instructions were emailed before arrival.</div>
                  {isKlein && <p className="text-[12px] text-sky-800 mt-2 mb-0 leading-relaxed">Your door code opens both the front door and the stairwell door.</p>}
                  {isSuite && <p className="text-[12px] text-sky-800 mt-2 mb-0 leading-relaxed">{SUITE_FRONT_DOOR}</p>}
                  <p className="text-[12px] text-sky-800 mt-2 mb-0 leading-relaxed">{isSuite ? STAIRWELL_DOORS_CLOSED : UPSTAIRS_DOWNSTAIRS_DOOR}</p>
                </div>
                ) : (
                <div className="mx-3.5 mt-[-10px] relative z-10 rounded-xl px-3.5 py-3 flex items-center gap-2.5 shadow-lg" style={doorBg}>
                  <div>
                    <div className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: doorState === 'ready' ? '#5c3d1e' : doorState === 'early' ? '#92400e' : doorState === 'before' ? '#1e40af' : '#6b7280' }}>Your Door Code</div>
                    <div className={`font-extrabold tracking-[4px] ${doorState === 'ready' || doorState === 'early' ? 'text-3xl' : 'text-lg'}`} style={{ color: doorState === 'ready' ? '#2c1810' : doorState === 'early' ? '#78350f' : doorState === 'before' ? '#1e3a5f' : '#4b5563' }}>{doorDisplay}</div>
                    {checkinLabel && <div className="text-[11px] mt-0.5" style={{ color: doorState === 'early' ? '#92400e' : doorState === 'before' ? '#1e40af' : '#6b7280' }}>Check-in: {checkinLabel} at 4PM</div>}
                    {doorNote && <div className="text-[10px] mt-0.5 font-semibold" style={{ color: '#b45309' }}>⏳ {doorNote}</div>}
                  </div>
                  <span className="ml-auto text-[11px] font-semibold px-2 py-1 rounded-full whitespace-nowrap"
                    style={doorState === 'ready' ? { background: 'rgba(44,24,16,.15)', color: '#5c3d1e' }
                      : doorState === 'early' ? { background: 'rgba(180,83,9,.15)', color: '#92400e' }
                      : doorState === 'before' ? { background: 'rgba(30,64,175,.15)', color: '#1e40af' }
                      : { background: 'rgba(0,0,0,.08)', color: '#6b7280' }}>{doorTag}</span>
                </div>
                )}
                {isWhistle && (
                  <p className="mx-3.5 mt-2 mb-0 text-[12px] text-sky-900 leading-relaxed">
                    Keyless entry. Your door code is sent in your booking messages before check-in, and it activates at 4:00 PM on check-in day.
                  </p>
                )}
              </>
            ) : (
              <div className="px-4 pt-3 pb-4" style={{ background: 'linear-gradient(135deg,#0c4a6e,#0ea5e9)' }}>
                <h1 className="font-serif text-2xl text-yellow-300" style={{ fontFamily: "'DM Serif Display', serif" }}>Welcome back to Branson! 🎣</h1>
                <div className="text-[13px] mt-0.5 text-white">{T.tagline}</div>
                {isWhistle && <div className="text-[13px] mt-1 text-white">{prop.name}</div>}
              </div>
            )}

            {showCard && renderStayCard()}

            {/* Address — stay only (unit street, not city mode) */}
            {mode === 'guest' && !locked && (
            <a href={`https://maps.google.com/?q=${encodeURIComponent(prop.address)}`} target="_blank" rel="noopener"
              className="block mx-3.5 mt-2 bg-white rounded-lg px-3.5 py-2.5 border border-sky-100 no-underline text-inherit">
              <div className="flex items-center gap-2">
                <span className="text-xl">📍</span>
                <div className="flex-1">
                  <div className="text-[11px] font-semibold text-sky-900">{prop.address}</div>
                  <div className="text-[10px] text-sky-900 mt-0.5">Tap to open in maps</div>
                </div>
                <span className="text-sky-900 text-sm">›</span>
              </div>
            </a>
            )}

            {mode === 'guest' && isWhistle && (
              <div className="mt-2.5 px-3.5">
                <img
                  src="/property-photos/whistle-stop/live-01.jpg"
                  alt="Welcome to the Train Station sign over the bunk beds at The Whistle Stop at Notch"
                  className="w-full h-auto rounded-lg border border-sky-200"
                />
              </div>
            )}

            {/* Photo Gallery — auto-syncs from Guesty */}
            {mode === 'guest' && photos.length > 0 && (
              <div className="mt-2.5 px-3.5">
                <div className="overflow-x-auto flex gap-2 pb-1" style={{ scrollSnapType: 'x mandatory' }}>
                  {photos.map((url, i) => (
                    <img key={i} src={url} alt={`${prop.name} photo ${i+1}`}
                      className="flex-shrink-0 w-[140px] h-[100px] object-cover rounded-lg border border-sky-200"
                      style={{ scrollSnapAlign: 'start' }} />
                  ))}
                </div>
              </div>
            )}

            {/* Weather & Quick Info — live Open-Meteo via /api/weather */}
            <div className="mx-3.5 mt-2.5 bg-white rounded-xl px-3.5 py-3 border border-sky-100 flex items-center gap-2">
              <span className="text-3xl font-bold text-sky-900">{weather ? `${weather.now.temp}°` : '—'}</span>
              <div className="flex-1">
                <div className="text-[12px] font-semibold text-sky-900">Branson, MO</div>
                <div className="text-[11px] text-sky-900">{weather ? `${weather.now.icon} ${weather.now.label}` : 'Forecast…'}</div>
              </div>
              <div className="flex gap-2">
                {upcomingWx.map((d) => (
                  <div key={d.date} className="text-center text-[11px] text-sky-900">
                    <div className="font-semibold text-sky-900">{d.weekday}</div>
                    {d.icon} {d.high}°
                  </div>
                ))}
              </div>
            </div>

            {mode === 'guest' && !locked && (
            <>
            <div className="mx-3.5 mt-1.5 bg-white rounded-lg px-3 py-2.5 text-center border border-sky-100">
              <div className="text-[10px] uppercase tracking-wide text-sky-900 font-semibold">WiFi {hasWifiCreds ? wifiNote : ''}</div>
              {!hasWifiCreds ? (
                <div className="text-[13px] font-bold text-sky-900 mt-0.5">{isWhistle ? 'In your booking messages.' : 'Details are in your pre-arrival email.'}</div>
              ) : isActive ? (
                <>
                  <div className="text-[10px] uppercase tracking-wide text-sky-700 mt-1">Network</div>
                  <div className="text-[13px] font-bold text-sky-900 break-words">{prop.wifi.network}</div>
                  {prop.wifi.password && (
                    <>
                      <div className="text-[10px] uppercase tracking-wide text-sky-700 mt-1">Password</div>
                      <div className="text-[13px] font-bold text-sky-900 break-words select-all">{prop.wifi.password}</div>
                    </>
                  )}
                </>
              ) : (
                <div className="text-[13px] font-bold text-sky-900 mt-0.5">{wifiVisible}</div>
              )}
            </div>
            <div className="flex gap-2 px-3.5 pt-1.5">
              <div className="flex-1 bg-white rounded-lg px-3 py-2.5 text-center border border-sky-100"><div className="text-[10px] uppercase tracking-wide text-sky-900 font-semibold">Check-out</div><div className="text-[13px] font-bold text-sky-900 mt-0.5">10 AM</div></div>
              <div className="flex-1 bg-white rounded-lg px-3 py-2.5 text-center border border-sky-100"><div className="text-[10px] uppercase tracking-wide text-sky-900 font-semibold">{isHaven ? 'Pools' : 'Pool'}</div><div className="text-[13px] font-bold text-sky-900 mt-0.5">{isSDC ? 'Closed for the season' : isHaven ? '2 + hot tub' : isWhistle ? 'May–Sep' : '8–10PM'}</div></div>
            </div>
            </>
            )}

            {mode === 'branson' && checkout && (
              <div className="mx-3.5 mt-2 bg-green-50 rounded-lg px-3.5 py-3 border border-green-200">
                <div className="flex items-center gap-2"><span className="text-xl">🌊</span><div><div className="text-[13px] font-bold text-teal-700">Your stay has ended</div><div className="text-[11px] text-teal-600">Branson is still here — map, shows, fishing, golf, and dining stay live.</div></div></div>
              </div>
            )}

            <button
              type="button"
              onClick={() => { setTab('map'); contentRef.current?.scrollTo(0,0); window.history.pushState({tab:'map'}, '', ''); }}
              className="mx-3.5 mt-2 w-[calc(100%-1.75rem)] bg-white rounded-lg border border-sky-100 px-3.5 py-3 text-left cursor-pointer"
            >
              <div className="text-[13px] font-bold text-sky-900">🗺️ Live Branson map</div>
              <div className="text-[11px] text-sky-600">Stays · restaurants · shows · cams — tap a pin</div>
            </button>

            {/* Seasonal Feature */}
            <div className="mx-3.5 mt-2 rounded-xl px-3.5 py-3" style={styles.bar}>
              <div className="flex items-center gap-2"><span className="text-xl">{T.emoji}</span><h3 className="text-base font-bold text-white flex-1">{T.featuredEvent}</h3></div>
              <div className="flex gap-2 mt-2">
                <a href={T.featuredLink} target="_blank" rel="noopener" className="text-[11px] font-semibold px-3 py-1.5 rounded-md no-underline" style={{ background: T.accentColor, color: '#ffffff' }}>🎫 Learn More</a>
                <span className="text-[11px] text-white/70 self-center">{T.sdcEvent}</span>
              </div>
            </div>

            {/* Push Message */}
            <div className="mx-3.5 mt-1.5 mb-1 bg-teal-50 rounded-lg px-3 py-2 border border-teal-200">
              <div className="text-[11px] text-teal-800 font-semibold">💡 {T.pushMessage}</div>
            </div>

            {/* Daily Branson Report */}
            <a href={`/reports/${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}.html`} target="_blank" rel="noopener" className="block mx-3.5 mt-2 rounded-xl px-3.5 py-3 no-underline border border-blue-300 flex items-center gap-2" style={{ background: 'linear-gradient(135deg,#dbeafe,#bfdbfe)' }}>
              <span className="text-3xl">📰</span>
              <div className="flex-1">
                <div className="text-[13px] font-bold text-blue-900">Today's Branson Report</div>
                <div className="text-[11px] text-teal-700">Fishing • Shows • Golf • Events — fresh every morning</div>
              </div>
              <span className="text-xl text-teal-600">→</span>
            </a>

            {/* Today's Highlights */}
            {sectionTitle('🎯', "Today's Highlights")}
            <div className="grid grid-cols-2 gap-2 px-3.5">
              {homeHighlights(T, showsData, attractionsData, golfData).map((x,i) => (
                <a key={i} href={x.l} target="_blank" rel="noopener" className="block bg-white rounded-lg px-3 py-2.5 border border-sky-100 no-underline text-inherit"><div className="text-xl">{x.e}</div><div className="text-[13px] font-bold text-sky-900 mt-0.5">{x.t}</div><div className="text-[11px] text-sky-700">{x.d}</div></a>
              ))}
            </div>

            {/* Tonight's Shows */}
            {sectionTitle('🎭', "Tonight's Shows")}
            {(showsData?.shows || []).length
              ? (showsData.shows as {time?:string;name:string;venue?:string;url?:string}[]).slice(0, 5).map((x, i) => (
              <a key={i} href={x.url || 'https://www.bransonshows.com/showByDate.cfm'} target="_blank" rel="noopener" className="flex items-center gap-2 mx-3.5 mb-1 bg-white rounded-lg px-3 py-2.5 border border-sky-100 no-underline text-inherit">
                <span className="text-[12px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap" style={{ background: '#0c4a6e', color: '#ffffff' }}>{x.time || 'TBD'}</span>
                <span className="text-[12px] font-semibold flex-1 text-sky-900">{x.name}</span>
                <span className="text-[10px] text-sky-700">{x.venue}</span>
              </a>
              ))
              : <div className="mx-3.5 mb-1 bg-white rounded-lg px-3 py-2.5 border border-sky-100 text-[12px] text-sky-700">Today&apos;s lineup loads with the morning report.</div>}

            {/* Book Again */}
            <a href="https://notchcondos.guestybookings.com/" target="_blank" rel="noopener" className="block mx-3.5 my-2 rounded-xl px-3.5 py-3 flex items-center gap-2 no-underline" style={{ background: 'linear-gradient(135deg,#0ea5e9,#0284c7)' }}>
              <span className="text-3xl">🏠</span>
              <div className="flex-1"><div className="text-sm font-bold text-sky-900">Book Your Next Stay</div><div className="text-[11px] text-teal-800">Direct booking • Best rates • Summers Vacations</div></div>
              <span className="text-xl text-teal-800">›</span>
            </a>
          </>
        )}

        {/* ═══ GUIDE ═══ */}
        {tab === 'guide' && locked && (
          <div className="px-3.5 pt-6">
            <div className="bg-white rounded-2xl border border-sky-200 p-4 shadow-sm">
              <div className="text-[15px] font-extrabold text-sky-950">🔒 Your house manual unlocks with your stay info</div>
              <p className="text-[13px] text-slate-700 mt-2 mb-3 leading-snug">
                Check-in and check-out steps, address and parking, Wi-Fi and house notes for {prop.name} appear here once you enter your name and phone number on the Home tab. Everything else in this guidebook is open to you.
              </p>
              <button type="button"
                onClick={() => { setTab('home'); if (gateState === 'collapsed') setGateState('form'); contentRef.current?.scrollTo(0, 0); }}
                className="w-full rounded-xl bg-sky-700 text-white font-bold text-[15px] py-3 cursor-pointer border-0">
                Go to Home to unlock
              </button>
            </div>
          </div>
        )}
        {tab === 'guide' && !locked && (
          <>
            {mode === 'guest' ? (
              <>
                <div className="px-4 pt-3 pb-3" style={{ background: 'linear-gradient(135deg,#0c4a6e,#0ea5e9)', color: 'white', overflow: 'hidden', position: 'relative' }}>
                  <div style={{ position: 'absolute', right: 10, bottom: -8, fontSize: 60, opacity: 0.08 }}>📖</div>
                  <h1 className="font-serif text-2xl" style={{ fontFamily: "'DM Serif Display', serif" }}>{prop.name} Guidebook</h1>
                  <p className="text-[12px] mt-0.5" style={{ color: '#ffffff' }}>Your complete house manual</p>
                </div>
                <div className="px-3.5 pt-3">
                  {isWhistle && guideItem('#fef3c7','🏡','Welcome','The Whistle Stop at Notch',
                    'While you\'re staying with us at The Whistle Stop at Notch — 321 Notch Lane, Building 18, Unit 3, Branson West.<br><br>'+
                    'You\'re in a two-bedroom, two-bath condo that sleeps six. Beds: a king, and a queen plus two twins. No fireplace and no garage.<br><br>'+
                    'We\'re glad you\'re here. If you need anything during your stay, message us right here in your booking conversation.<br><br>'+
                    '<div style="text-align:center;margin-top:10px;font-size:12px;color:#0369a1;">— Brian &amp; Chantel</div>',
                    true)}
                  {isWhistle && guideItem('#fef3c7','🔑','Check In / Check Out','4:00 PM arrival, 10:00 AM departure',
                    '<strong>🛏️ Check-in:</strong> 4:00 PM<br><br>'+
                    '<strong>🚪 Keyless entry.</strong> Your door code is sent in your booking messages before check-in. It activates at 4:00 PM on check-in day. The code is not printed in this guide.<br><br>'+
                    'If you have any trouble with the lock, message us right here in your booking conversation.<br><br>'+
                    '<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:8px 10px;">'+
                    '<strong style="color:#b91c1c;">⏰ Check-out by 10:00 AM</strong><br>'+
                    '<span style="color:#dc2626;font-size:12px;">Late checkout is rarely possible if guests are arriving that day. Please plan ahead.</span></div><br>'+
                    '🛁 <strong>Towels on bathroom floor</strong> — Place used towels on the hallway bathroom shower floor.<br><br>'+
                    'Questions about checkout? Message us right here in your booking conversation.<br><br>'+
                    '<div style="text-align:center;margin-top:10px;font-size:12px;color:#0369a1;">Thank you for staying with us!<br>— Brian &amp; Chantel</div>',
                    true)}
                  {isWhistle && guideItem('#d1fae5','🌿','Notch Estates','Pond, playground, and the seasonal pool',
                    '<strong>🏞️ Pond:</strong> A short walk from the property. Catch-and-release fishing is allowed. The walking trail circles the lake. Please supervise children near the water. The path down to the lake is steep and rocky — sturdy shoes are a must.<br><br>'+
                    '<strong>🛝 Playground:</strong> Near the main pool — swings and a slide. Adult supervision is required.<br><br>'+
                    '<strong>🏊 Pool:</strong> Community pools are seasonal, May–September. Message us in your booking conversation if you need this season\'s hours.')}
                  {isWhistle && guideItem('#dbeafe','🎢','Around Branson','Park, shows, and groceries',
                    '<strong>Silver Dollar City:</strong> about a mile, roughly 3 minutes by car. Turn left out to the main road and hold the left lane near the park. An Old Time Christmas lights up the park starting Nov 7.<br><br>'+
                    '<strong>Shows and the 76 Strip:</strong> about 15–20 minutes on the same route. Branson Landing and the Titanic Museum are nearby too.<br><br>'+
                    '<strong>Table Rock Lake:</strong> about 15–20 minutes, with marinas.<br><br>'+
                    '<strong>Groceries and supplies:</strong> turn right out to the main road. Walmart, a grocery store, Walgreens, gas, and quick bites are all under 5 minutes away.<br><br>'+
                    '<strong>Also nearby:</strong> Dogwood Canyon and White Water.')}
                  {isWhistle && guideItem('#fee2e2','🧯','Safety','Extinguisher, smoke, and CO alarms',
                    'Fire extinguisher: under the kitchen sink.<br><br>Smoke alarms and carbon monoxide alarms are in the unit.<br><br>For a life-threatening emergency, call 911. If you need us for anything that is not an emergency, message us right here in your booking conversation.')}
                  {isKlein && guideItem('#fce7f3','🎮','Game Zone & Bunk Room','Bunks, games, and the upstairs door',
                    'Bunks, games, and room to roam. It&apos;s the kids&apos; favorite space.<br /><br />'+
                    UPSTAIRS_DOWNSTAIRS_DOOR+'<br /><br />'+
                    '• Arcade cabinet, TV, and game console<br />• Foosball table<br />• Board games for rainy days<br />• Beanbag lounge<br />• Sturdy bunks with a reading light for each sleeper and fresh linens on every bunk<br />• Children&apos;s books and toys')}
                  {isNotch && !isKlein && !isWhistle && guideItem('#fce7f3','🎒','Things to Bring','Recommended packing list','🧴 Sunblock & bug spray<br>'+((prop && prop.id === 'remodeled-condo') ? '🪥 Toiletries<br>' : '')+'🩴 Pool/beach towels for the '+((prop && prop.id === 'remodeled-condo') ? 'pool' : 'lake')+'<br>🎣 Fishing gear if you plan to fish<br>🪵 Charcoal for the BBQ grills (not provided)<br>🧺 Cooler for lake days<br>🧼 Extra laundry detergent if doing multiple loads<br>'+((prop && prop.id === 'remodeled-condo') ? '' : '🪙 Quarters for coin laundry<br>')+'🥾 Sturdy shoes or hiking boots for the rocky trail<br><br>⏯️ <a href="https://www.youtube.com/watch?v=2DvVB7xTuNk" target="_blank" style="color:#166534;">Watch: Things to Bring video guide</a>')}
                  {isKlein && guideItem('#fef3c7','🔑','Check In / Check Out','Check-in access & departure',
                    '<strong>🛏️ Check-in:</strong> Anytime after 4:00 PM<br /><br />'+
                    '<strong>🚪 Self check-in.</strong> Instructions were emailed before arrival.<br /><br />'+
                    'Your door code opens both the front door and the stairwell door.<br /><br />'+
                    UPSTAIRS_DOWNSTAIRS_DOOR+'<br /><br />'+
                    '<hr style="border:none;border-top:1px dashed #bae6fd;margin:12px 0;" />'+
                    '<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:8px 10px;margin-bottom:10px;">'+
                    '<strong style="color:#b91c1c;">⏰ Check-out by 10:00 AM</strong><br />'+
                    '<span style="color:#dc2626;font-size:12px;">Late checkout is rarely possible if guests are arriving that day. Please plan ahead!</span></div>'+
                    '<strong>Before you leave:</strong><br /><br />'+
                    '🍽️ <strong>Please leave used dishes in the sink</strong><br /><br />'+
                    '🗑️ <strong>Please take your trash to the on-site dumpster.</strong><br /><br />'+
                    '🌡️ <strong>Set the thermostat</strong> to 60°F for heat or 75°F for A/C<br /><br />'+
                    '💡 <strong>Turn off the lights</strong>, lock up, and close the doors behind you<br /><br />'+
                    '<div style="text-align:center;margin-top:10px;font-size:12px;color:#0369a1;">Thank you for staying with us!<br />— Brian &amp; Chantel</div>',
                    true)}
                  {isSuite && guideItem('#fef3c7','🔑','Check In / Check Out','Check-in access & departure',
                    '<strong>🛏️ Check-in:</strong> Anytime after 4:00 PM<br /><br />'+
                    '<strong>🚪 Self check-in.</strong> Instructions were emailed before arrival.<br /><br />'+
                    SUITE_FRONT_DOOR+'<br /><br />'+
                    STAIRWELL_DOORS_CLOSED+'<br /><br />'+
                    '<hr style="border:none;border-top:1px dashed #bae6fd;margin:12px 0;" />'+
                    '<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:8px 10px;margin-bottom:10px;">'+
                    '<strong style="color:#b91c1c;">⏰ Check-out by 10:00 AM</strong><br />'+
                    '<span style="color:#dc2626;font-size:12px;">Late checkout is rarely possible if guests are arriving that day. Please plan ahead!</span></div>'+
                    '<strong>Before you leave:</strong><br /><br />'+
                    '🍽️ <strong>Please leave used dishes in the sink</strong><br /><br />'+
                    '🗑️ <strong>Please take your trash to the on-site dumpster.</strong><br /><br />'+
                    '🌡️ <strong>Set the thermostat</strong> to 60°F for heat or 75°F for A/C<br /><br />'+
                    '💡 <strong>Turn off the lights</strong>, lock up, and close the doors behind you<br /><br />'+
                    '<div style="text-align:center;margin-top:10px;font-size:12px;color:#0369a1;">Thank you for staying with us!<br />— Brian &amp; Chantel</div>',
                    true)}
                  {!isKlein && !isSuite && !isWhistle && guideItem('#fef3c7','🔑','Check In / Check Out','Check-in access & departure',
                    '<strong>🛏️ Check-in:</strong> Anytime after 4:00 PM<br /><br />'+
                    '<strong>🔑 Door Code:</strong> '+(doorState === "ready" || doorState === "early" ? doorDisplay : "Revealed on your check-in day")+'<br /><br />'+
                    '<strong>🚪 Keyless entry</strong> — code activates at 4 PM on check-in day.<br /><br />'+
                    '<hr style="border:none;border-top:1px dashed #bae6fd;margin:12px 0;" />'+
                    '<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:8px 10px;margin-bottom:10px;">'+
                    '<strong style="color:#b91c1c;">⏰ Check-out by 10:00 AM</strong><br />'+
                    '<span style="color:#dc2626;font-size:12px;">Late checkout is rarely possible if guests are arriving that day. Please plan ahead!</span></div>'+
                    '<strong>Before you leave:</strong><br /><br />'+
                    '🛏️ <strong>Leave beds unmade</strong> — No need to strip the sheets. If you used the sleeper sofa, leave the cushions off the couch.<br /><br />'+
                    (isHaven
                      ? '🛁 <strong>Towels in downstairs bathroom</strong> — Place used towels on the downstairs front bathroom shower floor.<br /><br />'
                      : '🛁 <strong>Towels on bathroom floor</strong> — Place used towels on the hallway bathroom shower floor.<br /><br />')+
                    '🍽️ <strong>Please leave used dishes in the sink</strong><br /><br />'+
                    '💡 <strong>Turn everything off</strong> — Stove, heater, lights, and all electronics.<br /><br />'+
                    '🪑 <strong>Move furniture back</strong> — Return any furniture or items you moved to their original locations.<br /><br />'+
                    '🔒 <strong>Lock all doors &amp; windows</strong> — Check every door and window before you leave.<br /><br />'+
                    '<div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:8px;padding:8px 10px;">'+
                    '<strong style="color:#0f766e;">⭐ Leave us a review!</strong><br />'+
                    '<span style="color:#0f766e;font-size:12px;">VRBO and Airbnb will send a review request. If you can\'t give 5 stars, please tell us why — your feedback helps our next guests.</span></div>'+
                    '<div style="text-align:center;margin-top:10px;font-size:12px;color:#0369a1;">Thank you for staying with us!<br />— Brian &amp; Chantel Summers</div>'
                  )}
                  {!hasWifiCreds && isKlein && guideItem('#dbeafe','📶','Wi-Fi','In your pre-arrival email','Wi-Fi details are in the check-in email sent before arrival. TVs and a game console are in the game zone.')}
                  {!hasWifiCreds && isWhistle && guideItem('#dbeafe','📶','Wi-Fi','In your booking messages','Wi-Fi details are in your booking messages. Message us right here in your booking conversation if you need them.')}
                  {!hasWifiCreds && !isKlein && !isWhistle && guideItem('#dbeafe','📶','Wi-Fi','In your pre-arrival email','Wi-Fi details are in the check-in email sent before arrival.')}
                  {hasWifiCreds && guideItem('#dbeafe','📶','WiFi & Entertainment','Network, password, streaming','<strong>Network:</strong> '+(isActive ? prop.wifi.network : 'Revealed on your check-in day')+'<br><strong>Password:</strong> '+(isActive ? (prop.wifi.password || 'Scan the Wi-Fi QR code in your unit.') : 'Revealed on your check-in day')+'<br><br>Smart TV with Roku. Netflix, Hulu, Disney+, Prime Video.'+(isKlein ? '<br><br>TVs and a game console are in the game zone.' : ''))}
                  <div className="bg-white rounded-lg mb-1 border border-sky-100 overflow-hidden">
                    <details className="group">
                      <summary className="flex items-center gap-2 px-3.5 py-3 cursor-pointer list-none">
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center text-base flex-shrink-0" style={{ background: '#dc2626' }}>🚨</div>
                        <div className="flex-1">
                          <div className="text-[13px] font-bold text-sky-900">Emergency Info</div>
                          <div className="text-[11px] text-sky-700 mt-0.5">911 • Hospital • Urgent Care</div>
                        </div>
                        <span className="text-sky-700 text-sm transition-transform group-open:rotate-90">›</span>
                      </summary>
                      <div className="px-3 pb-2.5 ml-9 text-[12px] text-sky-700 leading-relaxed border-t border-stone-50 pt-2">
                        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '8px 10px', marginBottom: 10, textAlign: 'center', fontWeight: 700, color: '#991b1b', fontSize: 15 }}>🚨 CALL 911 FOR EMERGENCIES</div>
                        {isWhistle ? (
                          <>
                            <strong>Contact:</strong> Message us right here in your booking conversation.<br />
                            <strong>Hospital:</strong> Cox Medical Center Branson — 525 Branson Landing Blvd, Branson, MO<br />
                            <strong>Non-emergency police:</strong> Stone County Sheriff (417) 357-6116<br /><br />
                          </>
                        ) : (
                          <>
                            <strong>Host:</strong> Brian Summers — <a href="tel:3145650589" style={{ color: '#dc2626' }}>314-565-0589</a><br />
                            <strong>Hospital:</strong> Cox Medical Center — 525 Branson Landing Blvd<br /><br />
                          </>
                        )}
                        <strong>🏥 Urgent Care &mdash; No appointment needed:</strong><br />
                        {prop.urgentCare?.map((uc, i) => (
                          <div key={i} style={{ margin: '6px 0' }}>
                            <a href={uc.mapsUrl} target="_blank" rel="noopener" style={{ fontWeight: 600, color: '#1d4ed8', textDecoration: 'none' }}>📍 {uc.name}</a><br />
                            <span style={{ color: '#6b7280', fontSize: 11 }}>{uc.address} &bull; <a href={`tel:${uc.phone.replace(/[^0-9]/g, '')}`} style={{ color: '#dc2626' }}>{uc.phone}</a> &bull; {uc.distance}</span>
                          </div>
                        ))}
                      </div>
                    </details>
                  </div>
                  {isSuite && guideItem('#fef9c3','🏠','The Suite','Kitchen, bedrooms, and living',
                    '<strong>Kitchen:</strong> Stainless appliances, dishwasher, coffee station, toaster, blender, a family-style dining table, and a breakfast bar.<br /><br />'+
                    '<strong>Bedrooms:</strong> Bedroom 1 is a king suite with doors out to the deck. Bedroom 2 has a queen. There are 2 full baths.<br /><br />'+
                    '<strong>Living:</strong> Open living area with a big sectional and extra seating.<br /><br />'+
                    '<strong>Desk</strong> for checking in on work.<br /><br />'+
                    'High chair and pack &apos;n play.<br /><br />'+
                    'Your stay is for the top-floor Suite only. The game room, bunk room, and lower-level bedrooms and bathrooms are not part of this booking.')}
                  {isKlein && guideItem('#fef9c3','🏠','The House','Kitchen, bedrooms, and living',
                    '<strong>Kitchen:</strong> Stainless appliances, dishwasher, coffee station, toaster, blender, a family-style dining table, and a breakfast bar.<br /><br />'+
                    '<strong>Bedrooms:</strong> Bedroom 1 is a king suite with doors out to the deck. Bedroom 2 has a queen. Bedroom 3 has two queens, a sitting nook, and a wet bar. Bedroom 4 is the bunk room. There are 4 full baths.<br /><br />'+
                    '<strong>Living:</strong> Open living area with a big sectional and extra seating.<br /><br />'+
                    '<strong>Desk</strong> for checking in on work.<br /><br />'+
                    'High chair and pack &apos;n play.')}
                  {isWhistle && prop.appliances.dishwasher && guideItem('#fef9c3','🍳','Kitchen','Full kitchen', prop.appliances.dishwasher)}
                  {!isKlein && !isSuite && !isWhistle && guideItem('#fef9c3','🍳','Kitchen & Supplies','Appliances, cookware & provided items','<strong>🧊 Fridge/Freezer:</strong> You shouldn&apos;t need to adjust any settings. '+(prop && prop.id === 'remodeled-condo' ? 'There are ice trays in the freezer (no ice maker).' : 'There is an icemaker in the freezer.')+'<br><br><strong>🔥 Stovetop & Oven:</strong> Both the stovetop and oven are electric.<br><br><strong>📦 Supplies Provided:</strong><br>• Roll of paper towels<br>• Dish soap<br>• One dish sponge<br>• A couple trash bags<br>• Dish cloths<br>• Drying towel<br>• Pots, pans & skillet<br>• Casserole dish<br>• Pizza pan & pizza cutter<br>• Cookie sheet, cake pan & muffin pan<br>• Crockpot<br>• Coffee pot<br>• Strainers<br>• Tupperware<br>• Blender<br>• Toaster<br>• Electric can opener<br>• Measuring cups<br>• Spatula & whisk<br>• Grilling tools<br>• Large serving utensils<br>• Silverware<br>• Dinner plates<br>• Salad plates<br>• Cereal bowls<br>• Wine glasses<br>• Coffee cups<br>• Juice glasses & tumblers<br>• Mixing bowls<br>• Cutting board<br>• Knife set<br>• Wine opener<br>• Bottle opener<br>• Potholders')}
                  {!isWhistle && guideItem('#d1fae5','☕',isSDC ? 'Morning Coffee' : 'Coffee Bar',prop.appliances.coffeeMaker.type,(isSDC ? (prop.appliances.coffeeMaker.instructions || '').replace(/&/g,'&amp;') : prop.appliances.coffeeMaker.instructions) + (prop.appliances.coffeeMaker.youtube ? ' ⏯️ <a href="' + prop.appliances.coffeeMaker.youtube + '" target="_blank" style="color:#166534;">Video guide</a>' : ''))}
                  {isSDC && guideItem('#e0f2fe','🧺','Washer & Dryer','In the unit', (prop.appliances.washer.instructions || 'Washer and dryer are in the unit.') + (prop.appliances.washer.youtube ? '<br><br>⏯️ <a href="' + prop.appliances.washer.youtube + '" target="_blank" rel="noopener" style="color:#166534;">Watch: How to use the washer and dryer</a>' : ''))}
                  {isKlein && guideItem('#dbeafe','🛁','Towel location','Where to find towels', ADVENTURE_ESCAPE_TOWEL_LOCATION)}
                  {isSuite && towelCard}
                  {isSDC && guideItem('#fef9c3','📡','Microwave','Kitchen', '⏯️ <a href="https://youtu.be/9LSLin-DBU4" target="_blank" rel="noopener" style="color:#166534;">Watch: How to use the microwave</a>')}
                  {isSDC && guideItem('#fce7f3','🍳','Glass-Top Range','Kitchen', '⏯️ <a href="https://youtu.be/kvYy4XFpz0s" target="_blank" rel="noopener" style="color:#166534;">Watch: How to use the glass-top range</a>')}
                  {isSDC && guideItem('#dbeafe','🧼','Dishwasher','Kitchen', 'Please leave used dishes in the sink.<br><br>' + '⏯️ <a href="https://youtu.be/dVR1ssnmWco" target="_blank" rel="noopener" style="color:#166534;">Watch: How to use the dishwasher</a>')}
                  {!isHaven && !isKlein && !isSuite && !isWhistle && guideItem('#e0f2fe','🧺','Washer & Dryer','In-unit laundry, iron & cleaning','<strong>📍 Location:</strong> Washer and separate dryer located in the hallway by the front door.<br><br><strong>🧼 Detergent:</strong> A starter supply of detergent pods is provided. For more washes, you&apos;ll need to pick up additional pods at the store.<br><br><strong>🧹 Cleaning Supplies:</strong> Broom located next to the washer/dryer. Iron, ironing board, and vacuum cleaner are in the bedroom closets.')}
                  {!isHaven && !isKlein && !isSuite && !isWhistle && towelCard}
                  {isWhistle && guideItem('#e0f2fe','🧺','Washer & Dryer','In the unit', prop.appliances.washer.instructions || 'Washer and dryer are in the unit.')}
                  {isWhistle && towelCard}
                  {(isPenthouse) && guideItem('#fce7f3','🌸','Aroma 360','Essential oil diffuser','Aroma 360 diffuser pre-loaded. Plug in and enjoy. ⏯️ <a href="https://www.youtube.com/watch?v=Th_8nI2pdjM" target="_blank" style="color:#166534;">Demo</a>')}
                  {(isPenthouse || isRustic) && guideItem('#d1fae5','💧','Water Filter','Drinking water filtration system','Water filter system for clean drinking water. ⏯️ <a href="https://www.youtube.com/watch?v=awyb9DSggcg" target="_blank" style="color:#166534;">Demo</a>')}
                  {(isPenthouse || isRustic || isDouble) && guideItem('#fee2e2','🔥','Fireplace & Ambiance','Electric fireplace & candles','Electric fireplace with remote. Flame without heat in summer.')}
                  {prop.houseRulesIntro
                    ? guideItem('#fef3c7','📋','House Rules','Community guidelines & policies',[...prop.houseRulesIntro, ...prop.houseRules].map(s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')).join('<br><br>'))
                    : isHaven ? guideItem('#fef3c7','📋','House Rules','Community guidelines & policies','<strong>🏘️ Our Neighborhood:</strong> This home is in a residential neighborhood on Indian Point. Please be respectful of the neighbors and keep things peaceful. Quiet hours are 10 PM – 8 AM.<br><br><strong>🔨 Breakages:</strong> Accidents happen! Please let us know immediately if something breaks. Minor issues are usually no charge. Larger issues (like a TV screen) we&apos;ll agree on cost before you leave.<br><br><strong>🚭 Smoking Policy:</strong> No smoking tobacco, marijuana, or vaping inside the house or on the decks. Smoking tobacco (no marijuana) and vaping are permitted outside, away from the house (for example, in the driveway).<br><br><strong>📜 All Rules:</strong><br>• Use only plastic utensils on cookware (prevents scratching)<br>• No smoking or vaping inside the house or on the decks — outside away from the house only (e.g. the driveway)<br>• No pets<br>• No events, parties, or loud music<br>• No open flame or candles<br>• Discard all cooking oil in trash, not down drains<br>• Please take your trash to the on-site dumpster.<br>• Quiet hours: 10 PM – 8 AM<br>• No unregistered guests<br>• No food or drink in bedrooms<br>• No rearranging furniture<br>• Please leave used dishes in the sink<br>• No illegal substances on premises<br>• All towels stay in the house — do not take to pool') : guideItem('#fef3c7','📋','House Rules','Community guidelines & policies','<strong>🏘️ Our Community:</strong> We are located in a private community, and although this is a vacation destination, it&apos;s home to many people. Please respect their privacy and the right to a peaceful existence. Noise kept to a minimum between 10 PM and 8 AM.<br><br><strong>🔨 Breakages:</strong> Accidents happen! Please let us know immediately if something breaks. Minor issues are usually no charge. Larger issues (like a TV screen) we&apos;ll agree on cost before you leave.<br><br><strong>🚭 Smoking Policy:</strong> No smoking tobacco, marijuana, or vaping inside the buildings/units, on decks (front or rear), walkways, pool areas, or playgrounds. Smoking tobacco (no marijuana) and vaping are permitted in the parking lot and street only.<br><br><strong>📜 All Rules:</strong><br>• Use only plastic utensils on cookware (prevents scratching)<br>• No smoking or vaping inside or on the deck — parking lot only (per HOA rules)<br>• No pets<br>• No events, parties, or loud music<br>• No open flame or candles<br>• Discard all cooking oil in trash, not down drains<br>• Please take your trash to the on-site dumpster.<br>• Quiet hours: 10 PM – 8 AM<br>• No unregistered guests<br>• No food or drink in bedrooms<br>• No rearranging furniture<br>• Please leave used dishes in the sink<br>• No illegal substances on premises<br>• All towels stay in the condo — do not take to pool')}
                  {(isHaven || isKlein || isSuite || isWhistle) ? guideItem('#ede9fe','🏠','Amenities','Home features',prop.amenities.join(' • ')) : guideItem('#ede9fe','🏊','Amenities','Pool, grill, lake, deck','Pool 8AM–10PM • Charcoal grills by pool • Private lake trail • Playground on-site')}
                  {isSDC && guideItem('#e0f2fe','🚗','Outside & Parking','Patio, deck, and parking',
                    'Covered front patio, plus a deck with outdoor dining and Adirondack chairs.<br /><br />Charcoal grill outside only. Bring your own charcoal.<br /><br />'+prop.checkIn.parking)}
                  {isSDC && guideItem('#d1fae5','🌿','Notch Estates','Pond, trails, and the seasonal pool',
                    '<strong>Catch-and-release fishing pond</strong> with a dock and picnic pavilion. It&apos;s a nice hike down, and a beautiful spot.<br /><br />Walking trails, playground, and basketball court.<br /><br />Shared grill pavilions and a covered picnic area.<br /><br />Community pools are seasonal and closed for the season.')}
                  {isSDC && guideItem('#dbeafe','🎢','Around Branson','Park, shows, and groceries',
                    '<strong>Silver Dollar City:</strong> about a mile, roughly 3 minutes by car. Turn left out to the main road and hold the left lane near the park. An Old Time Christmas lights up the park starting Nov 7.<br /><br />'+
                    '<strong>Shows and the 76 Strip:</strong> about 15–20 minutes on the same route. Branson Landing and the Titanic Museum are nearby too.<br /><br />'+
                    '<strong>Table Rock Lake:</strong> about 15–20 minutes, with marinas. Boat parking is back at the condo.<br /><br />'+
                    '<strong>Groceries and supplies:</strong> turn right out to the main road. Walmart, a grocery store, Walgreens, gas, and quick bites are all under 5 minutes away.<br /><br />'+
                    '<strong>Also nearby:</strong> Dogwood Canyon and White Water.')}
                  {isNotch && !isKlein && !isWhistle && guideItem('#dbeafe','🏊','Pool & Pavilion Rules','Hours, safety & policies','<strong>Hours:</strong> 8 AM – 10 PM daily<br><br><strong>Rules:</strong> No glass containers in the pool area. Children must be supervised at all times. No diving or running. Pool towels are provided in the unit — please do not take bath towels to the pool.<br><br>The pavilion/shelter is available for guest use. Please clean up after yourself and be considerate of other guests.')}
                  {isNotch && !isKlein && !isWhistle && guideItem('#d1fae5','🌿','Outdoor Recreation','Lake, trail, playground & more','<strong>🏞️ Private Lake (Pond):</strong> A short walk from the property. Catch-and-release fishing allowed. The walking trail circles the lake. Please supervise children near the water. <strong>⚠️ The path down to the lake is steep and rocky — proper footwear is a must for Ozarks terrain.</strong><br><br><strong>🚶 Walking Trail:</strong> Scenic trail circling the lake. <strong>⚠️ The trail is steep and rocky — wear sturdy shoes or hiking boots.</strong> Maintained year-round, but Ozarks terrain means uneven surfaces, roots, and rocks.<br><br><strong>🛝 Playground:</strong> Near the main pool — swings and a slide. Adult supervision required.<br><br><strong>🏀 Basketball:</strong> Court near the pool area. Basketballs are on the rack by the court.<br><br><strong>🥏 Horseshoes:</strong> Pits by the larger pool. Horseshoes are left at the pit.')}
                  {isHaven && guideItem('#fce7f3','🎮','Games','Board games under the TV','<strong>📍 Location:</strong> Board games are stored in the slide-out section of the small table under the TV in the living room.<br><br><strong>🎲 What you will find:</strong> A selection of board games and card games for family fun. Perfect for rainy days or quiet evenings in!')}
                  {isHaven && guideItem('#dbcafe','📺','Roku Streaming','Smart TV — guest mode','<strong>All TVs in the house are set up for Roku guest mode.</strong><br><br><strong>📋 How to use:</strong><br>1. Press the Home button on the Roku remote<br>2. Select your favorite streaming app (Netflix, Hulu, Disney+, Prime Video, and more)<br>3. Sign in with your own account — your credentials are automatically removed at checkout<br>4. To switch apps, press Home and select another<br><br><strong>💡 Tip:</strong> The TV remembers nothing between guests. Sign in, enjoy, and everything is cleared when you leave!')}
                  {!isHaven && !isWhistle && guideItem('#dbcafe','📺','Roku Streaming','Smart TV — guest mode', ROKU_GUEST_MODE_OTHER.replace('📋 How to use:', '<strong>📋 How to use:</strong>').replace('💡 Tip:', '<strong>💡 Tip:</strong>').split('\n').join('<br>').replace('<br><strong>📋', '<br><br><strong>📋').replace('<br><strong>💡', '<br><br><strong>💡'))}
                  {isSDC && guideItem('#dbcafe','📺',STREAMING_HELP_TITLE,STREAMING_HELP_SUBTITLE,STREAMING_HELP_HTML + '<br><br>' + '⏯️ <a href="https://youtu.be/cSPPDr33s3E" target="_blank" rel="noopener" style="color:#166534;">Watch: How to use the Roku TV</a>')}
                  {isHaven && guideItem('#e0f2fe','🚗','Getting Around','Parking & layout','<strong>🅿️ Parking:</strong> ' + prop.checkIn.parking + '<br><img src="/property-photos/branson-family-haven/boat-trailer-parking.jpg" alt="Aerial photo showing the boat and trailer parking lot" style="width:100%;border-radius:8px;margin-top:6px;" loading="lazy"><br><br><strong>🏠 The Home:</strong> Branson Family Haven is a standalone house at 44 Timber Trace. The main entrance is at the front door. The downstairs living area has the kitchen, dining, and family room. Bedrooms are upstairs.<br><br><strong>🔑 Entry:</strong> Keyless entry — your door code will be sent in your booking messages before check-in. It is active at 4:00 PM on check-in day.')}
                  {isHaven && guideItem('#d1fae5','🏊','Community Amenities','2 pools, hot tub & playground','<strong>🏊 Pools & Hot Tub:</strong> 2 shared community pools and a hot tub are available for guest use. Pool 1 and the hot tub are in the cottage cluster across the paved lot; Pool 2 is behind the row of blue houses. Please follow posted rules and hours.<br><br><strong>🛝 Playground:</strong> Community playground for children. Adult supervision required.<br><br><strong>🍖 Gas Grill:</strong> Master Forge propane grill under the deck, next to the fence; see the Gas Grill card for how to use it. Propane is provided.<br><br><strong>🔥 Fire Pit:</strong> Outdoor fire pit available for guest use. Please extinguish completely after use and follow any burn restrictions.<br><br><strong>🚤 Boat & Trailer Parking:</strong> Designated parking in the upper lot by the blue shed.')}
                  
                  {(isNotch || isSuite) && !isWhistle && guideItem('#fef3c7','🍖','BBQ Grill','Charcoal — bring your own','Charcoal barbecue grills are available on the property. <strong>Charcoal is NOT provided</strong> — please bring your own. Clean the grill after use. Grills are shared — be considerate of other guests. Grilling tools are in the kitchen.')}
                  {isNotch && !isKlein && !isWhistle && guideItem('#e0f2fe','🪙','Coin Laundry','Shared facility near main pool','Coin-operated washers and dryers are located near the main pool. Machines accept quarters. A starter supply of detergent pods is provided in your unit. Additional detergent is available for purchase at the laundry facility. <strong>Hours:</strong> Available during pool hours (8 AM – 10 PM). ⏯️ <a href="https://www.youtube.com/watch?v=IlJQi1S0NRI" target="_blank" style="color:#166534;">Video walkthrough</a>')}
                  {isHaven && guideItem('#e0f2fe','🧺','Washer & Dryer','LG WashTower (WKE100HVA/01)','<strong>📍 What it is:</strong> An LG WashTower (model WKE100HVA/01), a stacked washer and dryer in one unit with one control panel in the center. It&apos;s in the house — no quarters needed.<br><br><strong>🧼 Detergent:</strong> A starter supply of detergent is provided. For multiple loads, you may need to pick up more at the store.<br><br><strong>💡 How to use:</strong> 1. Load the washer (if using a detergent pod, put it in the drum before the clothes; otherwise add HE detergent to the dispenser drawer) 2. Close the door 3. Press Power 4. Select the Normal cycle 5. Press Start/Pause. The door locks and a melody plays when the cycle is done.<br><br>' + (prop.appliances.washer.youtube ? '⏯️ <a href="' + prop.appliances.washer.youtube + '" target="_blank" rel="noopener">Watch: How to use the LG WashTower</a>' : ''))}
                  {isHaven && guideItem('#fce7f3','🍳','Whirlpool Range','Electric range — WFE515S0JS','<strong>🏷️ Model:</strong> Whirlpool WFE515S0JS electric range.<br><br><strong>🔥 How to use:</strong> The Whirlpool electric range has a smooth glass cooktop. Turn the knob to the desired heat level. The surface will glow red when hot.<br><br><strong>⚠️ Important:</strong> Use only plastic utensils on cookware to prevent scratching the glass surface. Let the cooktop cool completely before cleaning.<br><br><strong>🧹 Cleaning:</strong> Use cooktop cleaner and a soft cloth — never abrasive scrubbers.')}
                  {isHaven && guideItem('#dbeafe','🧼','Dishwasher','Whirlpool WDT730HAMZ1','<strong>🏷️ Model:</strong> Whirlpool WDT730HAMZ1 24-inch dishwasher. The controls are on the top edge of the door.<br><br><strong>📋 How to use:</strong> 1. Load dishes facing the center 2. Add detergent to the dispenser and close the lid 3. Select a cycle — Normal works for most loads, Heavy for pots and pans 4. Press Start/Resume, then push the door firmly closed within 4 seconds (if not, the Start light flashes and the cycle will not start). <strong>Options:</strong> Sani Rinse for extra sanitizing, High Temp for tough grease.<br><br><strong>💡 Tip:</strong> Please leave used dishes in the sink.<br><br>⏯️ <a href="https://www.youtube.com/watch?v=oZQDeCHFOeo" target="_blank" rel="noopener">Watch: Whirlpool dishwasher overview</a>')}
                  {isHaven && guideItem('#fef9c3','📡','Microwave','Whirlpool WML55011HS — above the range','<strong>🏷️ Model:</strong> Whirlpool WML55011HS low-profile over-the-range microwave.<br><br><strong>📍 Location:</strong> Mounted above the Whirlpool range.<br><br><strong>📋 How to use:</strong> 1. Tap the door to open it (tap-to-open) 2. Place food inside 3. Close the door 4. Enter time with the number pad 5. Press Start. Use the Add 30 Seconds button for quick reheats.<br><br><strong>⚠️ No metal:</strong> Do not put metal, foil, or anything with metallic trim in the microwave.')}
                  {isHaven && guideItem('#fee2e2','🔥','Gas Grill','Master Forge 4-burner propane','<strong>🏷️ Grill:</strong> Master Forge 4-burner propane grill.<br><br><strong>📍 Location:</strong> Underneath the deck, next to the fence.<br><br><strong>🔥 Lighting:</strong> 1. Open the lid first, never light with the lid closed 2. Make sure all 4 knobs are OFF, then open the propane tank valve 3. Push in one knob and turn it to HIGH (the flame mark). Light one burner at a time 4. If it doesn&apos;t light within 5 seconds, turn that knob OFF, wait 5 minutes, and try again 5. If the igniter isn&apos;t working, put a lit match in the lighting rod and hold it next to the side of the burner, through the grates.<br><br><strong>🍔 Cooking:</strong> Never leave the grill unattended, even while it heats up. To avoid flare-ups, trim extra fat and cook fatty meats on LOW. Keep the grease tray and cup in place, and don&apos;t cover the grates with foil. If grease catches fire, turn the knobs OFF and close the tank valve. Never use water.<br><br><strong>⏹️ Turning off:</strong> Close the tank valve first, then turn all the knobs OFF. A small &quot;poof&quot; is normal.<br><br><strong>⚠️ Safety:</strong> If you smell gas, shut off the tank, put out any flames and open the lid; if you still smell it, step away and call the fire department. Keep kids and pets away from the grill. Let it cool completely before covering it.<br><br>Questions? Text Brian at 314-565-0589.<br><br>⏯️ <a href="https://www.youtube.com/watch?v=psMyuaFvhFU" target="_blank" rel="noopener">Watch: how to light a gas grill with a match</a>')}
                  {isHaven && guideItem('#fef3c7','💡','Dimmer Lights','Can lights downstairs','<strong>📍 Location:</strong> The can lights in the downstairs living area are on dimmer switches.<br><br><strong>📋 How to use:</strong> Look for the dimmer switches on the wall (they slide up and down instead of just clicking on/off). Slide up to brighten, down to dim, and all the way down to turn off. Perfect for movie nights or relaxing evenings!')}
                  {(isHaven || isSDC) && guideItem('#e0f2fe','🌡️', isSDC ? 'Heat & A/C' : 'Thermostat', isSDC ? 'Thermostat' : prop.appliances.hvac.type, prop.appliances.hvac.instructions + (prop.appliances.hvac.youtube ? '<br><br>⏯️ <a href="' + prop.appliances.hvac.youtube + '" target="_blank" rel="noopener">Watch: How to adjust the temperature</a>' : ''), isSDC)}
                  

                </div>
              </>
            ) : (
              <>
                <div className="px-4 pt-3 pb-3" style={{ background: T.gradient, color: 'white', overflow: 'hidden', position: 'relative' }}>
                  <div style={{ position: 'absolute', right: 10, bottom: -8, fontSize: 60, opacity: 0.08 }}>🏡</div>
                  <h1 className="font-serif text-2xl" style={{ fontFamily: "'DM Serif Display', serif" }}>Our Properties</h1>
                  <p className="text-[12px] mt-0.5" style={{ color: '#ffffff' }}>Browse all Summers Vacations rentals</p>
                </div>
                <div className="px-3.5 pt-3">
                  <div className="bg-green-50 rounded-lg px-3.5 py-3 mb-2 border border-green-200">
                    <div className="flex items-center gap-2"><span className="text-xl">🌊</span><div><div className="text-[13px] font-bold text-teal-700">{checkout ? `Your stay at ${prop.name} has ended` : 'Summers Vacations stays'}</div><div className="text-[11px] text-teal-600">{checkout ? 'Book another unit — or browse the live Branson map, shows, and fishing.' : isSDC ? 'Book a stay to unlock the house manual.' : 'Book a stay to unlock the house manual, door code, and Wi‑Fi.'}</div></div></div>
                  </div>

                  {[
                    {icon:'🏠',name:'The Penthouse',meta:'🌟 You stayed here! • 2BR • Sleeps 6',desc:'Top-floor with fireplace, coffee bar, Aroma 360'},
                    {icon:'🌊',name:'Rustic Ozark Retreat',meta:'2BR • Sleeps 6 • Cozy mountain vibe',desc:'Keurig, Ecobee Thermostat, fireplace, deck'},
                    {icon:'🌳',name:'Woodland Retreat',meta:'2BR • Sleeps 6 • Bunk beds',desc:'Great for families! Mr. Coffee, bunk room'},
                    {icon:'🏡',name:'Branson Family Haven',meta:'5BR house • Sleeps 16 • Private yard',desc:'Standalone home, full kitchen, washer/dryer'},
                    {icon:'🏢',name:'Double Condo',meta:'Penthouse + Rustic • Sleeps 12+',desc:'🔥 Bundle & save! Two units, one booking'},
                  ].map((p,i) => (
                    <a key={i} href="https://notchcondos.guestybookings.com/" target="_blank" rel="noopener" className={`block bg-white rounded-lg px-3.5 py-3 mb-1 border no-underline text-inherit ${i===0?'border-l-4 border-sky-400':''}`}>
                      <div className="flex items-center gap-2"><span className="text-3xl">{p.icon}</span><div className="flex-1"><div className="text-[13px] font-bold text-sky-900">{p.name}</div><div className="text-[11px] text-sky-700">{p.meta}</div></div>
                        {i>0 && <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-green-50 text-teal-700 whitespace-nowrap">Book Now</span>}</div>
                      <div className="text-[10px] text-teal-700 font-semibold mt-1 ml-9">{p.desc}</div>
                    </a>
                  ))}

                  <div className="bg-teal-50 rounded-lg px-3.5 py-3 my-2 border border-teal-200">
                    <div className="text-[12px] font-bold text-teal-800">💡 Bundle & Save</div>
                    <div className="text-[11px] text-teal-700 mt-1">{isWhistle ? 'Planning a family reunion or group trip? Book 2+ units and save. Message us right here in your booking conversation.' : <span>Planning a family reunion or group trip? Book <strong>2+ units</strong> and save! All properties are in the same complex. Contact Brian for custom multi-unit pricing: <strong>314-565-0589</strong></span>}</div>
                  </div>
                </div>
              </>
            )}

            {/* Video Guides (show in guest mode) */}
            {mode === 'guest' && (
              <div className="px-3.5">
                <div className="font-serif text-base text-sky-900 pt-2 pb-1" style={{ fontFamily: "'DM Serif Display', serif" }}>🎬 Video Guides</div>
                {prop.videos.map((v, i) => (
                  <a key={i} href={v.url} target="_blank" rel="noopener" className="flex items-center gap-2 bg-white rounded-lg px-3 py-2 mb-0.5 border border-sky-100 no-underline text-inherit">
                    <span className="text-base">▶</span><span className="text-[12px] font-semibold text-sky-800">{v.title}</span>
                  </a>
                ))}
              </div>
            )}

            <a href="https://notchcondos.guestybookings.com/" target="_blank" rel="noopener" className="block mx-3.5 my-2 rounded-xl px-3.5 py-3 flex items-center gap-2 no-underline" style={{ background: 'linear-gradient(135deg,#0ea5e9,#0284c7)' }}>
              <span className="text-3xl">🏠</span><div className="flex-1"><div className="text-sm font-bold text-sky-900">Book Your Next Stay</div><div className="text-[11px] text-teal-800">Direct booking • Best rates</div></div><span className="text-xl text-teal-800">›</span>
            </a>
          </>
        )}

        {/* ═══ MAP ═══ */}
        {tab === 'map' && (
          // Fills everything between the header and the tab bar (root is
          // 100dvh on this tab), so the phone gets a full, pannable map.
          <div className="h-full">
            <GuideMap property={prop.slug} />
          </div>
        )}

        {/* ═══ ADVENTURE ═══ */}
        {tab === 'adventure' && (
          <>
            <div className="px-4 pt-3 pb-3" style={styles.bar}><h1 className="font-serif text-2xl text-white" style={{ fontFamily: "'DM Serif Display', serif" }}>Branson Adventures</h1><p className="text-[12px] mt-0.5 text-sky-200">Theme Parks • Coasters • Museums • Outdoors</p></div>
            {sectionTitle('⭐','Featured — Silver Dollar City')}
            <div className="mx-3.5 mb-1.5 rounded-xl px-3.5 py-3" style={styles.bar}>
              <div className="flex items-center gap-2"><span className="text-xl">🎢</span><h3 className="text-base font-bold text-white">Silver Dollar City</h3></div>
              <div className="text-[12px] mt-1 text-white leading-relaxed">Outlaw Run, Time Traveler, Powder Keg, Mystic River Falls, Fire In The Hole. 12 min drive. Now: {T.sdcEvent}.</div>
              <div className="flex gap-2 mt-2">
                <a href="https://www.silverdollarcity.com/" target="_blank" rel="noopener" className="text-[11px] font-semibold px-3 py-1.5 rounded-md no-underline" style={{ background: T.accentColor, color: '#ffffff' }}>🎫 Tickets</a>
                <a href="https://www.silverdollarcity.com/theme-park/attractions/rides/" target="_blank" rel="noopener" className="text-[11px] font-semibold px-3 py-1.5 rounded-md no-underline bg-white/20 text-white">🎢 Rides</a>
              </div>
            </div>
            {sectionTitle('🏔️','Mountain Coasters & Thrills')}
            {linkCard('https://theshepherdofthehills.com/coaster/','🎢','Copperhead Mountain Coaster','Longest in Branson! 3,350 ft',['a','3,350 ft'],'Control your speed down Branson\'s longest coaster. Zip lines, ropes course & observation tower too.')}
            {linkCard('https://www.bransonalpinemountaincoaster.com/','⛰️','Runaway Mountain Coaster','Branson Mountain Adventure Park',['b','Thrilling'],'Twisting mountain coaster through the Ozark hills. Control your own speed!')}
            {linkCard('https://www.bransontracks.com/','🏎️','The Track Family Fun Parks','Go-karts, mini golf, bumper boats',['g','Family'],'Multiple tracks for all ages. Classic and high-speed go-karts, plus arcade.')}
            {linkCard('https://www.fritzsadventure.com/','🌀','Fritz\'s Adventure','Indoor ropes, climbing, 3-story slide',['p','Indoor'],'Massive indoor adventure park. Ropes course, climbing walls, slides, laser maze. Great rainy day activity!')}
            {linkCard('https://www.wonderworksbranson.com/','🧪','WonderWorks','100+ exhibits, 6D ride, laser tag',['b','All Ages'],'Upside-down building! Hands-on science exhibits, bubble lab, astronaut training, and indoor ropes.')}
            {sectionTitle('🏛️','Museums & Attractions')}
            {linkCard('https://www.titanicbranson.com/','🚢','Titanic Museum','Walk the grand staircase!',['a','Top Rated'],'World\'s largest Titanic museum. Touch an iceberg, walk the halls, hear survivor stories.')}
            {linkCard('https://www.ripleys.com/branson/','🤯','Ripley\'s Believe It or Not!','Oddities & curiosities',['p','Fun'],'Hundreds of bizarre artifacts, interactive exhibits, and the famous Odditorium.')}
            {linkCard('https://www.hollywoodwaxentertainment.com/branson/','🌟','Hollywood Wax Museum','Meet the stars!',['b','Photo Ops'],'Lifelike wax figures of your favorite celebrities. Great Instagram moments.')}
            {linkCard('https://www.aquariumattheboardwalk.com/','🐠','Aquarium at the Boardwalk','Underwater tunnel!',['b','New!'],'Walk-through underwater tunnel. Jellyfish, sharks, stingrays, and touch pools.')}
            {linkCard('https://www.bransonlanding.com/','🏙️','Branson Landing','Shopping, dining & waterfront',['b','Shopping'],'Branson\'s premier outdoor shopping, dining and entertainment district. Waterfront boardwalk, fountain shows, and live music.')}
            {sectionTitle('🌊','Nature & Outdoors')}
            {linkCard('https://dogwoodcanyon.org/','🌊','Dogwood Canyon Nature Park','10K acres • Waterfalls • Wildlife',['g','Must-See'],'Stunning Ozarks canyon with walking trails, waterfalls, bison herd, and trout fishing. Tram tours available.')}
            {linkCard('https://www.mostateparks.com/park/table-rock-state-park','🏞️','Table Rock State Park','Hiking • Swimming • Boating',['g','Free'],'Beautiful state park on Table Rock Lake. Marina, trails, picnic areas, and swim beach.')}
            {sectionTitle('🎡','Strip & Family Fun')}
            <div className="grid grid-cols-2 gap-2 px-3.5 pb-1.5">
              {[{e:'🎡',t:'Ferris Wheel',d:'The Boardwalk',l:'https://bransontracks.com/'},{e:'⚡',t:'Xtreme Racing',d:'Indoor go-karts',l:'https://www.xtremeracingcenter.com/'},{e:'🌊',t:'White Water',d:'SDC water park!',l:'https://www.silverdollarcity.com/white-water/'},{e:'🚂',t:'Scenic Railway',d:'Scenic train ride',l:'https://www.bransontrain.com/'},{e:'🦋',t:'Butterfly Palace',d:'Live butterflies!',l:'https://www.thebutterflypalace.com/'},{e:'🥏',t:'Parakeet Pete\'s',d:'Zipline + balloon',l:'https://bransonlandingattractions.com/'}].map((x,i)=>(
                <a key={i} href={x.l} target="_blank" rel="noopener" className="block bg-white rounded-lg px-3 py-2.5 border border-sky-100 no-underline text-inherit"><div className="text-xl">{x.e}</div><div className="text-[13px] font-bold text-sky-900 mt-0.5">{x.t}</div><div className="text-[11px] text-sky-700">{x.d}</div></a>
              ))}
            </div>
            <div className="mx-3.5 my-2 bg-teal-50 rounded-lg px-3 py-2 border border-teal-200">
              <div className="text-[11px] text-teal-800 font-semibold">💡 Summer Tip: Buy SDC tickets online to skip the line. After 3 PM entry is discounted. Unlimited Summer Ticket: $99 for the whole season!</div>
            </div>
          </>
        )}

        {/* ═══ FISHING ═══ */}
        {tab === 'fishing' && (
          <>
            <div className="px-4 pt-3 pb-3" style={{ background: 'linear-gradient(135deg,#082f49,#0c4a6e)' }}><h1 className="font-serif text-2xl text-white" style={{ fontFamily: "'DM Serif Display', serif" }}>Hooked on Branson</h1><p className="text-[12px] mt-0.5 text-amber-200 tracking-wide uppercase">The daily read · Table Rock &amp; Taneycomo</p>
              <span className="inline-block text-[11px] mt-1 px-2 py-0.5 rounded-full bg-white/20 text-white">🎣 {todayFormatted}</span>
            </div>
            {fishingData?.magazine ? (
              <FishingMagazine
                magazine={fishingData.magazine}
                weatherLine={
                  weather
                    ? `Sky now ${weather.now.temp}° ${weather.now.icon} ${weather.now.label}${todayWx ? ` · today ${todayWx.high}° / ${todayWx.low}°` : ""}`
                    : undefined
                }
              />
            ) : (
              <div className="mx-3.5 mb-2 rounded-xl px-3.5 py-3" style={{ background: "linear-gradient(135deg,#0c4a6e,#0ea5e9)" }}>
                <div className="text-[10px] font-semibold uppercase tracking-wide text-sky-200">Bite of the day</div>
                <div className="text-[12px] mt-1 text-blue-100 leading-relaxed">{fishingData?.biteOfDay || "Loading the outdoor desk…"}</div>
              </div>
            )}
            {sectionTitle('🏞️','Table Rock — Bass, Crappie, Walleye')}
            {linkCard('https://www.recreation.gov/camping/campgrounds/232610?tab=info','🏞️','Indian Point Public Use Area','Shore fishing • 4 min • Closest!',['g','Closest'],'Free public access. Shore fishing and boat ramp. Best for bass and crappie.')}
            {linkCard('https://rocklane.com/table-rock-lake-fishing/','🌊','Aunts Creek Access','Dock & shore • Bass/Crappie',['b','Dock'],'Public dock and shore access. Good for bass, crappie, and bluegill.')}
            {linkCard('https://www.branson.com/outdoor-activities/boat-ramps-fishing/','🤫','Viney Creek Access','Quiet • Off the beaten path • 15 min',['a','🤫 Secret'],'Hidden gem! Less crowded, great for kayak and shore fishing. Local favorite.')}
            {linkCard('https://mostateparks.com/park/table-rock-state-park','🏞️','Table Rock State Park','Marina • Ramp • Swim beach',['g','State Park'],'Full-service marina, 5-lane boat ramp, campground, and swimming beach on Table Rock.')}
            {sectionTitle('💧','Lake Taneycomo — Trout')}
            {linkCard('https://www.fallcreekrvcampground.com/','🎣','Fall Creek Marina & Trout Dock','500-ft dock • Trout • 8 min',['r','🔥 Hot'],'Your go-to for trout! Free fishing dock, tackle shop, bait, rentals. 40+ fish days possible.')}
            {linkCard('https://mdc.mo.gov/discover-nature/places/cooper-creek-access','🤫','Cooper Creek Access','ADA dock • Quiet • 10 min',['a','🤫 Secret'],'Accessible fishing dock. Less pressure than Fall Creek. Trophy trout potential.')}
            {linkCard('https://mdc.mo.gov/fishing/fishing-prospects/areas/lake-taneycomo','💧','Table Rock Dam Tailwaters','Best trout water • Wade access',['r','Trophy'],'The dam tailwaters below Table Rock Dam. World-class trout fishing. Check generation schedule!')}
            {linkCard('https://bransonlandingattractions.com/','🏙️','Branson Landing Boardwalk','Dock fishing • Downtown',['b','Urban'],'Fish right off the boardwalk downtown! Stocked rainbows eager to bite. Great for kids and casual anglers.')}
            {sectionTitle('🛶','Guide Services')}
            {linkCard('https://captainbguide.com/','🎣','Captain B Guide Service','Trout specialist • Brian\'s buddy!',['r','🔥 Pick'],'Top-notch Taneycomo trout fishing with Captain B. Tell him Summers Vacations sent you!')}
            {linkCard('https://bransonguidedfishingtrips.com/','🐟','Branson Guided Fishing Trips','USCG licensed • Bass & Trout',['b','Licensed'],'Full-time professional guides for Table Rock and Taneycomo. All equipment provided.')}
            {linkCard('https://www.focusedfishing.com/','🎯','Focused Fishing Guide Service','Full-time pro • Multi-species',['g','Pro'],'Year-round guide service. Bass, crappie, walleye, and trout trips available.')}
            {sectionTitle('🪱','Bait & Tackle')}
            {linkCard('https://www.basspro.com/shop/en/bass-pro-shops-branson','🦌','Bass Pro Shops — Branson Landing','Full fishing dept • An experience!',['r','🔥 Must'],'Legendary outdoor store with aquarium, waterfall & arcade. Everything you need plus a museum experience.')}
            {linkCard('https://www.fallcreekrvcampground.com/','🪱','Fall Creek Marina Tackle','Live bait • Licenses • 8 min',['b','Local'],'Right on Taneycomo. Live bait, tackle, fishing licenses, and local advice.')}
            {linkCard('https://www.lilleyslanding.com/','🏕️','Lilley\'s Landing','Resort • Guide service • Pro shop',['g','Resort'],'Full-service fishing resort on Taneycomo. Pro shop, guides, and lodging available.')}
            <div className="mx-3.5 my-2 bg-teal-50 rounded-lg px-3 py-2 border border-teal-200">
              <div className="text-[11px] font-bold text-teal-800">🎫 Missouri fishing license required for ages 16-64. Get one at any tackle shop or mdc.mo.gov. Trout permit also required for Taneycomo.</div>
            </div>
            <div className="mx-3.5 mb-2 bg-blue-50 rounded-lg px-3 py-2 border border-blue-200">
              <div className="text-[11px] text-blue-800"><strong>💡 Summer Tip:</strong> {fishingData?.tip || 'Fish early mornings before the heat. Table Rock topwater bite is best at sunrise. Taneycomo has no-generation windows until 1-2 PM — perfect for wading.'}</div>
            </div>
          </>
        )}

        {/* ═══ SHOWS ═══ */}
        {tab === 'shows' && (
          <>
            <div className="px-4 pt-3 pb-3" style={{ background: 'linear-gradient(135deg,#7c3aed,#6d28d9)' }}><h1 className="font-serif text-2xl text-white" style={{ fontFamily: "'DM Serif Display', serif" }}>Tonight in Branson</h1><p className="text-[12px] mt-0.5 text-amber-200 tracking-wide uppercase">Editor pick · by the clock · live board</p>
              <span className="inline-block text-[11px] mt-1 px-2 py-0.5 rounded-full bg-white/20 text-white">🎭 {todayFormatted}</span>
            </div>
            {showsData?.magazine ? (
              <ShowsMagazine magazine={showsData.magazine} showsFallback={showsData.shows || []} />
            ) : showsData?.shows ? showsData.shows.map((x:any,i:number) => {
                const tagColors: Record<string,[string,string]> = {'Classic':['a','Classic'],'Legacy':['a','Legacy'],'Family':['b','Family'],'⭐ 4.9':['b','⭐ 4.9'],'Country':['a','Country'],'Unique':['p','Unique'],'🔥 Hot':['r','🔥 Hot'],'Iconic':['a','Iconic'],'🆕 NEW!':['p','🆕 NEW!'],'Elvis':['a','Elvis'],'⭐ 4.8':['b','⭐ 4.8'],'Action':['g','Action'],'Wow!':['p','Wow!'],'Western':['g','Western'],'Lake':['b','Lake'],'Magic':['p','Magic'],'Funny':['g','Funny'],'Fun':['g','Fun'],'Patriotic':['b','Patriotic']};
                const tag = tagColors[x.tag] || ['b',x.tag];
                return linkCard(x.url, x.type==='Dinner'&&x.name.includes('Stampede')?'🐴':x.type==='Dinner'&&x.name.includes('Chuckwagon')?'🍗':x.type==='Dinner'?'🚢':x.type==='Magic'?'🪄':x.type==='Comedy'?'😂':x.type==='Experience'?'🚂':x.type==='Acrobatics'?'🤸':x.type==='Production'?'🎭':x.type==='Tribute'&&x.name.includes('Bohemian')?'🎤':x.type==='Tribute'&&x.name.includes('Legends')?'🌟':x.type==='Tribute'&&x.name.includes('Bee Gees')?'🕺':x.type==='Tribute'?'🕺':x.type==='Variety'?'🎸':'🎵', x.name, (x.time||'') + (x.venue?' • '+x.venue:'') + (x.price?' • '+x.price:''), tag, x.desc)
              }) : <div className="px-3.5 py-10 text-center text-sky-700 text-sm">Loading shows...</div>}</>
        )}

        {/* ═══ GOLF ═══ */}
        {tab === 'golf' && (
          <>
            <div className="px-4 pt-3 pb-3" style={{ background: 'linear-gradient(135deg,#2a5e3e,#1e4a30)' }}><h1 className="font-serif text-2xl text-white" style={{ fontFamily: "'DM Serif Display', serif" }}>Branson Golf Guide</h1><p className="text-[12px] mt-0.5 text-green-300">Spotlight • Rates • Tee times</p><span className="inline-block text-[11px] mt-1 px-2 py-0.5 rounded-full bg-white/20 text-white">⛳ {todayFormatted}</span></div>
            {golfData?.courses ? (<>
              {golfData.courses.filter((c:any)=>c.featured).map((c:any,i:number)=>(
                <div key={i}>
                  {sectionTitle('⛳','Spotlight — '+c.name.split(' ').slice(0,2).join(' '))}
                  <div className="mx-3.5 rounded-xl px-3.5 py-3" style={{ background: 'linear-gradient(135deg,#166534,#15803d)' }}>
                    <div className="flex items-center gap-2"><span className="text-xl">🏆</span><h3 className="text-base font-bold text-white">{c.name}</h3></div>
                    <div className="text-[12px] mt-1 text-green-200 leading-relaxed">{c.desc}</div>
                    {c.funFact && <div className="text-[11px] mt-1 text-yellow-300 px-2 py-1 rounded bg-black/20 leading-relaxed">🤯 {c.funFact}</div>}
                    <div className="flex gap-2 mt-1 flex-wrap">{c.rates && <span className="text-[11px]"><strong className="text-yellow-300">Rates</strong> {c.rates}</span>}{c.drive && <span className="text-[11px]"><strong className="text-yellow-300">{c.drive}</strong></span>}{c.par && <span className="text-[11px]"><strong className="text-yellow-300">Par {c.par}</strong> {c.yards ? c.yards+' yds' : ''}</span>}</div>
                    <div className="flex gap-2 mt-2">
                      <a href={c.url} target="_blank" rel="noopener" className="text-[11px] font-semibold px-3 py-1.5 rounded-md no-underline" style={{ background: '#f5c842', color: '#ffffff' }}>📅 Book Tee Time</a>
                      <a href={c.url} target="_blank" rel="noopener" className="text-[11px] font-semibold px-3 py-1.5 rounded-md no-underline bg-white/20 text-white">💰 Rates</a>
                    </div>
                  </div>
                </div>
              ))}
            </>) : <div className="px-3.5 py-10 text-center text-sky-700 text-sm">Loading featured course...</div>}
            {golfData?.courses ? golfData.courses.filter((c:any)=>!c.featured).map((x:any,i:number) => {
                const tagColors: Record<string,[string,string]> = {'Premium':['r','Premium'],'Top 100':['a','Top 100'],'Closest':['g','Closest'],'Top Rated':['a','Top Rated'],'⭐ 4.5':['b','⭐ 4.5'],'Nicklaus':['p','Nicklaus'],'Budget':['g','Budget'],'Great Value':['g','Great Value'],'Unique':['p','Unique']};
                const tag = tagColors[x.tag] || ['b',x.tag];
                const meta = [x.designer, x.rates, x.drive].filter(Boolean).join(' • ');
                return linkCard(x.url, x.name.includes("Payne")?'⭐':x.name.includes('Ozarks')?'🌊':x.name.includes('Buffalo')?'🏔️':x.name.includes('Ledgestone')?'⛳':x.name.includes('Branson Hills')?'🏆':x.name.includes('Top of the Rock')?'⛰️':x.name.includes('Cliffhangers')?'🧗':x.name.includes('Thousand')?'🏙️':x.name.includes('Holiday')?'🌄':'🥾', x.name, meta || x.tag, tag, x.desc)
              }) : <div className="px-3.5 py-10 text-center text-sky-700 text-sm">Loading golf courses...</div>}
            <div className="mx-3.5 my-2 bg-teal-50 rounded-lg px-3 py-2 border border-teal-200">
              <div className="text-[11px] text-teal-800 font-semibold">💡 {golfData?.tip || 'Weekday tee times save $50-100+. Book 30 days ahead for Big Cedar courses.'}</div>
            </div>
          </>
        )}

        {/* ═══ DINING ═══ */}
        {tab === 'dining' && (
          <>
            <div className="px-4 pt-3 pb-3" style={{ background: 'linear-gradient(135deg,#be123c,#e11d48)' }}><h1 className="font-serif text-2xl text-white" style={{ fontFamily: "'DM Serif Display', serif" }}>Branson Dining</h1><p className="text-[12px] mt-0.5 text-red-300">Restaurants • Bars • Waterfront</p></div>
            {diningData?.restaurants ? diningData.restaurants.map((x:any,i:number) => {
                const tagColors: Record<string,[string,string]> = {'Host Pick':['a','Host Pick'],'Scenic':['b','Scenic'],'Casual':['g','Casual'],'Fun Vibe':['g','Fun Vibe'],'🔥 Closest!':['r','🔥 Closest!'],'Crazy Fun':['a','Crazy Fun'],'Tiki Bar':['b','Tiki Bar'],'Hot Spot':['r','Hot Spot'],'Worth the Drive':['b','Worth the Drive'],'Sweet Treat':['g','Sweet Treat']};
                const tag = tagColors[x.tag] || ['g',x.tag];
                return linkCard(x.url, x.name.includes('White River')?'🥩':x.name.includes("Big D")?'🍖':x.name.includes('Osage')?'🏔️':x.name.includes('Buffalo Bar')?'🍔':x.name.includes('Tall Tales')?'🎪':x.name.includes('Lake House')?'🍹':x.name.includes('Cheeky')?'🐒':x.name.includes('Rock Lane')?'🏖️':x.name.includes('Flaming')?'🔥':x.name.includes('Laketime')?'🌅':'🍦', x.name, x.cuisine + ' • ' + x.price, tag, x.desc)
              }) : <div className="px-3.5 py-10 text-center text-sky-700 text-sm">Loading dining...</div>}
          </>
        )}

        {/* ═══ CONTACT ═══ */}
        {tab === 'contact' && isWhistle && (
          <>
            <div className="px-4 pt-3 pb-3" style={{ background: 'linear-gradient(135deg,#0c4a6e,#0ea5e9)' }}>
              <h1 className="font-serif text-2xl text-yellow-300" style={{ fontFamily: "'DM Serif Display', serif" }}>Contact Your Hosts</h1>
              <p className="text-[12px] mt-0.5 text-sky-200">Brian &amp; Chantel</p>
            </div>
            <div className="mx-3.5 mt-3 rounded-xl px-4 py-5 text-center bg-white border border-sky-100">
              <div className="text-[13px] font-semibold text-sky-900">While you&apos;re staying with us</div>
              <p className="text-[13px] mt-2 text-sky-800 leading-relaxed">If you need anything, message us right here in your booking conversation. We&apos;ll get back to you as soon as we can.</p>
              <p className="text-[13px] mt-3 text-sky-900">— Brian &amp; Chantel</p>
            </div>
            <div className="mx-3.5 my-2 bg-teal-50 rounded-lg px-3 py-2 border border-teal-200">
              <div className="text-[11px] text-teal-800">For emergencies, call 911 first. For urgent but non-life-threatening issues, the urgent care info is in the Guide tab under Emergency Info.</div>
            </div>
          </>
        )}
        {tab === 'contact' && !isWhistle && (
          <>
            <div className="px-4 pt-3 pb-3" style={{ background: 'linear-gradient(135deg,#0c4a6e,#0ea5e9)' }}>
              <h1 className="font-serif text-2xl text-yellow-300" style={{ fontFamily: "'DM Serif Display', serif" }}>Contact Your Host</h1>
              <p className="text-[12px] mt-0.5 text-sky-200">Brian Summers — here to help 24/7</p>
            </div>
            <div className="mx-3.5 mt-3 rounded-xl px-4 py-5 text-center" style={{ background: 'linear-gradient(135deg,#0ea5e9,#0284c7)' }}>
              <div className="text-5xl mb-2">📞</div>
              <div className="text-[13px] font-semibold uppercase tracking-wider text-teal-800">Call or Text Anytime</div>
              <a href="tel:3145650589" className="block text-3xl font-extrabold text-stone-900 mt-1 no-underline tracking-wider">314-565-0589</a>
              <div className="text-[12px] mt-2 text-teal-800">Feel free to reach out with any questions, issues, or if you need anything during your stay. I'm here to make your vacation great!</div>
            </div>
            <div className="mx-3.5 mt-2 bg-white rounded-xl px-4 py-3 border border-sky-100">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xl">✉️</span>
                <a href="mailto:summersvacationsllc@gmail.com" className="text-[13px] font-semibold text-blue-600">summersvacationsllc@gmail.com</a>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xl">👨‍🚒</span>
                <div className="text-[12px] text-sky-900">Brian Summers — Firefighter/Paramedic, {new Date().getFullYear() - 2000} years. Your safety and comfort are my priority.</div>
              </div>
            </div>
            <div className="mx-3.5 my-2 bg-teal-50 rounded-lg px-3 py-2 border border-teal-200">
              <div className="text-[11px] text-teal-800">💡 For emergencies, call 911 first. For urgent but non-life-threatening issues, the urgent care info is in the Guide tab under Emergency Info.</div>
            </div>
          </>
        )}

      </div>

        {/* Tab Bar — Checkout removed; procedures live under Guide → Check In / Check Out */}
      <div className="overflow-x-auto flex-shrink-0" style={styles.tabBar}>
        <div className="flex h-[60px] pb-1" style={{ minWidth: 'fit-content' }}>
          {tabBtn('home','M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z','Home')}
          {mode === 'guest' && tabBtn('guide','M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z','Guide')}
          {tabBtn('map','M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z','Map')}
          {tabBtn('adventure','M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10zM16.24 7.76l-2.12 6.36-6.36 2.12 2.12-6.36 6.36-2.12z','Adventure')}
          {tabBtn('fishing','M18 12v-3M6 12v-3M3 9h18v3M8 18a4 4 0 0 0 8 0','Fishing')}
          {tabBtn('shows','M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z','Shows')}
          {tabBtn('golf','M14.5 2C15 3.5 15 5 14.5 6.5M9 16.8V20M9 4L20 7v8L9 10.5','Golf')}
          {tabBtn('dining','M18 8h1a4 4 0 0 1 0 8h-1M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z','Dining')}
          {tabBtn('contact','M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z','Contact')}
        </div>
      </div>
    </div>
  );
}