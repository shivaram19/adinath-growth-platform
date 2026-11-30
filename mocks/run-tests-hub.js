#!/usr/bin/env node
/**
 * Growth Hub e2e checks — thin frontend against ghost mocks + local n8n.
 * Maps 1:1 to docs/superpowers/specs/2026-11-11-growth-hub-uiux-design.md §3–5.
 *
 *   H1  services healthy, n8n webhooks registered
 *   H2  auth gate: API 401 + page 302 when logged out
 *   H3  login issues session cookie; /api/me returns role
 *   H4  /api/derived exposes today+leads+campaigns+scoreboard+health
 *   H5  landing page /join.html is public and contains the form
 *   H6  landing form submission flows through hub proxy + n8n -> lead visible with campaign tag
 *   H7  leads kanban API groups every lead into a stage; lead detail page renders
 *   H8  WhatsApp confirmation + nurture email recorded for landing lead
 *   H9  cockpit renders + campaign funnel present
 *   H10 deal won -> scoreboard revenue + keep verdict; lead moves to Enrolled
 *   H11 settings: owner ok, member 403, member still reads leads
 *   H12 dead-letter -> Today page shows it via derived
 *   H13 conversation captured -> appears in Today open conversations
 *
 * Usage: node mocks/run-tests-hub.js   (ghost :8765, n8n :5678, hub :8770)
 */
const GHOST = process.env.GHOST_URL || 'http://127.0.0.1:8765';
const N8N = process.env.N8N_BASE || 'http://127.0.0.1:5678';
const HUB = process.env.HUB_URL || 'http://127.0.0.1:8770';

process.on('unhandledRejection', (err) => { console.error('UNHANDLED:', err.message); process.exit(1); });

let passed = 0, failed = 0;
const results = [];
function check(name, ok, detail = '') {
  if (ok) { passed++; results.push(`  PASS  ${name}`); }
  else { failed++; results.push(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, cookie, tries = 5) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: cookie ? { cookie } : {}, signal: AbortSignal.timeout(5000) });
      return { status: r.status, json: await r.json().catch(() => ({})) };
    } catch (err) {
      if (i === tries - 1) throw new Error(`GET ${url} failed: ${err.message}`);
      await sleep(1000);
    }
  }
}

async function post(url, body, cookie) {
  const r = await fetch(url, {
    method: 'POST', headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
  });
  return { status: r.status, json: await r.json().catch(() => ({})) };
}

async function getText(url, cookie) {
  const r = await fetch(url, { headers: cookie ? { cookie } : {}, redirect: 'manual', signal: AbortSignal.timeout(5000) });
  return { status: r.status, text: await r.text().catch(() => '') };
}

