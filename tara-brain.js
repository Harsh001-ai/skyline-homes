// Tara Intelligent Concierge Engine for Skyline Homes (Worli, Mumbai)
// Zero external dependencies, zero eval(), zero AI model names.
// Answers live property/inventory/EMI/booking queries, Mumbai real estate & home-buying
// questions, safe arithmetic, live IST time/date, general conversation, and emits 3D actions.

export const MIN_FLOOR = 2;
export const MAX_FLOOR = 20;

export const WINGS = {
  A: { key: 'A', label: 'Unit A', facing: 'Sea Link & Arabian Sea', premiumCr: 0.65, desc: 'Unobstructed West-facing Bandra–Worli Sea Link & Arabian Sea sunset views' },
  B: { key: 'B', label: 'Unit B', facing: 'Worli Skyline & Metro', premiumCr: 0.0, desc: 'Panoramic city skyline, Metro Line 3 & illuminated Worli high-rises' },
  C: { key: 'C', label: 'Unit C', facing: 'Central Park & Bay', premiumCr: 0.28, desc: 'Calm green views overlooking Central Park, fountain plaza & Mahim Bay' },
};

export const LANDMARKS = {
  park: { id: 'park', name: 'Central Park', time: '1 min walk', desc: 'Manicured lawns, jogging track, pavilion gazebo, fountain pond & uplighted trees right beside the tower.' },
  metro: { id: 'metro', name: 'Worli Metro Station (Line 3)', time: '2 min walk', desc: 'Elevated covered sky-canopy walkway directly connects to the station for fast North–South Mumbai commutes.' },
  police: { id: 'police', name: 'Worli Police Station', time: '3 min drive', desc: 'Round-the-clock civic safety presence on the adjacent avenue.' },
  hospital: { id: 'hospital', name: 'City Multi-Specialty Hospital', time: '4 min drive', desc: '24/7 emergency bay, ambulance access & specialist care minutes away.' },
  airport: { id: 'airport', name: 'Intl. Airport (CSMIA)', time: '20 min drive', desc: 'Quick drive via Bandra–Worli Sea Link / Western Express Highway & Metro Line 3.' },
};

export const ROOM_SPECS = {
  living: { name: 'Living & Dining', size: `19'6" × 12'0"`, details: 'Italian Statuario satin-matte marble flooring, fluted walnut TV accent wall, modular L-shaped sofa (click it to switch color!), warm cove lighting, sheer + blackout drapes.' },
  kitchen: { name: 'Modular Kitchen', size: `10'0" × 8'6"`, details: 'Dark quartz/granite countertop, matte charcoal & warm-wood cabinetry with brushed-brass handles, under-cabinet LED strips, built-in hob & chimney, stainless sink, breakfast bar.' },
  bedroom1: { name: 'Master Bedroom (Bedroom 1)', size: `14'0" × 11'6"`, details: 'European oak flooring, upholstered king bed, fluted wood headboard with pendant lamps, full-height tinted-glass LED sliding wardrobe, teak paneled door.' },
  bedroom2: { name: 'Guest Bedroom (Bedroom 2)', size: `12'0" × 10'6"`, details: 'European oak flooring, queen bed, matching nightstands, woven area rug, sliding wardrobe, compact study desk, sheer curtains.' },
  balcony: { name: 'Sea-View Balcony', size: `22'0" × 5'6"`, details: 'Anti-skid teak wood deck, frameless glass railing with brushed-steel handrail, rattan lounge seating, warm sconces, panoramic Worli & Sea Link views.' },
};

export function getUnitInfo(floorNum, wingKey = 'A', bookings = []) {
  const f = Math.min(MAX_FLOOR, Math.max(MIN_FLOOR, Math.round(Number(floorNum) || 12)));
  const w = WINGS[String(wingKey || 'A').toUpperCase()] || WINGS.A;
  const isPent = f >= 18;
  const isHigh = f >= 14;
  const tier = isPent ? '2 BHK Penthouse' : (isHigh ? '2 BHK Sky Luxe' : '2 BHK Luxe');
  const areaSqft = isPent ? 1085 : (isHigh ? 1020 : 980);
  const floorRiseCr = (f - MIN_FLOOR) * 0.12;
  const priceCr = +(4.6 + floorRiseCr + w.premiumCr).toFixed(2);
  const pricePerSqft = Math.round((priceCr * 1e7) / areaSqft);
  const bookedCount = bookings.filter((b) => b.status !== 'cancelled' && Number(b.floor) === f && b.unitWing === w.key).length;
  const baseStatus = f % 7 === 0 ? 'Sold' : (f % 3 === 0 ? 'Limited' : 'Available');
  const status = bookedCount > 0 && baseStatus === 'Available' ? 'Limited' : baseStatus;
  return {
    floor: f,
    wing: w.key,
    unitLabel: w.label,
    tier,
    areaSqft,
    facing: w.facing,
    wingDesc: w.desc,
    priceCr,
    priceLabel: `₹${priceCr.toFixed(2)} Cr`,
    pricePerSqft,
    status,
    bookedCount,
  };
}

export function calculateEmi(principalRupees, annualRatePct = 8.5, years = 20) {
  const P = Math.max(100000, Number(principalRupees) || 0);
  const r = Math.max(0, Number(annualRatePct) || 8.5) / 12 / 100;
  const n = Math.max(12, Math.round((Number(years) || 20) * 12));
  const emi = r > 0 ? (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1) : P / n;
  const total = emi * n;
  const interest = total - P;
  return { P, annualRatePct, years, emi, total, interest };
}

export function formatINR(rupees) {
  return `₹${Math.round(rupees).toLocaleString('en-IN')}`;
}

export function formatINRShort(rupees) {
  if (rupees >= 1e7) return `₹${(rupees / 1e7).toFixed(2)} Cr`;
  if (rupees >= 1e5) return `₹${(rupees / 1e5).toFixed(2)} L`;
  return formatINR(rupees);
}

