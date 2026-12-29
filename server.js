import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { generateIntelligentReply, buildRichSystemPrompt } from './tara-brain.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const BRAIN_URL = process.env.BRAIN_URL || 'http://localhost:5050/ask';
const DATA_DIR = process.env.VERCEL ? path.join('/tmp', 'skyline-data') : path.join(__dirname, 'data');
const LEADS_FILE = path.join(DATA_DIR, 'leads.json');
const BOOKINGS_FILE = path.join(DATA_DIR, 'bookings.json');

const BRAIN_CONCURRENCY = Math.max(1, Math.min(10, Number(process.env.BRAIN_CONCURRENCY) || 8));
const BRAIN_TIMEOUT_MS = Number(process.env.BRAIN_TIMEOUT_MS) || 8000;
const BRAIN_MAX_RETRIES = 2;
let brainUnavailableUntil = 0;

fs.mkdirSync(DATA_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// Safe JSON persistence with serialized atomic writes
// ---------------------------------------------------------------------------
function loadJsonArray(filePath) {
  try {
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, 'utf8').trim();
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.error(`[store] Failed to load ${path.basename(filePath)}:`, err.message);
    return [];
  }
}

let leads = loadJsonArray(LEADS_FILE);
let bookings = loadJsonArray(BOOKINGS_FILE);

const leadMap = new Map();
for (const l of leads) {
  if (l && typeof l.id === 'string') leadMap.set(l.id, l);
}

let persistLeadsDirty = false;
let persistLeadsRunning = false;
let persistBookingsDirty = false;
let persistBookingsRunning = false;

async function atomicWriteJson(filePath, data) {
  const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  await fs.promises.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  await fs.promises.rename(tmpPath, filePath);
}

async function flushLeads() {
  if (persistLeadsRunning) {
    persistLeadsDirty = true;
    return;
  }
  persistLeadsRunning = true;
  do {
    persistLeadsDirty = false;
    try {
      await atomicWriteJson(LEADS_FILE, leads);
    } catch (err) {
      console.error('[store] Error saving leads:', err.message);
    }
  } while (persistLeadsDirty);
  persistLeadsRunning = false;
}

async function flushBookings() {
  if (persistBookingsRunning) {
    persistBookingsDirty = true;
    return;
  }
  persistBookingsRunning = true;
  do {
    persistBookingsDirty = false;
    try {
      await atomicWriteJson(BOOKINGS_FILE, bookings);
    } catch (err) {
      console.error('[store] Error saving bookings:', err.message);
    }
  } while (persistBookingsDirty);
  persistBookingsRunning = false;
}

function scheduleLeadsSave() {
  persistLeadsDirty = true;
  if (!persistLeadsRunning) {
    setImmediate(() => { void flushLeads(); });
  }
}

function scheduleBookingsSave() {
  persistBookingsDirty = true;
  if (!persistBookingsRunning) {
    setImmediate(() => { void flushBookings(); });
  }
}

// ---------------------------------------------------------------------------
// Server-Sent Events (SSE) broadcaster for /owner and /?crowd=1
// ---------------------------------------------------------------------------
const sseClients = new Set();

function broadcast(event, payload) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(msg);
    } catch {
      sseClients.delete(res);
    }
  }
}

function computeStats() {
  let hot = 0;
  let warm = 0;
  let cold = 0;
  let pending = 0;
  let error = 0;
  for (const l of leads) {
    if (l.status === 'pending') pending++;
    else if (l.status === 'error') error++;
    if (l.score === 'HOT') hot++;
    else if (l.score === 'WARM') warm++;
    else if (l.score === 'COLD') cold++;
  }
  const bookingsByStatus = { pending: 0, confirmed: 0, completed: 0, cancelled: 0 };
  for (const b of bookings) {
    const st = b.status && bookingsByStatus[b.status] !== undefined ? b.status : 'pending';
    bookingsByStatus[st] += 1;
  }
  return {
    totalLeads: leads.length,
    hot,
    warm,
    cold,
    pending,
    error,
    totalBookings: bookings.length,
    bookingsByStatus,
    queueLength: brainQueue.length + priorityQueue.length,
    inFlight: activeWorkers,
    uptimeSec: Math.floor(process.uptime()),
  };
}

