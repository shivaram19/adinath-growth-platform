#!/usr/bin/env node
/**
 * Phase 2 e2e checks — January campaign flows against ghost mocks + local n8n.
 * Maps 1:1 to the functional requirements in
 * docs/superpowers/specs/2026-11-11-phase2-campaign-design.md
 *
 *   FR-1 form submit -> Mautic contact with campaign tag
 *   FR-2 person in Twenty (source=campaign, campaign=new-year-2027)
 *   FR-3 WhatsApp confirmation to the lead
 *   FR-4 enrolled in nurture campaign (id 2)
 *   FR-5 nurture drip sends one email per member
 *   FR-6 4 weekly posts scheduled (IG+FB) with UTM links
 *   FR-7 publish -> attribution touch with correct campaign
 *
 * Usage: node mocks/run-tests-phase2.js   (ghost on :8765, n8n on :5678)
 */
const GHOST = process.env.GHOST_URL || 'http://127.0.0.1:8765';
const N8N = process.env.N8N_BASE || 'http://127.0.0.1:5678';

process.on('unhandledRejection', (err) => { console.error('UNHANDLED:', err.message); process.exit(1); });

let passed = 0, failed = 0;
const results = [];
function check(name, ok, detail = '') {
  if (ok) { passed++; results.push(`  PASS  ${name}`); }
  else { failed++; results.push(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 5) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
      return await r.json();
    } catch (err) {
      if (i === tries - 1) throw new Error(`GET ${url} failed: ${err.message}`);
      await sleep(1000);
    }
  }
}

async function post(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
  return { status: r.status, json: await r.json().catch(() => ({})) };
}

async function waitFor(desc, fn, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { const v = await fn(); if (v) return v; } catch { /* retry */ }
    await sleep(500);
  }
  return null;
}

const LEAD = { name: 'Anita Deshpande', email: 'anita@example.com', phone: '919812345999' };

(async () => {
  console.log('— Phase 2 simulation: January campaign flows (mock mode) —\n');

  // 0. health + readiness
  let g = null; try { g = await getJson(`${GHOST}/healthz`); } catch {}
  check('ghost mock server healthy', g && g.ok === true);
  let n = false; try { n = (await getJson(`${N8N}/healthz`)).status === 'ok'; } catch {}
  check('n8n healthy', n === true);
  const ready = await waitFor('n8n webhooks registered', async () => {
    const r = await post(`${N8N}/webhook/test-nurture`, {});
    return r.status === 200 ? true : null;
  }, 60000);
  check('n8n phase-2 webhooks registered', !!ready);
  await sleep(3000); // let probe executions settle

  // register Postiz publish webhook (what /postiz/webhook does in production)
  await post(`${GHOST}/postiz/webhook`, { url: `${N8N}/webhook/post-published` });

  // FR-1..FR-4: campaign form submission
  await post(`${GHOST}/simulate/form-submit`, { ...LEAD, campaign: 'new-year-2027' });

  const state = () => getJson(`${GHOST}/state`);

  const mautic = await waitFor('FR-1 mautic contact', async () => {
    const s = await state();
    return s.mauticContacts.find((c) => c.email === LEAD.email) || null;
  });
  check('FR-1 Mautic contact created with campaign tag',
    !!mautic && (mautic.tags || []).includes('new-year-2027'),
    mautic ? `tags=${JSON.stringify(mautic.tags)}` : 'no contact within 15s');

  const person = await waitFor('FR-2 person in CRM', async () => {
    const s = await state();
    return s.persons.find((p) => p.name === LEAD.name) || null;
  });
  check('FR-2 person in Twenty with source + campaign tags',
    !!person && person.customFields['Lead Source'] === 'campaign' && person.customFields['Campaign'] === 'new-year-2027',
    person ? JSON.stringify(person.customFields) : 'no person within 15s');

  const waConfirm = await waitFor('FR-3 whatsapp confirmation', async () => {
    const s = await state();
    return s.outbox.find((o) => o.to === LEAD.phone && o.text.includes('21-Day Challenge')) || null;
  });
  check('FR-3 WhatsApp confirmation sent to lead', !!waConfirm, 'no confirmation in outbox within 15s');

  const enrolled = await waitFor('FR-4 campaign enrollment', async () => {
    const s = await state();
    return mautic && s.campaignMembers.find((m) => m.campaignId === 2 && m.contactId === mautic.id) || null;
  });
  check('FR-4 contact enrolled in nurture campaign', !!enrolled, 'no membership record within 15s');

  // FR-5: nurture drip
  await post(`${N8N}/webhook/test-nurture`, {});
  const email = await waitFor('FR-5 nurture email', async () => {
    const s = await state();
    return mautic && s.emailOutbox.find((e) => e.contactId === mautic.id) || null;
  });
  check('FR-5 nurture email sent to campaign member', !!email, 'no email in Mautic outbox within 15s');

  // FR-6: weekly content scheduling
  await post(`${N8N}/webhook/test-content`, {});
  const posts = await waitFor('FR-6 scheduled posts', async () => {
    const s = await state();
    return s.postizPosts.length >= 4 ? s.postizPosts : null;
  });
  check('FR-6 four posts scheduled in Postiz', !!posts, 'expected 4 posts within 15s');
  if (posts) {
    // scope to scheduler-created campaign posts (other suites add social-proof posts to the same store)
    const campaignPosts = posts.filter((p) => JSON.stringify(p.posts || []).includes('utm_campaign=new-year-2027'));
    const allUtm = campaignPosts.length >= 4 && campaignPosts.every((p) => (p.posts || []).every((ch) => String(ch.content).includes('utm_campaign=new-year-2027')));
    check('FR-6 every post on every channel carries the UTM campaign link', allUtm);
    const allChannels = campaignPosts.every((p) => (p.posts || []).length === 2 && p.posts.map((c) => c.integration).sort().join(',') === 'facebook,instagram');
    check('FR-6 each post scheduled on Instagram + Facebook', allChannels);
  }

  // FR-7: publish -> attribution
  if (posts && posts.length) {
    await post(`${GHOST}/simulate/post-publish`, { postId: posts[0].id });
    const touch = await waitFor('FR-7 attribution touch', async () => {
      const s = await state();
      return s.attribution.find((a) => a.campaign === 'new-year-2027') || null;
    });
    check('FR-7 publish recorded attribution touch with campaign', !!touch, 'no attribution touch within 15s');
    if (touch) check('FR-7 attribution touch has source', ['instagram', 'facebook'].includes(touch.source), `source=${touch.source}`);
  } else {
    check('FR-7 publish recorded attribution touch with campaign', false, 'skipped: no posts');
  }

  console.log('\n' + results.join('\n'));
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
