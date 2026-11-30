#!/usr/bin/env node
/**
 * Adinath Growth Hub — thin custom frontend over the growth platform.
 * Serves hub/public plus a session-authenticated read API derived from the
 * ghost mock state (the same surfaces the n8n workflows use).
 * Zero dependencies (Node >= 18).
 *
 * Auth: HUB_USERS="admin:pass:owner,staff:pass:member" (session cookie).
 * Pages other than /login.html and /join.html require a session (302 otherwise).
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.HUB_PORT || 8770);
const GHOST = process.env.MOCK_GHOST_URL || 'http://127.0.0.1:8765';
const AI = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8081';
const CARRUSEL = process.env.CARRUSEL_URL || 'http://127.0.0.1:3000';
const PUBLIC_DIR = path.join(__dirname, 'public');
const SESSION_TTL = 8 * 60 * 60 * 1000;

const USERS = (process.env.HUB_USERS || 'admin:adinath123:owner')
  .split(',').map((s) => { const [user, pass, role] = s.split(':'); return { user, pass, role }; });
const sessions = new Map(); // token -> { user, role, exp }

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  try {
    const parsed = JSON.parse(raw || '{}');
    return typeof parsed === 'string' ? JSON.parse(parsed) : parsed;
  } catch { return {}; }
}

function cookie(req, name) {
  const m = (req.headers.cookie || '').match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
  return m ? decodeURIComponent(m[1]) : null;
}

function sessionFor(req) {
  const token = cookie(req, 'hub_session');
  if (!token) return null;
  const s = sessions.get(token);
  if (!s || s.exp < Date.now()) { sessions.delete(token); return null; }
  return s;
}

function json(res, code, payload, extraHeaders = {}) {
  res.writeHead(code, { 'content-type': 'application/json', ...extraHeaders });
  res.end(JSON.stringify(payload));
}

async function ghostState() {
  const r = await fetch(`${GHOST}/state`, { signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error(`ghost /state returned ${r.status}`);
  return r.json();
}

async function verificationStatus() {
  try {
    const r = await fetch(`${AI}/verify/run`, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return null;
    const rep = await r.json();
    return {
      ok: rep.ok === true,
      invariantsChecked: rep.invariantsChecked || 0,
      failed: (rep.results || []).filter((x) => !x.ok).length,
    };
  } catch { return null; }
}

// Content studio probe: real check against the open-carrusel service (carousels designed).
async function studioStatus() {
  try {
    const r = await fetch(`${CARRUSEL}/api/carousels`, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) return null;
    const rep = await r.json();
    return { carousels: (rep.carousels || []).length };
  } catch { return null; }
}

const STAGES = ['Lead', 'Qualified', 'Enrolled'];
const stageOf = (p) => (p.customFields && p.customFields['Stage']) || 'Lead';

function derive(state) {
  const now = Date.now();
  const iso = (ms) => new Date(now - ms).toISOString();
  const persons = state.persons || [];
  const campaigns = {};
  const campaignRow = (name) => campaigns[name] || (campaigns[name] = { name, leads: 0, signups7d: 0, deals: 0, revenue: 0 });

  for (const p of persons) {
    const c = p.customFields && p.customFields.Campaign;
    if (!c) continue;
    const row = campaignRow(c);
    row.leads++;
    if (p.createdAt >= iso(7 * 24 * 3600 * 1000)) row.signups7d++;
  }
  for (const d of state.deals || []) {
    const row = campaignRow(d.campaign);
    row.deals++;
    row.revenue += d.amount;
  }

  const byCampaign = {};
  for (const t of state.attribution || []) {
    const row = byCampaign[t.source] || (byCampaign[t.source] = { source: t.source, touches: 0, campaigns: new Set(), leads: 0, deals: 0, revenue: 0 });
    row.touches++;
    row.campaigns.add(t.campaign);
  }
  for (const p of persons) {
    const c = p.customFields && p.customFields.Campaign;
    if (!c) continue;
    for (const row of Object.values(byCampaign)) {
      if (row.campaigns.has(c)) row.leads++;
    }
  }
  for (const d of state.deals || []) {
    const row = byCampaign[d.source];
    if (row) { row.deals++; row.revenue += d.amount; }
  }
  const scoreboard = Object.values(byCampaign).map((r) => ({
    ...r,
    campaigns: [...r.campaigns],
    verdict: r.leads >= 2 || r.revenue > 0 ? 'keep' : 'watch',
  }));

  const openConversations = (state.conversations || []).filter((c) => c.status === 'open');
  const deadLetters = state.deadLetters || [];
  const responded = (state.conversations || []).filter((c) => c.firstResponseAt);
  const responseMins = responded
    .map((c) => (new Date(c.firstResponseAt) - new Date(c.createdAt)) / 60000)
    .sort((a, b) => a - b);
  const medianResponseMins = responseMins.length ? Math.round(responseMins[Math.floor(responseMins.length / 2)]) : null;
  const producing = (v) => v > 0 ? 'producing' : 'idle';
  // Each impact claim carries the research it is measured on.
  // kind: 'study' (peer-reviewed/HBR-grade), 'survey' (industry survey), 'internal' (our own SLO, no external claim).
  const value = [
    { component: 'Chatwoot', role: 'Capture every inquiry', metric: 'conversations captured', value: (state.conversations || []).length, status: producing((state.conversations || []).length),
      source: { label: 'Launch Social Cloud, Social Media Trends 2025 — customers expect real-time replies in one place', url: 'https://www.launchsocialcloud.com/top-social-media-trends-for-2025-what-small-businesses-must-watch', kind: 'survey' } },
    { component: 'WhatsApp (Evolution)', role: 'Instant first response', metric: 'messages sent', value: (state.outbox || []).length, status: producing((state.outbox || []).length),
      source: { label: 'Oldroyd, Lead Response Management Study (MIT/InsideSales 2007; HBR 2011) — 5-min response: 100x contact, 21x qualification', url: 'https://callsetter.ai/blog/speed-to-lead', kind: 'study' } },
    { component: 'Twenty CRM', role: 'Pipeline truth → deals', metric: 'persons / deals won', value: `${persons.length} / ${(state.deals || []).length}`, status: producing(persons.length),
      source: { label: 'Nucleus Research — CRM returns $8.71 per $1 spent', url: 'https://blogrator.com/blog/best-crm-small-business-comparison', kind: 'study' } },
    { component: 'Mautic', role: 'Nurture → enrollment', metric: 'nurture emails sent', value: (state.emailOutbox || []).length, status: producing((state.emailOutbox || []).length),
      source: { label: 'Demand Gen Report 2015 — nurtured leads produce 20% more sales opportunities', url: 'https://www.demandgenreport.com/', kind: 'survey' } },
    { component: 'Postiz', role: 'Organic reach → attributed leads', metric: 'publish touches', value: (state.attribution || []).length, status: producing((state.attribution || []).length),
      source: { label: '20 Minute Marketing — inconsistent posting is a top small-business mistake', url: 'https://www.20minutemarketing.co.nz/blog/best-social-media-management-platforms-small-business', kind: 'survey' } },
    { component: 'Google Business Profile', role: 'Local discovery via reviews', metric: 'reviews captured', value: (state.reviews || []).length, status: producing((state.reviews || []).length),
      source: { label: 'Luca (UC Berkeley/HBR 2016) — +1 review star → 5–9% revenue; BrightLocal: ~98% read reviews for local businesses', url: 'https://www.brightlocal.com/research/local-consumer-review-survey/', kind: 'study' } },
    { component: 'AI Service (Quarkus)', role: 'Testimonial drafts, FAQ answers, lead scoring — content that would cost agency hours', metric: 'AI drafts created', value: (state.contentDrafts || []).length, status: producing((state.contentDrafts || []).length),
      source: { label: 'McKinsey 2023, Economic Potential of Generative AI — marketing is a top productivity-gain function', url: 'https://www.mckinsey.com/capabilities/mckinsey-digital/our-insights/the-economic-potential-of-generative-ai-the-next-productivity-frontier', kind: 'study' } },
    { component: 'n8n', role: 'Integration reliability', metric: 'dead letters', value: deadLetters.length, status: deadLetters.length === 0 ? 'producing' : 'degraded',
      source: { label: 'Internal SLO: zero dead-lettered leads (a failed lead is never silent)', url: '/settings.html', kind: 'internal' } },
    { component: 'Growth Hub', role: 'Daily action + strategy decisions', metric: 'open needs-action items', value: openConversations.length + deadLetters.length, status: 'producing',
      source: { label: 'Internal SLO: founder sees every needs-action item in one glance', url: '/', kind: 'internal' } },
  ];

  return {
    today: {
      newLeads24h: persons.filter((p) => p.createdAt >= iso(24 * 3600 * 1000)).length,
      openConversations: (state.conversations || []).filter((c) => c.status === 'open'),
      postsScheduled: (state.postizPosts || []).filter((p) => p.status === 'scheduled').length,
      signups7d: persons.filter((p) => p.createdAt >= iso(7 * 24 * 3600 * 1000)).length,
      emailsSent24h: (state.emailOutbox || []).filter((e) => e.sentAt >= iso(24 * 3600 * 1000)).length,
      medianResponseMins,
      deadLetters: state.deadLetters || [],
    },
    leads: {
      stages: STAGES,
      byStage: Object.fromEntries(STAGES.map((s) => [s, persons.filter((p) => stageOf(p) === s)])),
      all: persons,
    },
    campaigns: Object.values(campaigns),
    scoreboard,
    value,
    health: ['Twenty CRM', 'Chatwoot', 'Mautic', 'Postiz', 'WhatsApp (Evolution)', 'n8n'].map((service) => ({
      service, status: 'ok', detail: 'mock',
    })),
  };
}

function serveStatic(res, filePath) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'content-type': 'text/plain' });
      return res.end('not found');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'content-type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const body = req.method === 'POST' ? await readBody(req) : {};
  const sess = sessionFor(req);

  if (url.pathname === '/healthz') return json(res, 200, { ok: true, service: 'hub' });

  // --- auth ---
  if (url.pathname === '/api/login' && req.method === 'POST') {
    const u = USERS.find((x) => x.user === body.user && x.pass === body.pass);
    if (!u) return json(res, 401, { error: 'invalid credentials' });
    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, { user: u.user, role: u.role, exp: Date.now() + SESSION_TTL });
    return json(res, 200, { user: u.user, role: u.role }, {
      'set-cookie': `hub_session=${token}; Path=/; HttpOnly; SameSite=Lax`,
    });
  }
  if (url.pathname === '/api/logout' && req.method === 'POST') {
    const token = cookie(req, 'hub_session');
    if (token) sessions.delete(token);
    return json(res, 200, { ok: true }, { 'set-cookie': 'hub_session=; Path=/; Max-Age=0' });
  }
  if (url.pathname === '/api/me') {
    return sess ? json(res, 200, { user: sess.user, role: sess.role }) : json(res, 401, { error: 'not authenticated' });
  }

  // --- authenticated read API ---
  if (url.pathname === '/api/state' || url.pathname === '/api/derived') {
    if (!sess) return json(res, 401, { error: 'not authenticated' });
    try {
      const state = await ghostState();
      if (url.pathname === '/api/state') return json(res, 200, state);
      const derived = derive(state);
      const verification = await verificationStatus();
      derived.verification = verification;
      derived.value.push({
        component: 'Formal Verification (Quarkus)',
        role: 'Proof the workflows keep their contracts — a broken flow is caught before it costs a lead',
        metric: 'safety invariants holding',
        value: verification ? `${verification.invariantsChecked - verification.failed}/${verification.invariantsChecked}` : 'unreachable',
        status: !verification ? 'idle' : verification.ok ? 'producing' : 'degraded',
        source: { label: 'Internal SLO: 5 safety invariants checked on every trace; mutation-tested verifier', url: '/value.html', kind: 'internal' },
      });
      const studio = await studioStatus();
      derived.studio = { url: CARRUSEL, carousels: studio ? studio.carousels : 0, reachable: !!studio };
      derived.value.push({
        component: 'Content Studio (open-carrusel)',
        role: 'AI-drafted reviews + FAQs become on-brand Instagram carousels — designed in minutes, exported pixel-perfect, then scheduled via Postiz',
        metric: 'carousels designed',
        value: studio ? studio.carousels : 'unreachable',
        status: !studio ? 'idle' : studio.carousels > 0 ? 'producing' : 'idle',
        source: { label: 'Socialinsider carousel study (via Search Engine Journal, 35M-post dataset) — carousels avg 1.92% engagement per post vs 1.74% images, 1.45% video; highest save rate of any format (2025-26 report)', url: 'https://www.searchenginejournal.com/instagram-carousels/379311/', kind: 'survey' },
      });
      derived.health.push({
        service: 'Content Studio (Carrusel)',
        status: studio ? 'ok' : 'unreachable',
        detail: studio ? `${studio.carousels} carousel(s) designed` : 'start it: npm run carrusel',
      });
      return json(res, 200, derived);
    } catch (err) {
      return json(res, 502, { error: `upstream: ${err.message}` });
    }
  }
  if (url.pathname === '/api/settings') {
    if (!sess) return json(res, 401, { error: 'not authenticated' });
    if (sess.role !== 'owner') return json(res, 403, { error: 'owner only' });
    return json(res, 200, {
      users: USERS.map((u) => ({ user: u.user, role: u.role })),
      ghost: GHOST,
      notifications: { digest: '09:00 Asia/Kolkata', deadLetterAlert: 'immediate' },
    });
  }

  // --- mock-mode landing-page form proxy (public; on the VPS the form posts to Mautic) ---
  if (url.pathname === '/simulate/form-submit' && req.method === 'POST') {
    try {
      const r = await fetch(`${GHOST}/simulate/form-submit`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
      });
      return json(res, r.status, await r.json().catch(() => ({})));
    } catch (err) {
      return json(res, 502, { error: err.message });
    }
  }

  // --- static pages ---
  const PUBLIC_PATHS = ['/login.html', '/join.html'];
  const pathname = url.pathname === '/' ? '/index.html' : url.pathname;
  const filePath = path.join(PUBLIC_DIR, path.normalize(pathname));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403); return res.end('forbidden');
  }
  if (PUBLIC_PATHS.includes(pathname) || pathname.startsWith('/assets/')) {
    return serveStatic(res, filePath);
  }
  if (!sess) {
    res.writeHead(302, { location: '/login.html' });
    return res.end();
  }
  return serveStatic(res, filePath);
});

server.listen(PORT, () => console.log(`[hub] listening on http://localhost:${PORT} (ghost at ${GHOST})`));