async function login(user, pass) {
  const r = await fetch(`${HUB}/api/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ user, pass }), signal: AbortSignal.timeout(5000),
  });
  return { status: r.status, json: await r.json().catch(() => ({})), cookie: r.headers.get('set-cookie') && r.headers.get('set-cookie').split(';')[0] };
}

async function waitFor(desc, fn, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { const v = await fn(); if (v) return v; } catch { /* retry */ }
    await sleep(500);
  }
  return null;
}

const LEAD = { name: 'Hub Test Lead', email: `hub-${Date.now()}@example.com`, phone: '919812340001' };

(async () => {
  console.log('— Growth Hub simulation: frontend e2e (mock mode) —\n');

  // H1: health + webhook readiness
  let g = null; try { g = await getJson(`${GHOST}/healthz`); } catch {}
  check('ghost mock healthy', g && g.json.ok === true);
  let h = null; try { h = await getJson(`${HUB}/healthz`); } catch {}
  check('hub healthy', h && h.json.ok === true);
  const ready = await waitFor('n8n webhooks', async () => {
    return (await post(`${N8N}/webhook/test-nurture`, {})).status === 200;
  }, 60000);
  check('n8n webhooks registered', !!ready);
  await sleep(2000);

  // H2: auth gate
  const noAuth = await getJson(`${HUB}/api/derived`);
  check('API rejects unauthenticated read (401)', noAuth.status === 401);
  const noAuthPage = await getText(`${HUB}/`);
  check('pages redirect when logged out (302)', noAuthPage.status === 302);

  // H3: login
  const bad = await login('admin', 'wrong');
  check('bad credentials rejected (401)', bad.status === 401);
  const owner = await login('admin', 'adinath123');
  check('login returns owner role + cookie', owner.status === 200 && owner.json.role === 'owner' && !!owner.cookie);
  const me = await getJson(`${HUB}/api/me`, owner.cookie);
  check('session cookie authenticates /api/me', me.status === 200 && me.json.user === 'admin');

  // H4: derived API shape
  const derived = (await getJson(`${HUB}/api/derived`, owner.cookie)).json;
  check('derived exposes all sections',
    derived && derived.today && derived.leads && derived.campaigns && derived.scoreboard && derived.health
    && Array.isArray(derived.leads.stages) && derived.leads.stages.length === 3);
  check('health lists all seven services (incl. content studio)', (derived.health || []).length === 7
    && derived.health.some((h) => h.service === 'Content Studio (Carrusel)'));

  // H5: landing page public
  const join = await getText(`${HUB}/join.html`);
  check('landing page public (200, form + hook present)', join.status === 200 && join.text.includes('21-Day') && join.text.includes('join-form'));

  // H6: landing form -> hub proxy -> n8n -> hub-visible lead
  const form = await post(`${HUB}/simulate/form-submit`, { ...LEAD, campaign: 'new-year-2027' });
  check('landing form accepted by hub proxy', form.status === 200 && form.json.fired === 'campaign-form');
  const appeared = await waitFor('lead visible via hub API', async () => {
    const d = (await getJson(`${HUB}/api/derived`, owner.cookie)).json;
    return d.leads.all.some((p) => p.name === LEAD.name && p.customFields && p.customFields.Campaign === 'new-year-2027') ? true : null;
  });
  check('form -> n8n -> lead visible in hub with campaign tag', !!appeared);

  // H7: kanban grouping + lead detail page
  const d2 = (await getJson(`${HUB}/api/derived`, owner.cookie)).json;
  const totalInStages = d2.leads.stages.reduce((n, s) => n + (d2.leads.byStage[s] || []).length, 0);
  check('kanban groups every lead into a stage', totalInStages === d2.leads.all.length);
  check('Enrolled stage key present', 'Enrolled' in d2.leads.byStage);
  const person = d2.leads.all.find((p) => p.name === LEAD.name);
  const leadPage = await getText(`${HUB}/lead.html?id=${encodeURIComponent(person.id)}`, owner.cookie);
  check('lead detail page serves render shell', leadPage.status === 200 && leadPage.text.includes('/assets/app.js') && leadPage.text.includes('page-body'));

  // H8: WhatsApp confirmation + nurture email recorded
  const st0 = (await getJson(`${GHOST}/state`)).json;
  const wa = (st0.outbox || []).some((m) => m.to.includes(LEAD.phone) && /registered/i.test(m.text));
  check('WhatsApp confirmation recorded for landing lead', wa);
  await post(`${N8N}/webhook/test-nurture`, {}); // trigger the daily drip for the newly enrolled member
  const contact = (st0.mauticContacts || []).find((c) => c.email === LEAD.email);
  const nurtured = await waitFor('nurture email for landing lead', async () => {
    const st = (await getJson(`${GHOST}/state`)).json;
    const c = (st.mauticContacts || []).find((x) => x.email === LEAD.email);
    return c && (st.emailOutbox || []).some((e) => e.contactId === c.id) ? true : null;
  });
  check('nurture email recorded for landing lead', !!nurtured);

  // H9: cockpit data
  const cockpit = await getText(`${HUB}/cockpit.html?campaign=new-year-2027`, owner.cookie);
  const camp = (d2.campaigns || []).find((c) => c.name === 'new-year-2027');
  check('cockpit renders + campaign funnel present', cockpit.status === 200 && cockpit.text.includes('Nurture sequence') && camp && camp.leads >= 1);

  // H10: deal won -> scoreboard + stage move
  const deal = await post(`${GHOST}/simulate/deal-won`, { personId: person.id, amount: 1999, campaign: 'new-year-2027', source: 'instagram' });
  check('deal-won simulator accepts', deal.status === 200);
  const d3 = (await getJson(`${HUB}/api/derived`, owner.cookie)).json;
  const row = (d3.scoreboard || []).find((r) => r.source === 'instagram');
  check('scoreboard shows revenue + keep verdict', !!row && row.revenue >= 1999 && row.verdict === 'keep');
  const enrolled = (d3.leads.byStage['Enrolled'] || []).some((p) => p.id === person.id);
  check('won lead moves to Enrolled column', enrolled);

  // H11: settings role gate
  const member = await login('staff', 'adinath123');
  const ownerSettings = await getJson(`${HUB}/api/settings`, owner.cookie);
  const memberSettings = await getJson(`${HUB}/api/settings`, member.cookie);
  check('owner reads settings', ownerSettings.status === 200 && Array.isArray(ownerSettings.json.users));
  check('member blocked from settings (403)', memberSettings.status === 403);
  const memberDerived = await getJson(`${HUB}/api/derived`, member.cookie);
  check('member still reads leads data', memberDerived.status === 200);

  // H12: dead letter banner
  await post(`${GHOST}/simulate/dead-letter`, { lead: LEAD.name, reason: 'n8n unreachable' });
  const d4 = (await getJson(`${HUB}/api/derived`, owner.cookie)).json;
  check('dead-letter surfaces via derived.today', (d4.today.deadLetters || []).some((x) => x.lead === LEAD.name));

  // H13: conversation capture -> Today open conversations
  const conv = await post(`${GHOST}/simulate/chatwoot-lead`, { channel: 'whatsapp', senderName: 'Hub Conv Test', phone: '+919812340002', message: 'batch timings?' });
  check('chatwoot-lead simulator accepts', conv.status === 200);
  const d5 = await waitFor('open conversation in derived', async () => {
    const d = (await getJson(`${HUB}/api/derived`, owner.cookie)).json;
    return d.today.openConversations.some((c) => c.senderName === 'Hub Conv Test') ? d : null;
  });
  check('new conversation appears in Today open list', !!d5);

  // H14: value map present with all components (outcome contract)
  const d6 = (await getJson(`${HUB}/api/derived`, owner.cookie)).json;
  const comps = (d6.value || []).map((v) => v.component);
  check('value map lists all platform components',
    ['Chatwoot', 'WhatsApp (Evolution)', 'Twenty CRM', 'Mautic', 'Postiz', 'n8n', 'Growth Hub']
      .every((c) => comps.includes(c)));
  check('every value row has metric + status', (d6.value || []).every((v) => v.metric && v.status));

  // H15: components exercised by this suite show producing status
  const producing = Object.fromEntries((d6.value || []).map((v) => [v.component, v.status]));
  check('capture/response/nurture/publish components producing value',
    ['Chatwoot', 'WhatsApp (Evolution)', 'Twenty CRM', 'Mautic', 'Postiz'].every((c) => producing[c] === 'producing'));

  // H16: value map page serves
  const valuePage = await getText(`${HUB}/value.html`, owner.cookie);
  check('value map page serves', valuePage.status === 200 && valuePage.text.includes('outcome contract'));

  console.log('\n' + results.join('\n'));
  console.log(`\n${passed}/${passed + failed} checks passed`);
  process.exit(failed ? 1 : 0);
})();