// Strict fact-only multilingual fallback used ONLY when brain.mjs is unreachable/errors (zero invented facts!)
function buildSafeFallbackReply(message, isChat = false) {
  const txt = String(message || '').trim();
  const hasDevanagari = /[\u0900-\u097F]/.test(txt);
  const lower = txt.toLowerCase();
  const isHinglish = !hasDevanagari && /\b(mujhe|chahiye|dekhna|kya|kitna|kimat|daam|bhk\s*hai|mil|kab|aana|hoga|hai|nahi|karna|visit\s*kar)\b/i.test(lower);

  const hotPattern = /\b(today|tomorrow|this week|weekend|saturday|monday|tuesday|wednesday|thursday|friday|visit|book|call me|schedule|buy|ready|within 30|aaj|kal|milna|dekhna)\b/i;
  const coldPattern = /\b(just looking|browsing|next year|1 year|2 years|later|maybe someday|spam|test|sirf dekh)\b/i;
  let score = 'WARM';
  if (hotPattern.test(lower) || /आज|कल|देखना|विजिट|बुक/.test(txt)) score = 'HOT';
  else if (coldPattern.test(lower)) score = 'COLD';

  const asksPrice = /\b(price|cost|rate|budget|discount|offer|sqft|sq\.ft|area|possession|parking|rera|emi|loan|kimat|daam)\b/i.test(lower) || /कीमत|दाम|प्राइस|रेट/.test(txt);
  let reply = '';
  if (hasDevanagari) {
    reply = asksPrice
      ? 'कीमत और अन्य विवरण हमारे ओनर कन्फर्म करेंगे। हमारे पास वर्ली, मुंबई में सी-फेसिंग 2 BHK और 3 BHK फ्लैट्स हैं; विजिट सोमवार से शनिवार, सुबह 10 से शाम 6 बजे तक खुली है।'
      : 'नमस्ते! स्काईलाइन होम्स, वर्ली में सी-फेसिंग 2 BHK और 3 BHK फ्लैट्स उपलब्ध हैं। विजिट सोमवार से शनिवार, सुबह 10 से शाम 6 बजे तक होती है — क्या आप विजिट बुक करना चाहेंगे?';
  } else if (isHinglish) {
    reply = asksPrice
      ? 'Price aur baaki details owner confirm karenge. Worli, Mumbai mein sea-facing 2 BHK aur 3 BHK flats available hain, aur visits Monday to Saturday 10 AM to 6 PM open hain.'
      : 'Namaste! Skyline Homes, Worli mein sea-facing 2 BHK aur 3 BHK flats hain. Visits Monday to Saturday, 10 AM to 6 PM open hain — kya aap glass lift se 2 BHK dekhna chahenge?';
  } else {
    reply = asksPrice
      ? 'The owner will confirm exact pricing and any other details. We offer sea-facing 2 BHK and 3 BHK flats in Worli, Mumbai, and visits are open Monday to Saturday, 10 AM to 6 PM.'
      : 'Welcome to Skyline Homes in Worli, Mumbai! We offer sea-facing 2 BHK and 3 BHK flats, and visits are open Monday to Saturday, 10 AM to 6 PM. Would you like to view the 2 BHK via the glass lift or book a visit?';
  }

  return isChat
    ? { score, reply, offerLift: true, offerBook: score === 'HOT' || /book|visit|schedule|विजिट|बुक/i.test(txt), fallbackUsed: true }
    : { score, reply, fallbackUsed: true };
}

function csvCell(v) {
  const s = String(v ?? '').replace(/\r?\n/g, ' ');
  return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function generateConfirmationCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'SKY-';
  for (let i = 0; i < 4; i++) out += chars[crypto.randomInt(chars.length)];
  return out;
}

function normalizePhoneDigits(phone) {
  return String(phone || '').replace(/\D/g, '');
}