// ---------------------------------------------------------------------------
// Safe arithmetic parser (recursive descent — strictly NO eval / Function!)
// Supports +, -, *, /, %, ^, parentheses, lakh/crore/cr/l/k multipliers.
// ---------------------------------------------------------------------------
function tryEvaluateMath(raw) {
  const txt = String(raw || '').toLowerCase()
    .replace(/,/g, '')
    .replace(/[₹$]/g, '')
    .replace(/\bcrores?\b|\bcr\b/g, '*10000000')
    .replace(/\blakhs?\b|\blacs?\b/g, '*100000')
    .replace(/\bpercent\b/g, '*0.01')
    .replace(/×/g, '*')
    .replace(/÷/g, '/');

  // Extract a clean math expression substring
  const match = txt.match(/(?:what(?:'s| is)|calculate|compute|kitna hoga|equals?|=)?\s*([\d.\s+\-*/%()^]+)/);
  if (!match) return null;
  const expr = match[1].trim();
  if (!/\d/.test(expr) || !/[+\-*/%^]/.test(expr)) return null;
  // Avoid triggering on dates like 10/12/2026 or phone numbers
  if (/^\d{7,}$/.test(expr.replace(/\s+/g, ''))) return null;
  if (!/^[\d.\s+\-*/%()^]+$/.test(expr)) return null;

  let pos = 0;
  const skipWs = () => { while (pos < expr.length && expr[pos] === ' ') pos++; };
  const parseExpr = () => {
    let val = parseTerm();
    skipWs();
    while (pos < expr.length && (expr[pos] === '+' || expr[pos] === '-')) {
      const op = expr[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
      skipWs();
    }
    return val;
  };
  const parseTerm = () => {
    let val = parsePower();
    skipWs();
    while (pos < expr.length && (expr[pos] === '*' || expr[pos] === '/' || expr[pos] === '%')) {
      const op = expr[pos++];
      const rhs = parsePower();
      if (op === '*') val *= rhs;
      else if (op === '/') val = rhs === 0 ? NaN : val / rhs;
      else val = (val / 100) * rhs;
      skipWs();
    }
    return val;
  };
  const parsePower = () => {
    let val = parseUnary();
    skipWs();
    if (pos < expr.length && expr[pos] === '^') {
      pos++;
      val = Math.pow(val, parsePower());
    }
    return val;
  };
  const parseUnary = () => {
    skipWs();
    if (expr[pos] === '-') { pos++; return -parseUnary(); }
    if (expr[pos] === '+') { pos++; return parseUnary(); }
    return parsePrimary();
  };
  const parsePrimary = () => {
    skipWs();
    if (expr[pos] === '(') {
      pos++;
      const v = parseExpr();
      skipWs();
      if (expr[pos] !== ')') return NaN;
      pos++;
      return v;
    }
    const start = pos;
    while (pos < expr.length && /[\d.]/.test(expr[pos])) pos++;
    if (pos === start) return NaN;
    return Number(expr.slice(start, pos));
  };

  const result = parseExpr();
  skipWs();
  if (pos !== expr.length || !Number.isFinite(result)) return null;
  return { expr: expr.replace(/\s+/g, ' '), result };
}

// ---------------------------------------------------------------------------
// Language, Script, Lead Score & Context Extraction
// ---------------------------------------------------------------------------
export function detectLanguage(text) {
  const s = String(text || '');
  if (/[\u0900-\u097F]/.test(s)) return 'hi';
  if (/\b(mujhe|chahiye|dekhna|kya|kitna|kitni|kimat|daam|batao|bataiye|kab|kahan|kaisa|kaisi|hai|hain|nahi|karna|karo|dikhao|dikhaye|hum|aap|mera|meri|mere|ghar|khareed|lena|mil|sakta|sakti|bahut|accha|achha|thik|theek|shukriya|dhanyavad|namaste|kaise|kya\s+hal)\b/i.test(s)) {
    return 'hinglish';
  }
  return 'en';
}

export function scoreLeadIntent(text) {
  const s = String(text || '').toLowerCase();
  const hot = /\b(today|tomorrow|this week|weekend|monday|tuesday|wednesday|thursday|friday|saturday|visit|book|schedule|call me|ready to buy|buy now|token|site visit|within 30|urgent|aaj|kal|parso|milna|dekhna hai|book kar|final)\b/i.test(s)
    || /आज|कल|विजिट|बुक|खरीद|कॉल/.test(text);
  const cold = /\b(just looking|just browsing|only looking|next year|1 year|2 years|3 years|someday|not interested|no thanks|spam|test|joke|time pass|sirf dekh|baad mein)\b/i.test(s);
  if (hot) return 'HOT';
  if (cold) return 'COLD';
  return 'WARM';
}

function extractFloorAndWing(text, history = [], fallbackFloor = 12, fallbackWing = 'A') {
  const pick = (str) => {
    const fMatch = str.match(/\bfloor\s*(\d{1,2})\b|\b(\d{1,2})(?:st|nd|rd|th)?\s*floor\b|\bmanzil\s*(\d{1,2})\b|मंज़िल\s*(\d{1,2})|फ्लोर\s*(\d{1,2})/i);
    const wMatch = str.match(/\b(?:unit|wing|tower)\s*([abc])\b|\b([abc])\s*wing\b/i);
    const floor = fMatch ? Number(fMatch[1] || fMatch[2] || fMatch[3] || fMatch[4] || fMatch[5]) : null;
    const wing = wMatch ? (wMatch[1] || wMatch[2]).toUpperCase() : null;
    return {
      floor: floor && floor >= MIN_FLOOR && floor <= MAX_FLOOR ? floor : null,
      wing,
    };
  };

  let res = pick(String(text || ''));
  if (!res.floor || !res.wing) {
    // Check recent conversation history for pronoun follow-ups ("and its EMI?", "is it available?")
    for (let i = history.length - 1; i >= Math.max(0, history.length - 6); i--) {
      const h = pick(String(history[i]?.text || ''));
      if (!res.floor && h.floor) res.floor = h.floor;
      if (!res.wing && h.wing) res.wing = h.wing;
      if (res.floor && res.wing) break;
    }
  }
  return {
    floor: res.floor || fallbackFloor,
    wing: res.wing || fallbackWing,
    explicitFloor: Boolean(pick(String(text || '')).floor),
    explicitWing: Boolean(pick(String(text || '')).wing),
  };
}

function extractEmiParams(text) {
  const s = String(text || '').toLowerCase().replace(/,/g, '');
  let amount = null;
  const crMatch = s.match(/(\d+(?:\.\d+)?)\s*(?:crores?|cr)\b/);
  const lMatch = s.match(/(\d+(?:\.\d+)?)\s*(?:lakhs?|lacs?|l)\b/);
  if (crMatch) amount = Number(crMatch[1]) * 1e7;
  else if (lMatch) amount = Number(lMatch[1]) * 1e5;

  const rateMatch = s.match(/(\d+(?:\.\d+)?)\s*%/);
  const rate = rateMatch ? Math.min(20, Math.max(4, Number(rateMatch[1]))) : 8.5;

  const yrMatch = s.match(/(\d{1,2})\s*(?:years?|yrs?|saal)\b/);
  const years = yrMatch ? Math.min(35, Math.max(1, Number(yrMatch[1]))) : 20;

  return { amount, rate, years };
}

function pickLocalized(lang, en, hinglish, hi) {
  if (lang === 'hi') return hi || hinglish || en;
  if (lang === 'hinglish') return hinglish || en;
  return en;
}

// ---------------------------------------------------------------------------
// Live Context Builder (injected into LLM system prompt when brain.mjs works)
// ---------------------------------------------------------------------------
export function buildRichSystemPrompt({ bookings = [], floor = 12, wing = 'A', userMessage = '' } = {}) {
  const u = getUnitInfo(floor, wing, bookings);
  const codeMatch = String(userMessage).match(/\bSKY-[A-Z0-9]{4}\b/i);
  let bookingCtx = '';
  if (codeMatch) {
    const code = codeMatch[0].toUpperCase();
    const b = bookings.find((x) => (x.confirmationCode || '').toUpperCase() === code);
    bookingCtx = b
      ? `\nLive booking lookup for ${code}: ${b.name}, status=${b.status}, slot=${b.time}, flat=${b.flatType}, floor=${b.floor || 'TBD'}, wing=${b.unitWing || 'TBD'}.`
      : `\nLive booking lookup for ${code}: No matching booking found.`;
  }

  return `You are Tara, the intelligent, warm, sharp concierge at Skyline Homes in Worli, Mumbai.
You can answer ANY question — property details, live pricing, EMI math, Mumbai real estate (stamp duty, RERA, home loans, Vaastu, commute, ROI), neighborhood connectivity, booking status, general conversation, math, advice, and friendly banter — naturally and accurately.

LIVE SKYLINE HOMES FACTS:
- Residences: Sea-facing 2 BHK & 3 BHK flats in Worli, Mumbai (Floors 2–20).
- Currently viewed unit: Floor ${u.floor} · ${u.unitLabel} (${u.facing}) · ${u.tier} · ${u.areaSqft} sq.ft · ${u.priceLabel} · Status: ${u.status}.
- Pricing formula: ₹4.60 Cr base (Floor 2) + ₹0.12 Cr per floor rise + Wing premium (Unit A Sea Link & Arabian Sea +₹0.65 Cr; Unit B Worli Skyline & Metro +₹0 Cr; Unit C Central Park & Bay +₹0.28 Cr).
- Carpet Area: 980 sq.ft (Floors 2–13), 1,020 sq.ft (Floors 14–17), 1,085 sq.ft (Floors 18–20 Penthouse).
- 2 BHK Room Dimensions: Living & Dining 19'6" × 12'0", Modular Kitchen 10'0" × 8'6", Master Bedroom 14'0" × 11'6", Guest Bedroom 12'0" × 10'6", Sea-View Balcony 22'0" × 5'6".
- Amenities: Double-height travertine lobby, panoramic glass lift, landscaped podium garden & fountain, Atelier Café, solar EV charging hub, smart bus shelter, Metro sky-canopy walkway, Italian marble living floors, European oak bedrooms, interactive teak paneled doors, LED tinted-glass wardrobes.
- Connectivity: Central Park (1 min walk), Worli Metro Line 3 (2 min walk), Police Station (3 min drive), City Hospital (4 min drive), Intl. Airport (20 min drive).
- Visits: Monday to Saturday, 10 AM to 6 PM. Discounts, bespoke 3 BHK pricing, final possession dates & legal terms are confirmed by the owner.
- Interactive 3D Tour: You can offer to send visitors up the glass lift, to specific rooms/floors/wings, landmarks, time-of-day (morning/sunset/night), Floor Plan & EMI modal, or Visit Booking modal.${bookingCtx}

Rules:
- Match the user's EXACT language & script (English, Hinglish, or Hindi Devanagari).
- Be concise (2–4 crisp sentences), warm, intelligent, and calm even with upset visitors.
- Never mention being an AI model or any model name.

Score the visitor:
- HOT: wants to visit, buy, book, or get a call within 30 days.
- WARM: real buyer with no date or 1–6 months away.
- COLD: browsing, >6 months away, or unrelated/general chat.

Respond with ONLY valid JSON:
{"score":"WARM","reply":"your reply","offerLift":false,"offerBook":false}`;
}

// ---------------------------------------------------------------------------
// Main Instant Intelligent Brain (always available, < 50 ms!)
// ---------------------------------------------------------------------------
export function generateIntelligentReply({
  message,
  history = [],
  bookings = [],
  leads = [],
  currentFloor = 12,
  currentWing = 'A',
  isChat = true,
}) {
  const txt = String(message || '').trim();
  const lower = txt.toLowerCase();
  const lang = detectLanguage(txt);
  const score = scoreLeadIntent(txt);
  const ctx = extractFloorAndWing(txt, history, currentFloor, currentWing);
  const unit = getUnitInfo(ctx.floor, ctx.wing, bookings);

  let reply = '';
  let offerLift = false;
  let offerBook = false;
  let action = null;

  // 1. Live Booking Status Lookup (SKY-XXXX)
  const codeMatch = txt.match(/\bSKY-[A-Z0-9]{4}\b/i);
  if (codeMatch) {
    const code = codeMatch[0].toUpperCase();
    const bk = bookings.find((b) => (b.confirmationCode || '').toUpperCase() === code);
    if (bk) {
      const fLabel = bk.floor ? `Floor ${bk.floor}${bk.unitWing ? ` · Unit ${bk.unitWing}` : ''}` : bk.flatType;
      reply = pickLocalized(
        lang,
        `Found your booking ${code}! Name: ${bk.name} · Unit: ${fLabel} · Slot: ${bk.time} · Status: ${bk.status.toUpperCase()}.${bk.ownerNote ? ` Owner note: ${bk.ownerNote}` : ' Our team will confirm shortly.'}`,
        `Aapki booking ${code} mil gayi! Naam: ${bk.name} · Flat: ${fLabel} · Slot: ${bk.time} · Status: ${bk.status.toUpperCase()}.${bk.ownerNote ? ` Note: ${bk.ownerNote}` : ''}`,
        `आपकी बुकिंग ${code} मिल गई है! नाम: ${bk.name} · यूनिट: ${fLabel} · समय: ${bk.time} · स्टेटस: ${bk.status.toUpperCase()}।`
      );
      offerBook = false;
    } else {
      reply = pickLocalized(
        lang,
        `I couldn't find a booking with code ${code}. Double-check the 4 characters after SKY-, or tap "Book a visit" to schedule a fresh slot.`,
        `Mujhe ${code} code se koi booking nahi mili. Ek baar code check kar lein ya "Book a visit" se nayi slot book karein.`,
        `${code} कोड से कोई बुकिंग नहीं मिली। कृपया कोड दोबारा जाँचें या नई विजिट बुक करें।`
      );
      offerBook = true;
    }
    return isChat ? { reply, score: 'HOT', offerLift, offerBook, action, smartEngine: true } : { reply, score: 'HOT' };
  }

  // 2. Angry / Frustrated Customer De-escalation
  if (/\b(scam|fraud|cheat|worst|terrible|stupid|useless|horrible|angry|rubbish|bakwas|bekar|pagal|loot|waste of time)\b/i.test(lower)) {
    reply = pickLocalized(
      lang,
      `I hear your frustration and I'm truly sorry for any inconvenience. You deserve clear, honest answers — tell me what went wrong or share your preferred time (Mon–Sat, 10 AM–6 PM) so the owner can speak with you directly.`,
      `Aapki naraazgi samajh aa rahi hai aur iske liye maafi chahti hoon. Aapko bilkul saaf jankari milni chahiye — bataiye kya dikkat hui ya apna time batayein taaki owner seedhe aapse baat karein.`,
      `आपकी परेशानी के लिए मैं दिल से माफ़ी चाहती हूँ। कृपया बताएं क्या समस्या आई — आप चाहें तो सोमवार से शनिवार (सुबह 10–शाम 6) के बीच कॉल/विजिट का समय बता सकते हैं, ओनर सीधे बात करेंगे।`
    );
    offerBook = true;
    return isChat ? { reply, score: score === 'COLD' ? 'WARM' : score, offerLift, offerBook, action, smartEngine: true } : { reply, score: 'WARM' };
  }

  // 3. Direct 3D Tour / Time of Day / Navigation Commands
  if (/\b(take (?:the |a )?tour|start tour|film tour|full tour|tour dikhao)\b/i.test(lower)) {
    action = { type: 'startTour' };
    reply = pickLocalized(
      lang,
      `Starting the 60-second cinematic tour now — outside arrival, lobby, glass lift, 2 BHK residence, and morning-to-night views. Sit back and enjoy!`,
      `Abhi 60-second cinematic tour shuru kar rahi hoon — bahar se lobby, glass lift, 2 BHK flat aur subah se raat ka view!`,
      `अब 60-सेकंड का सिनेमैटिक टूर शुरू हो रहा है — बाहर से लॉबी, ग्लास लिफ्ट, 2 BHK फ्लैट और सुबह से रात तक का नज़ारा!`
    );
    return isChat ? { reply, score: 'HOT', offerLift: false, offerBook: true, action, smartEngine: true } : { reply, score: 'HOT' };
  }

  if (/\b(night view|night mode|sunset|evening|golden hour|morning view|daylight|sunrise|raat|subah|shaam)\b/i.test(lower)) {
    let t = 0.28; let label = 'bright morning daylight';
    if (/\b(night|raat)\b|रात/.test(lower)) { t = 0.88; label = 'Worli night skyline lighting'; }
    else if (/\b(sunset|evening|golden|shaam)\b|शाम/.test(lower)) { t = 0.72; label = 'golden-hour Arabian Sea sunset'; }
    action = { type: 'setTime', time: t };
    reply = pickLocalized(
      lang,
      `Switching the lighting to ${label}! Look at how the sea, windows, and tower glow transform.`,
      `Lighting ko ${label} par set kar diya hai! Dekhiye views kitne sundar lag rahe hain.`,
      `लाइटिंग को ${label} पर बदल दिया गया है!`
    );
    return isChat ? { reply, score, offerLift: true, offerBook: false, action, smartEngine: true } : { reply, score };
  }

  if (/\b(open (?:all )?doors|close (?:all )?doors|darwaza|door)\b/i.test(lower) && !/\b(front|lobby|entry)\b/i.test(lower)) {
    const open = !/\bclose|band\b/i.test(lower);
    action = { type: 'toggleDoors', open };
    reply = pickLocalized(
      lang,
      open ? `Opened all the paneled teak doors inside the 2 BHK flat so you can walk straight through every room.` : `Closed all interior flat doors neatly.`,
      open ? `2 BHK ke sabhi teak doors khol diye hain — ab aap aaram se sabhi kamron mein ja sakte hain.` : `Sabhi interior doors band kar diye hain.`,
      open ? `2 BHK के सभी दरवाज़े खोल दिए गए हैं।` : `सभी दरवाज़े बंद कर दिए गए हैं।`
    );
    return isChat ? { reply, score, offerLift: false, offerBook: false, action, smartEngine: true } : { reply, score };
  }

  // 4. Landmark Focus / Connectivity Queries
  const lmHit = Object.entries(LANDMARKS).find(([k]) =>
    (k === 'park' && /\b(park|garden|jog|walk|green)\b/i.test(lower))
    || (k === 'metro' && /\b(metro|train|station|line 3|subway)\b/i.test(lower))
    || (k === 'police' && /\b(police|safety|security|station|cops)\b/i.test(lower))
    || (k === 'hospital' && /\b(hospital|medical|doctor|emergency|clinic|ambulance)\b/i.test(lower))
    || (k === 'airport' && /\b(airport|flight|csmia|plane|fly)\b/i.test(lower))
  );
  if (/\b(connectivity|nearby|near|around|distance|how far|commute|neighbourhood|neighborhood|aas paas|kitni door)\b/i.test(lower) && !lmHit) {
    reply = pickLocalized(
      lang,
      `Skyline Homes has unmatched Worli connectivity: Central Park (1 min walk), Worli Metro Line 3 (2 min walk), Police Station (3 min drive), City Hospital (4 min drive), and Intl. Airport (20 min drive via the Sea Link). Ask me about any landmark and I'll fly the camera straight there!`,
      `Skyline Homes ki Worli connectivity zabardast hai: Central Park (1 min walk), Metro Station Line 3 (2 min walk), Police Station (3 min drive), City Hospital (4 min drive), aur Intl. Airport (20 min drive). Kisi bhi jagah ka naam batayein, camera wahan le chalti hoon!`,
      `स्काईलाइन होम्स, वर्ली से सभी ज़रूरी जगहें पास हैं: सेंट्रल पार्क (1 मिनट पैदल), मेट्रो स्टेशन (2 मिनट पैदल), पुलिस स्टेशन (3 मिनट ड्राइव), सिटी हॉस्पिटल (4 मिनट ड्राइव), और इंटरनेशनल एयरपोर्ट (20 मिनट ड्राइव)।`
    );
    return isChat ? { reply, score, offerLift: false, offerBook: true, action, smartEngine: true } : { reply, score };
  }
  if (lmHit && !/\bbalcon(y|ies)\b/i.test(lower) && !/बालकनी/.test(txt)) {
    const [id, lm] = lmHit;
    action = { type: 'focusLandmark', landmark: id };
    reply = pickLocalized(
      lang,
      `${lm.name} is just ${lm.time} from Skyline Homes. ${lm.desc} I'm framing it for you right now!`,
      `${lm.name} Skyline Homes se sirf ${lm.time} hai. ${lm.desc} Camera wahan le ja rahi hoon!`,
      `${lm.name} स्काईलाइन होम्स से केवल ${lm.time} की दूरी पर है। कैमरा अभी वहीं दिखा रहा है!`
    );
    return isChat ? { reply, score, offerLift: false, offerBook: true, action, smartEngine: true } : { reply, score };
  }

  // 5. EMI & Down Payment Calculator
  if (/\b(emi|loan|mortgage|interest|tenure|down payment|downpayment|monthly payment|installment|kist|byaj)\b/i.test(lower)) {
    const ep = extractEmiParams(txt);
    const homePrice = ep.amount ? ep.amount / 0.8 : unit.priceCr * 1e7;
    const loanPrincipal = ep.amount || Math.round(unit.priceCr * 1e7 * 0.8);
    const downPayment = Math.max(0, homePrice - loanPrincipal);
    const calc = calculateEmi(loanPrincipal, ep.rate, ep.years);
    action = { type: 'openModal', modal: 'emi' };
    reply = ep.amount
      ? pickLocalized(
          lang,
          `For a ${formatINRShort(loanPrincipal)} loan at ${ep.rate}% over ${ep.years} years: Monthly EMI is ${formatINR(calc.emi)}, total interest ${formatINRShort(calc.interest)}, total payable ${formatINRShort(calc.total)}. I've opened the live EMI Calculator so you can tweak the sliders!`,
          `${formatINRShort(loanPrincipal)} loan (${ep.rate}%, ${ep.years} saal) par monthly EMI ${formatINR(calc.emi)} hogi (total interest ${formatINRShort(calc.interest)}). Maine live EMI Calculator khol diya hai!`,
          `${formatINRShort(loanPrincipal)} लोन (${ep.rate}%, ${ep.years} वर्ष) पर मासिक EMI ${formatINR(calc.emi)} और कुल ब्याज ${formatINRShort(calc.interest)} होगा। मैंने लाइव EMI कैलकुलेटर खोल दिया है!`
        )
      : pickLocalized(
          lang,
          `For Floor ${unit.floor} · ${unit.unitLabel} (${unit.priceLabel}), with 20% down payment (${formatINRShort(downPayment)}) and an 80% loan (${formatINRShort(loanPrincipal)}) at ${ep.rate}% for ${ep.years} years: Monthly EMI is ${formatINR(calc.emi)} (total interest ${formatINRShort(calc.interest)}). Opening the EMI Calculator now — actual bank terms are confirmed at your visit.`,
          `Floor ${unit.floor} · ${unit.unitLabel} (${unit.priceLabel}) ke liye 20% down payment (${formatINRShort(downPayment)}) aur 80% loan (${formatINRShort(loanPrincipal)}) @ ${ep.rate}% / ${ep.years} saal par monthly EMI ${formatINR(calc.emi)} aayegi. Maine EMI Calculator khol diya hai!`,
          `फ्लोर ${unit.floor} · ${unit.unitLabel} (${unit.priceLabel}) के लिए 20% डाउन पेमेंट (${formatINRShort(downPayment)}) और 80% लोन (${formatINRShort(loanPrincipal)}) पर ${ep.rate}% दर व ${ep.years} वर्ष में मासिक EMI ${formatINR(calc.emi)} होगी।`
        );
    return isChat ? { reply, score: 'HOT', offerLift: false, offerBook: true, action, smartEngine: true } : { reply, score: 'HOT' };
  }

  // 6. Stamp Duty, Registration, GST, RERA & Legal / Buying Guide
  if (/\b(stamp duty|registration|gst|tax|hidden cost|other charges|rera|carpet area|built.?up|super built|oc|possession|legal|title|agreement|paperwork)\b/i.test(lower)) {
    if (/\b(carpet|built.?up|super built)\b/i.test(lower)) {
      reply = pickLocalized(
        lang,
        `RERA carpet area is the actual usable floor area inside your apartment walls (excluding balconies & common corridors). At Skyline Homes, 2 BHK carpet areas are 980 sq.ft (Floors 2–13), 1,020 sq.ft (Floors 14–17), and 1,085 sq.ft (Floors 18–20 Penthouse).`,
        `RERA carpet area woh asli usable jagah hoti hai jo flat ki deewaron ke andar aati hai. Skyline Homes mein 2 BHK carpet area 980 sq.ft (Floors 2–13), 1,020 sq.ft (Floors 14–17) aur 1,085 sq.ft (Floors 18–20 Penthouse) hai.`,
        `RERA कार्पेट एरिया फ्लैट की दीवारों के भीतर का वास्तविक उपयोगी क्षेत्र है। स्काईलाइन होम्स में 2 BHK का कार्पेट एरिया 980 sq.ft (फ्लोर 2–13), 1,020 sq.ft (फ्लोर 14–17) और 1,085 sq.ft (फ्लोर 18–20 पेंटहाउस) है।`
      );
    } else {
      const sdMale = unit.priceCr * 1e7 * 0.06;
      const sdFemale = unit.priceCr * 1e7 * 0.05;
      reply = pickLocalized(
        lang,
        `In Mumbai (Maharashtra), typical stamp duty is ~6% for male buyers (${formatINRShort(sdMale)} on ${unit.priceLabel}) and ~5% for female buyers (${formatINRShort(sdFemale)}), plus ₹30,000 capped registration fee. Exact RERA registration details, GST applicability, and possession timeline will be confirmed by the owner at your visit.`,
        `Mumbai mein typically stamp duty male buyer ke liye ~6% (${formatINRShort(sdMale)} on ${unit.priceLabel}) aur female buyer ke liye ~5% (${formatINRShort(sdFemale)}) hoti hai, plus ₹30,000 max registration. Exact RERA, GST aur possession date owner visit par confirm karenge.`,
        `मुंबई में सामान्यतः स्टाम्प ड्यूटी पुरुष खरीदार के लिए ~6% (${formatINRShort(sdMale)}) और महिला खरीदार के लिए ~5% (${formatINRShort(sdFemale)}) तथा अधिकतम ₹30,000 रजिस्ट्रेशन होती है। सटीक RERA, GST और पज़ेशन विवरण ओनर विजिट पर कन्फर्म करेंगे।`
      );
    }
    return isChat ? { reply, score: 'WARM', offerLift: false, offerBook: true, action, smartEngine: true } : { reply, score: 'WARM' };
  }

  // 7. Vaastu, Directions, Investment / ROI, Rental Yield, NRI
  if (/\b(vastu|vaastu|feng shui|direction|facing|west|east|north|south|sunlight|ventilation)\b/i.test(lower) && !/\bbalcon(y|ies)\b/i.test(lower)) {
    reply = pickLocalized(
      lang,
      `Unit A faces West toward the Arabian Sea for stunning sunsets and constant sea breeze; Unit B faces East/City skyline for bright morning sun; Unit C faces Central Park & the bay for calm greenery. Many buyers love pairing Unit B for morning light or Unit A for coastal luxury — want me to rotate the balcony view to compare?`,
      `Unit A West-facing hai (Arabian Sea sunset & cool breeze), Unit B City/morning sun ki taraf, aur Unit C Central Park & Bay ki taraf. Chahein toh balcony view rotate karke compare karwa doon?`,
      `यूनिट A पश्चिम-मुखी (अरब सागर व सूर्यास्त), यूनिट B शहर व सुबह की धूप की ओर, और यूनिट C सेंट्रल पार्क व खाड़ी की ओर है। क्या आप व्यू घुमाकर तुलना करना चाहेंगे?`
    );
    return isChat ? { reply, score, offerLift: true, offerBook: false, action: { type: 'goToZone', zone: 'balcony' }, smartEngine: true } : { reply, score };
  }
  if (/\b(roi|invest|investment|appreciation|rental|rent|yield|resale|nri|worth it|good deal|growth)\b/i.test(lower)) {
    reply = pickLocalized(
      lang,
      `Worli is one of Mumbai's strongest prime corridors — anchored by the Bandra–Worli Sea Link, Coastal Road access, Metro Line 3 (2 min walk), and proximity to BKC & Lower Parel corporate hubs. Sea-facing residences typically command stronger long-term liquidity and rental demand; the owner can walk you through current yield figures during your visit.`,
      `Worli Mumbai ke sabse prime aur strong growth corridors mein se hai — Sea Link, Metro Line 3 (2 min walk), BKC aur Lower Parel business hubs ke kareeb. Sea-facing flats ki resale aur rental demand hamesha strong rehti hai.`,
      `वर्ली मुंबई के सबसे प्रमुख निवेश क्षेत्रों में से है — सी लिंक, मेट्रो लाइन 3 (2 मिनट पैदल), BKC और लोअर परेल के पास होने से सी-फेसिंग फ्लैट्स की मांग व किराया संभावनाएँ मजबूत रहती हैं।`
    );
    offerBook = true;
    return isChat ? { reply, score: 'WARM', offerLift: false, offerBook, action, smartEngine: true } : { reply, score: 'WARM' };
  }

  // 8. Compare Wings / Cheapest / Most Expensive / Inventory Availability
  const wantsCompare = /\b(compare|difference between|which wing|which unit|tulna)\b/i.test(lower) || /तुलना|अंतर/.test(txt);
  const wantsCheapest = /\b(cheapest|lowest|minimum|starting|budget|affordable|sasta|sabse kam)\b/i.test(lower) || /सस्ता|सबसे कम/.test(txt);
  const wantsHighest = /\b(most expensive|highest|penthouse|sabse mehnga|top floor)\b/i.test(lower) || /महंगा|पेंटहाउस/.test(txt);
  const wantsInventory = /\b(available|availability|inventory|sold out|how many flats|how many units|kitne flat)\b/i.test(lower) || /उपलब्ध/.test(txt);
  if (wantsCompare || wantsCheapest || wantsHighest || wantsInventory) {
    const low = getUnitInfo(2, 'B', bookings);
    const high = getUnitInfo(20, 'A', bookings);
    if (wantsCompare) {
      const a = getUnitInfo(ctx.floor, 'A', bookings);
      const b = getUnitInfo(ctx.floor, 'B', bookings);
      const c = getUnitInfo(ctx.floor, 'C', bookings);
      reply = pickLocalized(
        lang,
        `On Floor ${ctx.floor}, compare all 3 wings:\n• Unit A (${a.facing}): ${a.priceLabel} (${a.status})\n• Unit B (${b.facing}): ${b.priceLabel} (${b.status})\n• Unit C (${c.facing}): ${c.priceLabel} (${c.status})\nSay "show me Unit A" or "Floor 18" and I'll take you right inside!`,
        `Floor ${ctx.floor} par 3 wings hain:\n• Unit A (${a.facing}): ${a.priceLabel} (${a.status})\n• Unit B (${b.facing}): ${b.priceLabel} (${b.status})\n• Unit C (${c.facing}): ${c.priceLabel} (${c.status})\nBataiye kaunsa view dikhaoon?`,
        `फ्लोर ${ctx.floor} पर तीनों विंग्स की तुलना:\n• यूनिट A (${a.facing}): ${a.priceLabel} (${a.status})\n• यूनिट B (${b.facing}): ${b.priceLabel} (${b.status})\n• यूनिट C (${c.facing}): ${c.priceLabel} (${c.status})`
      );
      return isChat ? { reply, score, offerLift: true, offerBook: true, action, smartEngine: true } : { reply, score };
    }
    if (wantsCheapest) {
      action = { type: 'setFloor', floor: 2, wing: 'B' };
      reply = pickLocalized(
        lang,
        `Our starting 2 BHK is Floor 2 · Unit B (${low.facing}) at ${low.priceLabel} (${low.areaSqft} sq.ft, ~${formatINR(low.pricePerSqft)}/sq.ft, ${low.status}). Prices step up ₹0.12 Cr per floor rise. Want to compare with Sea Link–facing Unit A?`,
        `Sabse starting 2 BHK hai Floor 2 · Unit B (${low.facing}) — ${low.priceLabel} (${low.areaSqft} sq.ft, ${low.status}). Har floor par ₹0.12 Cr floor-rise hai.`,
        `हमारा सबसे सस्ता/शुरुआती 2 BHK है फ्लोर 2 · यूनिट B (${low.facing}) — ${low.priceLabel} (${low.areaSqft} sq.ft, ${low.status})।`
      );
      return isChat ? { reply, score, offerLift: true, offerBook: true, action, smartEngine: true } : { reply, score };
    }
    if (wantsHighest) {
      action = { type: 'setFloor', floor: 20, wing: 'A' };
      reply = pickLocalized(
        lang,
        `Our flagship is the Floor 20 Penthouse · Unit A (${high.facing}) at ${high.priceLabel} (${high.areaSqft} sq.ft, ~${formatINR(high.pricePerSqft)}/sq.ft, ${high.status}) — sweeping bird's-eye views over the Sea Link & Arabian Sea!`,
        `Hamara sabse premium flat hai Floor 20 Penthouse · Unit A (${high.facing}) — ${high.priceLabel} (${high.areaSqft} sq.ft, ${high.status}). Upar se Sea Link aur samundar ka shandar view milta hai!`,
        `हमारा सबसे प्रीमियम फ्लैट है फ्लोर 20 पेंटहाउस · यूनिट A (${high.facing}) — ${high.priceLabel} (${high.areaSqft} sq.ft, ${high.status})।`
      );
      return isChat ? { reply, score, offerLift: true, offerBook: true, action, smartEngine: true } : { reply, score };
    }
    // General availability summary
    let avail = 0; let lim = 0; let sold = 0;
    for (let f = MIN_FLOOR; f <= MAX_FLOOR; f++) {
      for (const wk of ['A', 'B', 'C']) {
        const st = getUnitInfo(f, wk, bookings).status;
        if (st === 'Available') avail++;
        else if (st === 'Limited') lim++;
        else sold++;
      }
    }
    reply = pickLocalized(
      lang,
      `Live inventory across Floors 2–20 (57 units): ${avail} Available, ${lim} Limited, ${sold} Sold. Floor ${unit.floor} · ${unit.unitLabel} is currently ${unit.status} at ${unit.priceLabel}${unit.bookedCount ? ` (${unit.bookedCount} active visit request${unit.bookedCount > 1 ? 's' : ''})` : ''}. Ask about any specific floor like "Floor 15 Unit A"!`,
      `Floors 2–20 (57 units) mein live status: ${avail} Available, ${lim} Limited, ${sold} Sold. Floor ${unit.floor} · ${unit.unitLabel} abhi ${unit.status} hai (${unit.priceLabel}). Kisi bhi floor ke baare mein poochiye!`,
      `फ्लोर 2–20 (57 यूनिट्स) का लाइव स्टेटस: ${avail} उपलब्ध, ${lim} सीमित, ${sold} सोल्ड। फ्लोर ${unit.floor} · ${unit.unitLabel} अभी ${unit.status} है (${unit.priceLabel})।`
    );
    return isChat ? { reply, score, offerLift: true, offerBook: true, action, smartEngine: true } : { reply, score };
  }

  // 9. Exact Pricing / Discount / Floor Jump
  if (/\b(price|cost|rate|how much|kimat|daam|paisa|budget|discount|offer|negotiate|deal)\b/i.test(lower) || /कीमत|दाम|रेट|प्राइस|डिस्काउंट/.test(txt)) {
    const asksDiscount = /\b(discount|offer|negotiate|deal|kam karo|less|concession)\b/i.test(lower) || /डिस्काउंट|छूट/.test(txt);
    if (ctx.explicitFloor || ctx.explicitWing) {
      action = { type: 'setFloor', floor: ctx.floor, wing: ctx.wing };
    }
    reply = asksDiscount
      ? pickLocalized(
          lang,
          `Indicative price for Floor ${unit.floor} · ${unit.unitLabel} (${unit.facing}) is ${unit.priceLabel} (${unit.areaSqft} sq.ft). I can't approve discounts or special offers directly — the owner will gladly discuss payment flexibility and final terms during your visit (Mon–Sat, 10 AM–6 PM).`,
          `Floor ${unit.floor} · ${unit.unitLabel} (${unit.facing}) ka indicative price ${unit.priceLabel} hai (${unit.areaSqft} sq.ft). Discount ya special offer sirf owner confirm karenge — visit par baat kar sakte hain (Mon–Sat, 10 AM–6 PM).`,
          `फ्लोर ${unit.floor} · ${unit.unitLabel} (${unit.facing}) का सांकेतिक मूल्य ${unit.priceLabel} है। किसी भी छूट या ऑफर की पुष्टि केवल ओनर विजिट पर ही करेंगे (सोम–शनि, सुबह 10–शाम 6)।`
        )
      : pickLocalized(
          lang,
          `Floor ${unit.floor} · ${unit.unitLabel} (${unit.facing}) is ${unit.priceLabel} (~${formatINR(unit.pricePerSqft)}/sq.ft · ${unit.areaSqft} sq.ft · ${unit.status}). Overall 2 BHKs run from ₹4.60 Cr (Floor 2B) to ₹7.41 Cr (Floor 20A Penthouse). 3 BHK pricing is confirmed by the owner. Want me to calculate the EMI?`,
          `Floor ${unit.floor} · ${unit.unitLabel} (${unit.facing}) ka price ${unit.priceLabel} hai (${unit.areaSqft} sq.ft, ~${formatINR(unit.pricePerSqft)}/sq.ft, ${unit.status}). 2 BHK range ₹4.60 Cr (Floor 2B) se ₹7.41 Cr (Floor 20A Penthouse) tak hai. 3 BHK ka price owner confirm karenge — kya EMI calculate karoon?`,
          `फ्लोर ${unit.floor} · ${unit.unitLabel} (${unit.facing}) का मूल्य ${unit.priceLabel} है (${unit.areaSqft} sq.ft, ${unit.status})। कुल 2 BHK रेंज ₹4.60 Cr से ₹7.41 Cr तक है। 3 BHK का सटीक मूल्य ओनर कन्फर्म करेंगे।`
        );
    offerBook = true;
    offerLift = true;
    return isChat ? { reply, score: score === 'COLD' ? 'WARM' : score, offerLift, offerBook, action, smartEngine: true } : { reply, score: 'WARM' };
  }

  // 10. Specific Room / Floor Plan / Lift / Floor Jump Requests
  if (/\b(floor plan|layout|blueprint|dimensions|size|sq\.?ft|area)\b/i.test(lower)) {
    action = { type: 'openModal', modal: 'plan' };
    reply = pickLocalized(
      lang,
      `I've opened the 2D Floor Plan! Inside the 2 BHK (${unit.areaSqft} sq.ft on Floor ${unit.floor}): Living & Dining 19'6" × 12'0", Modular Kitchen 10'0" × 8'6", Master Bedroom 14'0" × 11'6", Guest Bedroom 12'0" × 10'6", and Sea-View Balcony 22'0" × 5'6".`,
      `Maine 2D Floor Plan khol diya hai! Is 2 BHK (${unit.areaSqft} sq.ft) mein Living & Dining 19'6"×12'0", Kitchen 10'0"×8'6", Master Bedroom 14'0"×11'6", Guest Bedroom 12'0"×10'6", aur Balcony 22'0"×5'6" hai.`,
      `मैंने 2D फ्लोर प्लान खोल दिया है! लिविंग & डाइनिंग 19'6"×12'0", किचन 10'0"×8'6", मास्टर बेडरूम 14'0"×11'6", गेस्ट बेडरूम 12'0"×10'6", और बालकनी 22'0"×5'6" है।`
    );
    return isChat ? { reply, score, offerLift: true, offerBook: true, action, smartEngine: true } : { reply, score };
  }

  // Dedicated Sea-Facing Balcony / Building & Metro-Facing Balcony / Park Balcony selector queries
  if (/\b(which balcony|both balco|balcony options|balcony choices|compare balco)\b/i.test(lower)) {
    const a = getUnitInfo(ctx.floor, 'A', bookings);
    const b = getUnitInfo(ctx.floor, 'B', bookings);
    const c = getUnitInfo(ctx.floor, 'C', bookings);
    reply = pickLocalized(
      lang,
      `Every customer can pick their exact balcony view on Floor ${ctx.floor}:\n• Sea Balcony (Unit A — ${a.facing}): ${a.priceLabel} (${a.status})\n• Metro & Building Balcony (Unit B — ${b.facing}): ${b.priceLabel} (${b.status}, saves ₹0.65 Cr!)\n• Park Balcony (Unit C — ${c.facing}): ${c.priceLabel} (${c.status})\nUse the "Sea Balcony" or "Metro Balcony" buttons — or ask me to switch!`,
      `Floor ${ctx.floor} par customers apni pasand ki balcony chun sakte hain:\n• Sea Balcony (Unit A — Sea Link & Arabian Sea): ${a.priceLabel}\n• Metro Balcony (Unit B — Worli Buildings & Metro): ${b.priceLabel} (₹0.65 Cr kam!)\n• Park Balcony (Unit C — Central Park & Bay): ${c.priceLabel}`,
      `फ्लोर ${ctx.floor} पर आप अपनी पसंद की बालकनी चुन सकते हैं:\n• सी बालकनी (यूनिट A — अरब सागर): ${a.priceLabel}\n• मेट्रो/बिल्डिंग बालकनी (यूनिट B — वर्ली स्काईलाइन व मेट्रो): ${b.priceLabel} (₹0.65 Cr किफ़ायती!)\n• पार्क बालकनी (यूनिट C — सेंट्रल पार्क): ${c.priceLabel}`
    );
    return isChat ? { reply, score, offerLift: true, offerBook: true, action: null, smartEngine: true } : { reply, score };
  }

  if (/\b(metro[\s-]*facing|building[\s-]*facing|city[\s-]*facing|skyline[\s-]*facing|metro\s+balcony|building\s+balcony|city\s+balcony)\b/i.test(lower) || /मेट्रो.*बालकनी|बिल्डिंग.*बालकनी/.test(txt)) {
    const bu = getUnitInfo(ctx.floor, 'B', bookings);
    action = { type: 'goToRoom', room: 'balcony-metro', floor: ctx.floor, wing: 'B' };
    reply = pickLocalized(
      lang,
      `Taking you to the Building & Metro-Facing Balcony on Floor ${bu.floor} · Unit B! Unobstructed views of Worli Skyline towers, Metro Line 3 Station & the illuminated plaza — ${bu.priceLabel} (${bu.areaSqft} sq.ft, ${bu.status}), saving ₹0.65 Cr compared to Sea-Facing Unit A.`,
      `Aapko Floor ${bu.floor} · Unit B ki Building & Metro-Facing Balcony par le ja rahi hoon! Yahan se Worli buildings aur Metro Station dikhta hai — ${bu.priceLabel} (${bu.status}, Sea-Facing se ₹0.65 Cr kam!).`,
      `आपको फ्लोर ${bu.floor} · यूनिट B की बिल्डिंग और मेट्रो-फेसिंग बालकनी पर ले जा रही हूँ! मूल्य ${bu.priceLabel} (${bu.status}) — सी-फेसिंग से ₹0.65 Cr कम!`
    );
    return isChat ? { reply, score, offerLift: false, offerBook: true, action, smartEngine: true } : { reply, score };
  }

  if (/\b(sea[\s-]*facing|ocean[\s-]*facing|sea\s+link\s+balcony|sea\s+balcony)\b/i.test(lower) || /सी[\s-]*फेसिंग.*बालकनी|समुद्र.*बालकनी/.test(txt)) {
    const au = getUnitInfo(ctx.floor, 'A', bookings);
    action = { type: 'goToRoom', room: 'balcony-sea', floor: ctx.floor, wing: 'A' };
    reply = pickLocalized(
      lang,
      `Taking you to the Sea-Facing Balcony on Floor ${au.floor} · Unit A! Direct panoramic views of the Bandra–Worli Sea Link & Arabian Sea sunsets — ${au.priceLabel} (${au.areaSqft} sq.ft, ${au.status}).`,
      `Aapko Floor ${au.floor} · Unit A ki Sea-Facing Balcony par le ja rahi hoon! Bandra–Worli Sea Link aur Arabian Sea ka seedha view — ${au.priceLabel} (${au.status}).`,
      `आपको फ्लोर ${au.floor} · यूनिट A की सी-फेसिंग बालकनी पर ले जा रही हूँ! बांद्रा–वर्ली सी लिंक और अरब सागर का सीधा नज़ारा — ${au.priceLabel} (${au.status})।`
    );
    return isChat ? { reply, score, offerLift: false, offerBook: true, action, smartEngine: true } : { reply, score };
  }

  if (/\b(park[\s-]*facing|park\s+balcony|garden\s+balcony)\b/i.test(lower) || /पार्क.*बालकनी/.test(txt)) {
    const cu = getUnitInfo(ctx.floor, 'C', bookings);
    action = { type: 'goToRoom', room: 'balcony-park', floor: ctx.floor, wing: 'C' };
    reply = pickLocalized(
      lang,
      `Taking you to the Central Park & Bay Balcony on Floor ${cu.floor} · Unit C! Calm greenery overlooking Central Park & Mahim Bay — ${cu.priceLabel} (${cu.areaSqft} sq.ft, ${cu.status}).`,
      `Aapko Floor ${cu.floor} · Unit C ki Park & Bay Balcony par le ja rahi hoon! Central Park aur Bay ka shant view — ${cu.priceLabel} (${cu.status}).`,
      `आपको फ्लोर ${cu.floor} · यूनिट C की पार्क बालकनी पर ले जा रही हूँ! मूल्य ${cu.priceLabel} (${cu.status})।`
    );
    return isChat ? { reply, score, offerLift: false, offerBook: true, action, smartEngine: true } : { reply, score };
  }

  const roomHit = Object.entries(ROOM_SPECS).find(([k]) =>
    (k === 'living' && /\b(living|hall|sofa|tv|drawing|dining)\b/i.test(lower))
    || (k === 'kitchen' && /\b(kitchen|cook|rasoi|modular|stove|fridge)\b/i.test(lower))
    || (k === 'bedroom1' && /\b(master|bedroom 1|bed 1|first bedroom|main bedroom)\b/i.test(lower))
    || (k === 'bedroom2' && /\b(guest|bedroom 2|bed 2|second bedroom|kids room)\b/i.test(lower))
    || (k === 'balcony' && /\b(balcony|terrace|deck|sea view|view)\b/i.test(lower))
  );
  if (roomHit) {
    const [rKey, r] = roomHit;
    action = { type: 'goToRoom', room: rKey };
    reply = pickLocalized(
      lang,
      `Taking you straight to the ${r.name} (${r.size})! ${r.details}`,
      `Aapko seedhe ${r.name} (${r.size}) le ja rahi hoon! ${r.details}`,
      `आपको सीधे ${r.name} (${r.size}) ले जा रही हूँ! ${r.details}`
    );
    return isChat ? { reply, score, offerLift: false, offerBook: true, action, smartEngine: true } : { reply, score };
  }

  if (/\b(lift|elevator|take me up|go up|upar|show(?: me)? the flat|see(?: the)? flat|2\s*bhk|3\s*bhk)\b/i.test(lower) || /2\s*bhk|3\s*bhk|फ्लैट|लिफ्ट/.test(txt)) {
    const asks3 = /3\s*bhk/i.test(txt);
    if (ctx.explicitFloor || ctx.explicitWing) {
      action = { type: 'setFloor', floor: ctx.floor, wing: ctx.wing };
    } else if (/\b(lift|elevator|take me up|go up|upar)\b/i.test(lower)) {
      action = { type: 'goToZone', zone: 'lift' };
    }
    reply = asks3
      ? pickLocalized(
          lang,
          `We do offer spacious sea-facing 3 BHK residences alongside our 2 BHKs! Exact 3 BHK floor availability and pricing are confirmed directly by the owner. Meanwhile, would you like to take the panoramic glass lift up to walk through our furnished 2 BHK show flat on Floor ${unit.floor}?`,
          `Haan bilkul, hamare paas sea-facing 3 BHK flats bhi hain! Unki exact availability aur pricing owner confirm karenge. Tab tak kya aap panoramic glass lift se Floor ${unit.floor} ka furnished 2 BHK show flat dekhna chahenge?`,
          `जी हाँ, हमारे पास सी-फेसिंग 3 BHK फ्लैट्स भी उपलब्ध हैं! इनकी सटीक कीमत व उपलब्धता ओनर कन्फर्म करेंगे। तब तक क्या आप ग्लास लिफ्ट से फ्लोर ${unit.floor} का सुसज्जित 2 BHK फ्लैट देखना चाहेंगे?`
        )
      : pickLocalized(
          lang,
          `Our Floor ${unit.floor} · ${unit.unitLabel} (${unit.facing}) is a ${unit.tier} (${unit.areaSqft} sq.ft) at ${unit.priceLabel} (${unit.status}). Step into the glass lift whenever you're ready — you can switch floors (2–20), toggle wings (A/B/C), open the teak doors, or click the sofa to change its color!`,
          `Hamara Floor ${unit.floor} · ${unit.unitLabel} (${unit.facing}) ${unit.tier} (${unit.areaSqft} sq.ft) ${unit.priceLabel} par hai (${unit.status}). Jab chahein glass lift se upar jaakar 2 BHK dekhiye — floor badaliye, darwaze kholiye ya sofa par click karke color badaliye!`,
          `फ्लोर ${unit.floor} · ${unit.unitLabel} (${unit.facing}) ${unit.tier} (${unit.areaSqft} sq.ft) ${unit.priceLabel} पर उपलब्ध है (${unit.status})। ग्लास लिफ्ट से ऊपर जाकर आप पूरा फ्लैट घूम सकते हैं!`
        );
    offerLift = true;
    offerBook = true;
    return isChat ? { reply, score: score === 'COLD' ? 'WARM' : score, offerLift, offerBook, action, smartEngine: true } : { reply, score: 'WARM' };
  }

  if (ctx.explicitFloor || ctx.explicitWing) {
    action = { type: 'setFloor', floor: ctx.floor, wing: ctx.wing };
    reply = pickLocalized(
      lang,
      `Switching to Floor ${unit.floor} · ${unit.unitLabel} (${unit.facing})! ${unit.tier}, ${unit.areaSqft} sq.ft, ${unit.priceLabel} — currently ${unit.status}. Want to inspect the balcony view or calculate EMI?`,
      `Floor ${unit.floor} · ${unit.unitLabel} (${unit.facing}) par le aa rahi hoon! ${unit.tier}, ${unit.areaSqft} sq.ft, ${unit.priceLabel} (${unit.status}).`,
      `फ्लोर ${unit.floor} · ${unit.unitLabel} (${unit.facing}) दिखा रही हूँ! ${unit.areaSqft} sq.ft, मूल्य ${unit.priceLabel} (${unit.status})।`
    );
    return isChat ? { reply, score, offerLift: true, offerBook: true, action, smartEngine: true } : { reply, score };
  }

  // 11. Booking / Visit Hours / Amenities / Parking / Pets / Lobby
  if (/\b(book|visit|appointment|schedule|timing|hours|open|closed|sunday|saturday|monday|call me|contact)\b/i.test(lower) || /विजिट|बुक|समय|कब/.test(txt)) {
    action = { type: 'openModal', modal: 'book' };
    reply = pickLocalized(
      lang,
      `Private visits are open Monday to Saturday, 10 AM to 6 PM (Sunday by prior owner confirmation). I've opened the booking form pre-filled with Floor ${unit.floor} · ${unit.unitLabel} — enter your name, phone & preferred slot to receive an instant SKY-XXXX confirmation code!`,
      `Visits Monday to Saturday, 10 AM se 6 PM tak open hain (Sunday sirf owner confirmation par). Maine booking form khol diya hai — naam, phone aur slot daalein aur instant SKY-XXXX confirmation code paayein!`,
      `विजिट सोमवार से शनिवार, सुबह 10 से शाम 6 बजे तक खुली रहती हैं। मैंने बुकिंग फॉर्म खोल दिया है — अपना नाम, फ़ोन व समय भरें और तुरंत SKY-XXXX कन्फर्मेशन कोड प्राप्त करें!`
    );
    return isChat ? { reply, score: 'HOT', offerLift: false, offerBook: true, action, smartEngine: true } : { reply, score: 'HOT' };
  }

  if (/\b(amenit|gym|pool|parking|ev|charg|cafe|garden|security|cctv|interior|sofa|wardrobe|marble|furniture|pet|dog|family|kids)\b/i.test(lower)) {
    reply = pickLocalized(
      lang,
      `Skyline Homes features a double-height travertine lobby, panoramic glass lift, landscaped podium garden with animated fountain, Atelier Café pavilion, solar EV charging hub, Metro sky-canopy walkway, smart bus shelter, and Central Park next door (1 min walk). Inside the flat: Italian marble living floors, European oak bedrooms, LED tinted-glass wardrobes, modular kitchen & teak paneled doors. Pet policy & reserved parking count are confirmed by the owner.`,
      `Skyline Homes mein double-height lobby, panoramic glass lift, garden fountain, Atelier Café, solar EV charging hub, Metro walkway aur saath mein Central Park (1 min walk) hai. Flat mein Italian marble, European oak, LED wardrobe aur modular kitchen milta hai. Parking slots aur pet rules owner confirm karenge.`,
      `स्काईलाइन होम्स में डबल-हाइट लॉबी, ग्लास लिफ्ट, गार्डन फाउंटेन, एटेलियर कैफ़े, सोलर EV चार्जिंग हब, मेट्रो स्काई-वॉकवे और पास में सेंट्रल पार्क (1 मिनट पैदल) है। फ्लैट में इटालियन मार्बल, यूरोपियन ओक, LED वार्डरोब व मॉड्यूलर किचन है।`
    );
    offerLift = true;
    return isChat ? { reply, score, offerLift, offerBook: true, action, smartEngine: true } : { reply, score };
  }

  // 12. Safe Math Calculator ("what is 1250 * 48", "6.45 cr * 0.06", etc.)
  const math = tryEvaluateMath(txt);
  if (math) {
    const formatted = Math.abs(math.result) >= 1e5 ? `${math.result.toLocaleString('en-IN', { maximumFractionDigits: 2 })} (${formatINRShort(math.result)})` : math.result.toLocaleString('en-IN', { maximumFractionDigits: 4 });
    reply = pickLocalized(
      lang,
      `That works out to ${formatted}. Need me to run a home-loan EMI, stamp duty, or floor-price calculation too?`,
      `Iska jawab hai ${formatted}. Kya EMI, stamp duty ya kisi floor ka calculation bhi karoon?`,
      `इसका उत्तर है ${formatted}। क्या मैं EMI या स्टाम्प ड्यूटी की गणना भी कर दूँ?`
    );
    return isChat ? { reply, score: 'WARM', offerLift: false, offerBook: false, action, smartEngine: true } : { reply, score: 'WARM' };
  }

  // 13. Live IST Time / Date / Day
  if (/\b(what(?:'s| is) the time|what time is it|current time|time now|time right now|what day|today'?s date|aaj kaunsi date|abhi kya time|kitne baje)\b/i.test(lower) || /कितने बजे|समय क्या|आज की तारीख/.test(txt)) {
    const now = new Date();
    const istTime = now.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true });
    const istDate = now.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const isSunday = now.toLocaleDateString('en-US', { timeZone: 'Asia/Kolkata', weekday: 'short' }) === 'Sun';
    const hour = Number(now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false }));
    const openNow = !isSunday && hour >= 10 && hour < 18;
    reply = pickLocalized(
      lang,
      `It's ${istTime} IST on ${istDate}. Our Worli site visits are ${openNow ? 'OPEN right now (until 6 PM)!' : 'open Monday to Saturday, 10 AM to 6 PM — you can book a slot right here anytime.'}`,
      `Abhi Mumbai mein ${istTime} IST hain (${istDate}). Site visits ${openNow ? 'abhi OPEN hain (6 PM tak)!' : 'Monday to Saturday, 10 AM–6 PM open rehti hain — aap abhi slot book kar sakte hain.'}`,
      `अभी मुंबई में ${istTime} IST (${istDate}) है। साइट विजिट ${openNow ? 'अभी खुली है (शाम 6 बजे तक)!' : 'सोमवार से शनिवार, सुबह 10 से शाम 6 बजे तक खुली रहती है।'}`
    );
    offerBook = true;
    return isChat ? { reply, score, offerLift: false, offerBook, action, smartEngine: true } : { reply, score };
  }

  // 14. Jokes / Small Talk / Identity / Capabilities / Thanks / Goodbye
  if (/\b(joke|funny|make me laugh|mazak|chutkula)\b/i.test(lower)) {
    reply = pickLocalized(
      lang,
      `Why did the Mumbai buyer fall in love with the 20th-floor balcony? Because it was the only place where the view was higher than the traffic! Ready to take the glass lift up and see it yourself?`,
      `Mumbai buyer ne 20th-floor balcony kyun pasand ki? Kyunki wahan se samundar aur traffic dono upar se achhe dikhte hain! Chalein glass lift se upar?`,
      `मुंबई के खरीदार को 20वीं मंज़िल की बालकनी क्यों पसंद आई? क्योंकि वहीं से समुद्र का नज़ारा ट्रैफिक से ज़्यादा शांत लगता है! चलिए ग्लास लिफ्ट से ऊपर देखें?`
    );
    offerLift = true;
    return isChat ? { reply, score: 'COLD', offerLift, offerBook: false, action, smartEngine: true } : { reply, score: 'COLD' };
  }

  if (/\b(who are you|what is your name|your name|what can you do|help me|capabilities|commands|tum kaun ho|aapka naam|kya kar sakti)\b/i.test(lower)) {
    reply = pickLocalized(
      lang,
      `I'm Tara, your concierge at Skyline Homes in Worli! I can help you with live pricing & availability across Floors 2–20 (Wings A/B/C), EMI & stamp duty calculations, floor-plan dimensions, booking lookups (SKY-XXXX), Mumbai real estate advice, quick math, and navigating the entire 3D world — try saying "Floor 18 Unit A", "show night view", "Metro Station", or "take the tour"!`,
      `Main Tara hoon, Skyline Homes Worli ki concierge! Main aapko Floors 2–20 live prices, EMI & stamp duty calculations, floor plan, SKY-XXXX booking check, Worli connectivity aur poore 3D tour (jaise "Floor 18", "night view", "Metro Station", ya "take the tour") mein madad kar sakti hoon!`,
      `मैं तारा हूँ, स्काईलाइन होम्स वर्ली की कंसीयर्ज! मैं आपको फ्लोर 2–20 की लाइव कीमत, EMI/स्टाम्प ड्यूटी, फ्लोर प्लान, SKY-XXXX बुकिंग स्टेटस, कनेक्टिविटी और 3D टूर घुमाने में मदद कर सकती हूँ!`
    );
    offerLift = true;
    return isChat ? { reply, score: 'WARM', offerLift, offerBook: true, action, smartEngine: true } : { reply, score: 'WARM' };
  }

  if (/^(hi|hello|hey|namaste|good morning|good afternoon|good evening|hola|hii+|sup)\b/i.test(lower) || /नमस्ते|हेलो/.test(txt)) {
    reply = pickLocalized(
      lang,
      `Namaste! Welcome to Skyline Homes, Worli. Whether you want live prices on Floors 2–20, an EMI estimate, Worli connectivity, or a ride up the panoramic glass lift to our sea-facing 2 BHK — just ask me anything!`,
      `Namaste! Skyline Homes, Worli mein aapka swagat hai. Floors 2–20 ka live price, EMI estimate, connectivity, ya glass lift se 2 BHK flat dekhna ho — kuch bhi poochiye!`,
      `नमस्ते! स्काईलाइन होम्स, वर्ली में आपका स्वागत है। फ्लोर 2–20 की कीमत, EMI गणना, कनेक्टिविटी या ग्लास लिफ्ट से सी-फेसिंग 2 BHK देखना हो — बेझिझक पूछें!`
    );
    offerLift = true;
    return isChat ? { reply, score: 'WARM', offerLift, offerBook: true, action, smartEngine: true } : { reply, score: 'WARM' };
  }

  if (/\b(thank|thanks|thx|shukriya|dhanyavad|awesome|great|amazing|cool|nice|beautiful|love it|bye|goodbye)\b/i.test(lower)) {
    reply = pickLocalized(
      lang,
      `You're very welcome! Let me know anytime if you'd like to explore another floor, check EMI numbers, or book a private visit (Mon–Sat, 10 AM–6 PM). Enjoy Skyline Homes!`,
      `Bahut shukriya! Kisi aur floor, EMI calculation ya private visit booking ke liye kabhi bhi poochiye (Mon–Sat, 10 AM–6 PM). Skyline Homes ghoomne ka maza lijiye!`,
      `आपका बहुत-बहुत धन्यवाद! किसी भी अन्य फ्लोर, EMI या प्राइवेट विजिट के लिए कभी भी पूछिए।`
    );
    return isChat ? { reply, score, offerLift: false, offerBook: true, action, smartEngine: true } : { reply, score };
  }

  // 15. General Knowledge / Mumbai Life / Fallback Conversational Response (always helpful & honest!)
  if (/\b(mumbai|worli|bandra|sea link|bkc|lower parel|dadar|south mumbai|weather|monsoon|traffic)\b/i.test(lower)) {
    reply = pickLocalized(
      lang,
      `Worli sits right at the heart of Mumbai's coastal belt — Bandra–Worli Sea Link puts Bandra & BKC within easy reach, Lower Parel offices are minutes away, and Metro Line 3 (2 min walk) connects South Mumbai to the airport. Coastal breezes keep evenings comfortable year-round! Want to inspect the Sea Link view from Floor ${unit.floor}'s balcony?`,
      `Worli Mumbai ki sabse shaandar coastal locations mein hai — Sea Link se Bandra/BKC kareeb, Lower Parel paas, aur Metro Line 3 (2 min walk) Airport tak jodti hai. Kya Floor ${unit.floor} ki balcony se Sea Link view dikhaoon?`,
      `वर्ली मुंबई के सबसे बेहतरीन तटीय इलाकों में है — सी लिंक से बांद्रा/BKC, पास में लोअर परेल और 2 मिनट की दूरी पर मेट्रो लाइन 3 है। क्या फ्लोर ${unit.floor} की बालकनी से नज़ारा दिखाऊँ?`
    );
    return isChat ? { reply, score, offerLift: true, offerBook: true, action: { type: 'goToZone', zone: 'balcony' }, smartEngine: true } : { reply, score };
  }

  // Intelligent contextual catch-all (summarizes what Tara can answer + directly responds)
  reply = pickLocalized(
    lang,
    `Good question! While I'm focused on Skyline Homes & Mumbai real estate, here's how I can help right away: Floor ${unit.floor} · ${unit.unitLabel} (${unit.facing}) is ${unit.priceLabel} (${unit.status}) — I can also calculate your exact EMI or stamp duty, check any SKY-XXXX booking, show nearby landmarks (Park, Metro, Hospital, Airport), do quick math, or take you straight up to any floor (2–20) or room. What would you like to check next?`,
    `Achha sawal hai! Main Skyline Homes aur Mumbai property ke liye hamesha tayyar hoon: abhi Floor ${unit.floor} · ${unit.unitLabel} (${unit.priceLabel}, ${unit.status}) select hai. Aap mujhse EMI, stamp duty, SKY-XXXX booking check, nearby landmarks, math ya koi bhi floor/room (2–20) dikhane ko keh sakte hain. Bataiye kya dekhein?`,
    `अच्छा सवाल है! मैं स्काईलाइन होम्स और मुंबई रियल एस्टेट में आपकी पूरी मदद कर सकती हूँ: अभी फ्लोर ${unit.floor} · ${unit.unitLabel} (${unit.priceLabel}, ${unit.status}) चुना है। आप EMI, स्टाम्प ड्यूटी, SKY-XXXX बुकिंग, आसपास की कनेक्टिविटी या किसी भी फ्लोर/कमरे के बारे में पूछ सकते हैं!`
  );
  offerLift = true;
  offerBook = true;
  return isChat ? { reply, score, offerLift, offerBook, action, smartEngine: true } : { reply, score };
}