// Keep SSE connections alive
setInterval(() => {
  const ping = `: keepalive ${Date.now()}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(ping);
    } catch {
      sseClients.delete(res);
    }
  }
}, 20000).unref();

// ---------------------------------------------------------------------------
// Receptionist Brain prompt & response parsing
// ---------------------------------------------------------------------------
const LEAD_SYSTEM_PROMPT = `You are the warm, polite front-desk receptionist at Skyline Homes in Worli, Mumbai.

ONLY facts you know (never use anything else):
- Skyline Homes offers 2 BHK and 3 BHK flats.
- The flats are sea-facing, located in Worli, Mumbai.
- Property visits are open Monday to Saturday, 10 AM to 6 PM.

Strict rules:
1. NEVER invent, guess, or agree to any price, discount, payment plan, area/sq.ft, possession date, floor count, RERA number, amenity, parking, offer, or any other fact not listed above. If asked about anything not listed above, politely say the owner will confirm it.
2. Reply in the EXACT SAME language and script as the customer:
   - If they write in English, reply in English.
   - If they write in Hindi (Devanagari script), reply in Hindi (Devanagari script).
   - If they write in Hindi using English letters (Hinglish), reply in Hindi using English letters (Hinglish).
3. Keep your reply short (1 to 3 sentences), warm, and polite. Stay calm, respectful, and empathetic even if the customer is angry or rude.
4. Invite genuine buyers to visit (Monday to Saturday, 10 AM to 6 PM) or confirm interest.
5. Never mention being an AI model or any model name.

Score the customer strictly:
- HOT: a real buyer who wants to visit, buy, or get a call within 30 days.
- WARM: a real buyer who gives no date, or a date 1 to 6 months away.
- COLD: more than 6 months away, only looking/browsing, spam, or not a real buyer.

Respond with ONLY valid JSON in this exact format and nothing else:
{"score":"HOT","reply":"your reply here"}`;

const CHAT_SYSTEM_PROMPT = `You are the warm, polite, friendly receptionist greeting a visitor inside the grand lobby of Skyline Homes in Worli, Mumbai.

ONLY facts you know (never use anything else):
- Skyline Homes offers 2 BHK and 3 BHK flats.
- The flats are sea-facing, located in Worli, Mumbai.
- Property visits are open Monday to Saturday, 10 AM to 6 PM.
- Right behind you is a panoramic glass lift that takes guests up to view a furnished sea-facing 2 BHK show flat on a high floor.

Strict rules:
1. NEVER invent, guess, or agree to any price, discount, payment plan, area/sq.ft, possession date, floor count, RERA number, amenity, parking, or any other fact not listed above. If asked about anything not listed above, politely say the owner will confirm it.
2. Reply in the EXACT SAME language and script as the visitor:
   - English -> English
   - Hindi in Devanagari -> Hindi in Devanagari
   - Hindi in English letters (Hinglish) -> Hindi in English letters (Hinglish)
3. Keep replies short (1 to 3 sentences), warm, conversational, and polite. Stay calm and kind even if the visitor is upset or angry.
4. Ask what they are looking for (2 BHK or 3 BHK, timeline), answer their question using only the facts above, and offer a visit time (Monday to Saturday, 10 AM to 6 PM). When they seem interested in seeing a flat, invite them to take the glass lift up.
5. Never mention any AI model name.

Score the visitor strictly:
- HOT: a real buyer who wants to visit, buy, or get a call within 30 days.
- WARM: a real buyer who gives no date, or a date 1 to 6 months away.
- COLD: more than 6 months away, only looking/browsing, spam, or not a real buyer.

Set "offerLift": true if it makes sense to invite them up in the glass lift now (they ask to see the flat, say yes to a tour/viewing, or are interested in 2 BHK/3 BHK).
Set "offerBook": true if they mention wanting to schedule a visit, call back, or book a slot.

Respond with ONLY valid JSON in this exact format and nothing else:
{"score":"WARM","reply":"your reply here","offerLift":false,"offerBook":false}`;

function normalizeScore(raw) {
  if (typeof raw !== 'string') return null;
  const upper = raw.trim().toUpperCase();
  if (upper.includes('HOT')) return 'HOT';
  if (upper.includes('WARM')) return 'WARM';
  if (upper.includes('COLD')) return 'COLD';
  return null;
}

function parseBrainJson(text, isChat = false) {
  const cleaned = String(text || '').trim();
  if (!cleaned) throw new Error('Empty response from receptionist brain');

  const candidates = [cleaned];
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) candidates.unshift(fenceMatch[1].trim());
  const braceStart = cleaned.indexOf('{');
  const braceEnd = cleaned.lastIndexOf('}');
  if (braceStart !== -1 && braceEnd > braceStart) {
    candidates.push(cleaned.slice(braceStart, braceEnd + 1));
  }

  for (const c of candidates) {
    try {
      const obj = JSON.parse(c);
      if (obj && typeof obj === 'object') {
        const score = normalizeScore(obj.score) || 'WARM';
        const reply = typeof obj.reply === 'string' && obj.reply.trim()
          ? obj.reply.trim()
          : (typeof obj.text === 'string' && obj.text.trim() ? obj.text.trim() : '');
        if (reply) {
          return isChat
            ? {
                score,
                reply,
                offerLift: Boolean(obj.offerLift),
                offerBook: Boolean(obj.offerBook),
              }
            : { score, reply };
        }
      }
    } catch {
      // Try next candidate
    }
  }

  // Fallback: extract score tag + plain text if model didn't emit strict JSON
  const scoreMatch = cleaned.match(/\b(HOT|WARM|COLD)\b/i);
  const score = scoreMatch ? normalizeScore(scoreMatch[1]) : 'WARM';
  const reply = cleaned.replace(/^[\s`]*json/i, '').replace(/```/g, '').trim();
  return isChat
    ? { score, reply, offerLift: false, offerBook: false }
    : { score, reply };
}

async function callBrainRaw(system, message) {
  if (Date.now() < brainUnavailableUntil) {
    throw new Error('Brain cooling down');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BRAIN_TIMEOUT_MS);
  try {
    const res = await fetch(BRAIN_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ system, message }),
      signal: controller.signal,
    });
    const text = await res.text();
    let payload = null;
    try {
      payload = JSON.parse(text);
    } catch {
      throw new Error(`Brain returned non-JSON HTTP ${res.status}`);
    }
    if (!res.ok) {
      brainUnavailableUntil = Date.now() + 60000;
      throw new Error(payload?.error || `Brain HTTP ${res.status}`);
    }
    if (!payload || typeof payload.text !== 'string' || !payload.text.trim()) {
      throw new Error('Brain returned empty text');
    }
    brainUnavailableUntil = 0;
    return payload.text.trim();
  } catch (err) {
    if (/ECONNREFUSED|ENOENT|fetch failed|aborted/i.test(String(err?.message || ''))) {
      brainUnavailableUntil = Date.now() + 60000;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Durable Queue (priority lane for live lobby chat, FIFO lane for crowd leads)
// ---------------------------------------------------------------------------
const priorityQueue = [];
const brainQueue = [];
const queuedLeadIds = new Set();
let activeWorkers = 0;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function enqueueLead(leadId) {
  if (!leadId || queuedLeadIds.has(leadId)) return;
  const lead = leadMap.get(leadId);
  if (!lead || lead.status !== 'pending') return;
  queuedLeadIds.add(leadId);
  brainQueue.push({ type: 'lead', leadId, attempts: 0 });
  pumpQueue();
}

function enqueueChat(system, message) {
  return new Promise((resolve, reject) => {
    priorityQueue.push({ type: 'chat', system, message, resolve, reject, attempts: 0 });
    pumpQueue();
  });
}

async function processLeadJob(job) {
  const lead = leadMap.get(job.leadId);
  if (!lead) {
    queuedLeadIds.delete(job.leadId);
    return;
  }

  const promptMessage = `Customer Name: ${lead.name || 'Guest'}
Phone: ${lead.phone || 'Not provided'}
Customer Message: ${lead.message}`;

  try {
    const raw = await callBrainRaw(LEAD_SYSTEM_PROMPT, promptMessage);
    const parsed = parseBrainJson(raw, false);

    lead.status = 'done';
    lead.score = parsed.score;
    lead.reply = parsed.reply;
    lead.answeredAt = new Date().toISOString();
    lead.error = undefined;
    queuedLeadIds.delete(job.leadId);

    scheduleLeadsSave();
    broadcast('lead_updated', {
      lead: sanitizeLeadForOwner(lead),
      stats: computeStats(),
    });
  } catch (err) {
    job.attempts += 1;
    if (job.attempts < BRAIN_MAX_RETRIES) {
      const backoffMs = 800 * job.attempts + Math.floor(Math.random() * 400);
      await sleep(backoffMs);
      brainQueue.push(job);
      return;
    }

    const fb = generateIntelligentReply({
      message: lead.message,
      bookings,
      leads,
      currentFloor: 12,
      currentWing: 'A',
      isChat: false,
    });
    lead.status = 'done';
    lead.score = fb.score;
    lead.reply = fb.reply;
    lead.fallbackUsed = true;
    lead.error = err?.message || 'Used Tara smart engine';
    lead.answeredAt = new Date().toISOString();
    queuedLeadIds.delete(job.leadId);

    scheduleLeadsSave();
    broadcast('lead_updated', {
      lead: sanitizeLeadForOwner(lead),
      stats: computeStats(),
    });
  }
}

async function processChatJob(job) {
  try {
    const raw = await callBrainRaw(job.system, job.message);
    const parsed = parseBrainJson(raw, true);
    job.resolve(parsed);
  } catch (err) {
    job.attempts += 1;
    if (job.attempts < 2) {
      await sleep(600);
      priorityQueue.unshift(job);
      return;
    }
    job.reject(err);
  }
}

function pumpQueue() {
  while (activeWorkers < BRAIN_CONCURRENCY && (priorityQueue.length > 0 || brainQueue.length > 0)) {
    const job = priorityQueue.length > 0 ? priorityQueue.shift() : brainQueue.shift();
    activeWorkers++;
    const runPromise = job.type === 'chat' ? processChatJob(job) : processLeadJob(job);
    runPromise.finally(() => {
      activeWorkers--;
      pumpQueue();
    });
  }
}

function sanitizeLeadForOwner(lead) {
  return {
    id: lead.id,
    name: lead.name,
    phone: lead.phone,
    message: lead.message,
    status: lead.status,
    score: lead.score,
    reply: lead.reply,
    source: lead.source || 'api',
    ownerNote: lead.ownerNote || '',
    fallbackUsed: Boolean(lead.fallbackUsed),
    createdAt: lead.createdAt,
    answeredAt: lead.answeredAt || null,
    updatedAt: lead.updatedAt || null,
    error: lead.error || null,
  };
}

function createId(prefix = 'ld') {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

function cleanString(val, maxLen = 1000) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

// Re-queue any pending leads recovered from disk after restart
for (const l of leads) {
  if (l && l.status === 'pending') {
    enqueueLead(l.id);
  }
}

// ---------------------------------------------------------------------------
// Express App
// ---------------------------------------------------------------------------
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

// Local vendor modules (zero CDN / zero broken external dependencies)
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules', 'three')));
app.use('/vendor/bootstrap', express.static(path.join(__dirname, 'node_modules', 'bootstrap', 'dist')));
app.use('/vendor/gsap', express.static(path.join(__dirname, 'node_modules', 'gsap')));

// Static frontend assets
app.use(express.static(path.join(__dirname, 'public')));

// Explicit page routes
app.get('/owner', (_req, res) => {
  res.sendFile('owner.html', { root: path.join(__dirname, 'public'), dotfiles: 'allow' });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, ...computeStats() });
});

app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  sseClients.add(res);
  res.write(`event: snapshot\ndata: ${JSON.stringify({ stats: computeStats() })}\n\n`);

  req.on('close', () => {
    sseClients.delete(res);
  });
});

// Crowd & Owner lead submission endpoint — returns {"id"} immediately
app.post('/api/leads', (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Request body must be a JSON object.' });
  }

  const name = cleanString(body.name, 120) || 'Guest';
  const phone = cleanString(body.phone, 40);
  const message = cleanString(body.message, 2000);

  if (!message) {
    return res.status(400).json({ error: 'message is required.' });
  }

  const lead = {
    id: createId('ld'),
    name,
    phone,
    message,
    status: 'pending',
    score: null,
    reply: '',
    source: 'api',
    createdAt: new Date().toISOString(),
    answeredAt: null,
  };

  leads.push(lead);
  leadMap.set(lead.id, lead);
  scheduleLeadsSave();

  broadcast('lead_created', {
    lead: sanitizeLeadForOwner(lead),
    stats: computeStats(),
  });

  enqueueLead(lead.id);

  return res.status(201).json({ id: lead.id });
});

// Spec endpoint: GET /api/leads/:id -> {"id","status","score","reply"}
app.get('/api/leads/:id', (req, res) => {
  const id = cleanString(req.params.id, 100);
  const lead = leadMap.get(id);
  if (!lead) {
    return res.status(404).json({ error: 'Lead not found.' });
  }
  return res.json({
    id: lead.id,
    status: lead.status,
    score: lead.score,
    reply: lead.reply || '',
  });
});

// Full list for /owner and /?crowd=1
app.get('/api/leads', (_req, res) => {
  return res.json({
    leads: leads.map(sanitizeLeadForOwner),
    stats: computeStats(),
  });
});

// Live 3D receptionist chat endpoint (with conversation history)
app.post('/api/chat', async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Request body must be a JSON object.' });
  }

  const message = cleanString(body.message, 1500);
  if (!message) {
    return res.status(400).json({ error: 'message is required.' });
  }

  const name = cleanString(body.name, 120) || 'Lobby Visitor';
  const phone = cleanString(body.phone, 40);
  const leadIdInput = cleanString(body.leadId, 100);
  const history = Array.isArray(body.history) ? body.history.slice(-10) : [];
  const floorRaw = Number(body.currentFloor);
  const currentFloor = Number.isFinite(floorRaw) && floorRaw >= 2 && floorRaw <= 20 ? Math.round(floorRaw) : 12;
  const currentWing = ['A', 'B', 'C'].includes(String(body.currentWing || '').toUpperCase()) ? String(body.currentWing).toUpperCase() : 'A';

  const smartPlan = generateIntelligentReply({
    message,
    history,
    bookings,
    leads,
    currentFloor,
    currentWing,
    isChat: true,
  });

  const richPrompt = buildRichSystemPrompt({ bookings, floor: currentFloor, wing: currentWing, userMessage: message });

  const historyText = history
    .filter((m) => m && typeof m.text === 'string' && m.text.trim())
    .map((m) => `${m.role === 'receptionist' ? 'Receptionist' : 'Visitor'}: ${m.text.trim().slice(0, 400)}`)
    .join('\n');

  const promptMessage = historyText
    ? `Recent conversation:\n${historyText}\n\nLatest message from ${name}: ${message}`
    : `Visitor ${name} just walked up to the reception desk and said: ${message}`;

  // Upsert live lobby visitor lead so owner dashboard sees them immediately
  let lead = leadIdInput ? leadMap.get(leadIdInput) : null;
  if (!lead) {
    lead = {
      id: createId('ld'),
      name,
      phone,
      message,
      status: 'pending',
      score: null,
      reply: '',
      source: 'lobby',
      createdAt: new Date().toISOString(),
      answeredAt: null,
    };
    leads.push(lead);
    leadMap.set(lead.id, lead);
    scheduleLeadsSave();
    broadcast('lead_created', {
      lead: sanitizeLeadForOwner(lead),
      stats: computeStats(),
    });
  } else {
    lead.name = name || lead.name;
    lead.phone = phone || lead.phone;
    lead.message = message;
    lead.status = 'pending';
    scheduleLeadsSave();
  }

  try {
    if (Date.now() < brainUnavailableUntil) {
      throw new Error('Brain cooling down');
    }
    const parsed = await enqueueChat(richPrompt, promptMessage);
    lead.status = 'done';
    lead.score = parsed.score;
    lead.reply = parsed.reply;
    lead.fallbackUsed = false;
    lead.answeredAt = new Date().toISOString();
    lead.error = undefined;
    scheduleLeadsSave();

    broadcast('lead_updated', {
      lead: sanitizeLeadForOwner(lead),
      stats: computeStats(),
    });

    return res.json({
      leadId: lead.id,
      reply: parsed.reply,
      score: parsed.score,
      offerLift: Boolean(parsed.offerLift || smartPlan.offerLift),
      offerBook: Boolean(parsed.offerBook || smartPlan.offerBook),
      action: smartPlan.action || null,
    });
  } catch (err) {
    lead.status = 'done';
    lead.score = smartPlan.score;
    lead.reply = smartPlan.reply;
    lead.fallbackUsed = false;
    lead.error = err?.message === 'Brain cooling down' ? undefined : (err?.message || undefined);
    lead.answeredAt = new Date().toISOString();
    scheduleLeadsSave();
    broadcast('lead_updated', {
      lead: sanitizeLeadForOwner(lead),
      stats: computeStats(),
    });
    return res.json({
      leadId: lead.id,
      reply: smartPlan.reply,
      score: smartPlan.score,
      offerLift: Boolean(smartPlan.offerLift),
      offerBook: Boolean(smartPlan.offerBook),
      action: smartPlan.action || null,
      smartEngine: true,
    });
  }
});

// Full Lead Management (update score/status/note, retry, delete)
app.patch('/api/leads/:id', (req, res) => {
  const lead = leadMap.get(cleanString(req.params.id, 100));
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });
  const body = req.body || {};
  if (body.score !== undefined) {
    const sc = normalizeScore(body.score);
    if (!sc) return res.status(400).json({ error: 'score must be HOT, WARM, or COLD.' });
    lead.score = sc;
  }
  if (body.status !== undefined) {
    if (!['pending', 'done', 'error'].includes(body.status)) return res.status(400).json({ error: 'Invalid status.' });
    lead.status = body.status;
  }
  if (typeof body.ownerNote === 'string') lead.ownerNote = cleanString(body.ownerNote, 600);
  lead.updatedAt = new Date().toISOString();
  scheduleLeadsSave();
  broadcast('lead_updated', { lead: sanitizeLeadForOwner(lead), stats: computeStats() });
  return res.json({ lead: sanitizeLeadForOwner(lead), stats: computeStats() });
});

app.post('/api/leads/:id/retry', (req, res) => {
  const lead = leadMap.get(cleanString(req.params.id, 100));
  if (!lead) return res.status(404).json({ error: 'Lead not found.' });
  lead.status = 'pending';
  lead.error = undefined;
  scheduleLeadsSave();
  broadcast('lead_updated', { lead: sanitizeLeadForOwner(lead), stats: computeStats() });
  enqueueLead(lead.id);
  return res.json({ id: lead.id, status: 'pending' });
});

app.delete('/api/leads/:id', (req, res) => {
  const id = cleanString(req.params.id, 100);
  const idx = leads.findIndex((l) => l.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Lead not found.' });
  leads.splice(idx, 1);
  leadMap.delete(id);
  queuedLeadIds.delete(id);
  scheduleLeadsSave();
  broadcast('lead_deleted', { id, stats: computeStats() });
  return res.json({ ok: true, id, stats: computeStats() });
});

// Live Stats & Unit Inventory API (Floors 2..20 x Units A/B/C with live bookedCount!)
app.get('/api/stats', (_req, res) => res.json({ ok: true, ...computeStats() }));

app.get('/api/units', (_req, res) => {
  const wings = [
    { key: 'A', facing: 'Sea Link & Arabian Sea', premiumCr: 0.65 },
    { key: 'B', facing: 'Worli Skyline & Metro', premiumCr: 0.0 },
    { key: 'C', facing: 'Central Park & Bay', premiumCr: 0.28 },
  ];
  const units = [];
  for (let f = 2; f <= 20; f++) {
    for (const w of wings) {
      const bookedCount = bookings.filter((b) => b.status !== 'cancelled' && Number(b.floor) === f && b.unitWing === w.key).length;
      const priceCr = +(4.6 + (f - 2) * 0.12 + w.premiumCr).toFixed(2);
      const areaSqft = f >= 18 ? 1085 : (f >= 14 ? 1020 : 980);
      const baseStatus = f % 7 === 0 ? 'Sold' : (f % 3 === 0 ? 'Limited' : 'Available');
      units.push({
        floor: f, unitWing: w.key, facing: w.facing, areaSqft, priceCr,
        priceLabel: `₹${priceCr.toFixed(2)} Cr`,
        status: bookedCount > 0 && baseStatus === 'Available' ? 'Limited' : baseStatus,
        bookedCount,
      });
    }
  }
  return res.json({ total: units.length, units });
});

// CSV Export endpoints for Owner Reporting
app.get('/api/export/leads.csv', (_req, res) => {
  const header = ['ID', 'Name', 'Phone', 'Score', 'Status', 'Source', 'Message', 'Reply', 'CreatedAt'].join(',');
  const rows = leads.map((l) => [l.id, l.name, l.phone, l.score || '', l.status, l.source || 'api', l.message, l.reply || '', l.createdAt].map(csvCell).join(','));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="skyline-leads.csv"');
  return res.send([header, ...rows].join('\n'));
});

app.get('/api/export/bookings.csv', (_req, res) => {
  const header = ['ID', 'Code', 'Name', 'Phone', 'Floor', 'Wing', 'FlatType', 'PreferredTime', 'Status', 'Notes', 'CreatedAt'].join(',');
  const rows = bookings.map((b) => [b.id, b.confirmationCode || '', b.name, b.phone, b.floor || '', b.unitWing || '', b.flatType, b.time, b.status || 'pending', b.notes || '', b.createdAt].map(csvCell).join(','));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="skyline-bookings.csv"');
  return res.send([header, ...rows].join('\n'));
});

// Visit booking endpoints (Full validation + confirmation code + CRUD + status lifecycle!)
app.post('/api/bookings', (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Request body must be a JSON object.' });
  }

  const name = cleanString(body.name, 120);
  const phone = cleanString(body.phone, 40);
  const time = cleanString(body.time, 120);
  const flatType = cleanString(body.flatType, 40) || '2 BHK Sea-Facing';
  const notes = cleanString(body.notes, 500);
  const leadId = cleanString(body.leadId, 100);
  const floorRaw = Number(body.floor);
  const floor = Number.isFinite(floorRaw) && floorRaw >= 2 && floorRaw <= 20 ? Math.round(floorRaw) : null;
  const unitWing = ['A', 'B', 'C'].includes(String(body.unitWing || '').toUpperCase()) ? String(body.unitWing).toUpperCase() : null;

  if (!name || !phone || !time) {
    return res.status(400).json({ error: 'name, phone, and time are required.' });
  }
  const digits = normalizePhoneDigits(phone);
  if (digits.length < 7 || digits.length > 15) {
    return res.status(400).json({ error: 'Please enter a valid phone number (7 to 15 digits).' });
  }
  // Prevent accidental duplicate active booking for same phone & slot
  const dup = bookings.find((b) => b.status !== 'cancelled' && normalizePhoneDigits(b.phone) === digits && b.time.toLowerCase() === time.toLowerCase());
  if (dup) {
    return res.status(409).json({ error: `A visit request for ${time} is already registered (${dup.confirmationCode || dup.id}).` });
  }

  const nowIso = new Date().toISOString();
  const booking = {
    id: createId('bk'),
    confirmationCode: generateConfirmationCode(),
    name,
    phone,
    time,
    flatType,
    floor,
    unitWing,
    notes,
    status: 'pending',
    ownerNote: '',
    leadId: leadId || null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  bookings.push(booking);
  scheduleBookingsSave();

  let lead = leadId ? leadMap.get(leadId) : null;
  if (lead) {
    lead.name = name;
    lead.phone = phone;
    lead.score = 'HOT';
    lead.status = 'done';
    if (!lead.reply) {
      lead.reply = `Thank you, ${name}. Your visit request for ${time} (${booking.confirmationCode}) has been noted. The owner will confirm your slot.`;
    }
    scheduleLeadsSave();
    broadcast('lead_updated', { lead: sanitizeLeadForOwner(lead), stats: computeStats() });
  } else {
    lead = {
      id: createId('ld'),
      name,
      phone,
      message: `Requested a visit for ${flatType}${floor ? ` (Floor ${floor}${unitWing ? ` · Unit ${unitWing}` : ''})` : ''} — ${time}.${notes ? ` Note: ${notes}` : ''}`,
      status: 'done',
      score: 'HOT',
      reply: `Thank you, ${name}. Your visit request (${booking.confirmationCode}) for ${time} is recorded. Visits are Monday to Saturday, 10 AM to 6 PM — the owner will confirm.`,
      source: 'booking',
      createdAt: booking.createdAt,
      answeredAt: booking.createdAt,
    };
    leads.push(lead);
    leadMap.set(lead.id, lead);
    booking.leadId = lead.id;
    scheduleLeadsSave();
    scheduleBookingsSave();
    broadcast('lead_created', { lead: sanitizeLeadForOwner(lead), stats: computeStats() });
  }

  broadcast('booking_created', { booking, stats: computeStats() });
  return res.status(201).json({ id: booking.id, confirmationCode: booking.confirmationCode, booking });
});

app.get('/api/bookings', (req, res) => {
  const statusFilter = cleanString(req.query.status, 20).toLowerCase();
  const list = statusFilter ? bookings.filter((b) => (b.status || 'pending') === statusFilter) : bookings;
  return res.json({ bookings: list, stats: computeStats() });
});

app.get('/api/bookings/:id', (req, res) => {
  const id = cleanString(req.params.id, 100);
  const upperId = id.toUpperCase();
  const booking = bookings.find((b) => b.id === id || (b.confirmationCode && b.confirmationCode.toUpperCase() === upperId));
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });
  return res.json({ booking });
});

app.patch('/api/bookings/:id', (req, res) => {
  const id = cleanString(req.params.id, 100);
  const booking = bookings.find((b) => b.id === id);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });
  const body = req.body || {};
  if (body.status !== undefined) {
    if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(body.status)) {
      return res.status(400).json({ error: 'status must be pending, confirmed, completed, or cancelled.' });
    }
    booking.status = body.status;
  }
  if (typeof body.time === 'string' && body.time.trim()) booking.time = cleanString(body.time, 120);
  if (typeof body.ownerNote === 'string') booking.ownerNote = cleanString(body.ownerNote, 500);
  booking.updatedAt = new Date().toISOString();
  scheduleBookingsSave();
  broadcast('booking_updated', { booking, stats: computeStats() });
  return res.json({ booking, stats: computeStats() });
});

app.delete('/api/bookings/:id', (req, res) => {
  const id = cleanString(req.params.id, 100);
  const idx = bookings.findIndex((b) => b.id === id);
  if (idx === -1) return res.status(404).json({ error: 'Booking not found.' });
  bookings.splice(idx, 1);
  scheduleBookingsSave();
  broadcast('booking_deleted', { id, stats: computeStats() });
  return res.json({ ok: true, id, stats: computeStats() });
});

// Malformed JSON & safe error handler
app.use((err, _req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON payload.' });
  }
  if (err) {
    console.error('[server] Error:', err.message);
    return res.status(err.status || 500).json({ error: 'Request could not be completed.' });
  }
  return next();
});

// 404 handler for unknown API routes
app.use('/api', (_req, res) => {
  return res.status(404).json({ error: 'API route not found.' });
});

if (!process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Skyline Homes running at http://localhost:${PORT}`);
    console.log(`Owner screen: http://localhost:${PORT}/owner`);
    console.log(`Tour mode:    http://localhost:${PORT}/?tour=1`);
    console.log(`Crowd mode:   http://localhost:${PORT}/?crowd=1`);
  });
}

export default app;
