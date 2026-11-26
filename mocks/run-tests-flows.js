#!/usr/bin/env node
/**
 * Peak-utilization flows e2e — reputation, FAQ, win-back, response-time.
 * Built from open-source domain research (OpenGMB review workflows,
 * awesome-n8n-templates WhatsApp FAQ bots, studio win-back patterns).
 *
 *   F1  services healthy + new webhooks registered
 *   F2  FAQ auto-reply: fees question gets the fees answer (not generic)
 *   F3  FAQ auto-reply: unknown question still gets the generic reply
 *   F4  class completed -> WhatsApp review request with GBP link + recorded
 *   F5  5-star review -> testimonial draft recorded + owner notified
 *   F6  draft approved -> draft approved + Postiz post with social-proof UTM
 *   F7  2-star review -> owner alert, NO draft recorded
 *   F8  win-back: stale lead gets re-engagement message
 *   F9  win-back: enrolled member is excluded
 *   F10 agent reply -> hub shows median first-response time
 *   F11 value map includes Google Business Profile with captured reviews
 *
 * Usage: node mocks/run-tests-flows.js   (ghost :8765, n8n :5678, hub :8770)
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

async function waitFor(desc, fn, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { const v = await fn(); if (v) return v; } catch { /* retry */ }
    await sleep(500);
  }
  return null;
}

const state = () => getJson(`${GHOST}/state`).then((r) => r.json);

(async () => {
  console.log('— Peak-utilization flows: reputation, FAQ, win-back (mock mode) —\n');

  // F1: health + webhook readiness
  let g = null; try { g = await getJson(`${GHOST}/healthz`); } catch {}
  check('ghost mock healthy', g && g.json.ok === true);
  const ready = await waitFor('n8n webhooks', async () => {
    return (await post(`${N8N}/webhook/test-winback`, {})).status === 200;
  }, 90000);
  check('n8n win-back webhook registered', !!ready);
  const ready2 = await waitFor('review webhooks', async () => {
    return (await post(`${N8N}/webhook/class-completed`, { event: 'class.completed', attendee: { name: 'Probe', phone: '' } })).status === 200;
  }, 60000);
  check('n8n review webhooks registered', !!ready2);
  await sleep(2000);

  // F2/F3: FAQ auto-reply
  const faqPhone = '919812340101';
  await post(`${GHOST}/simulate/whatsapp-inbound`, { from: faqPhone, pushName: 'Fees Asker', text: 'what are the fees for monthly classes?' });
  const feesReply = await waitFor('fees FAQ reply', async () => {
    const s = await state();
    return (s.outbox || []).find((m) => String(m.to || '').includes(faqPhone) && m.text.includes('2,500')) || null;
  });
  check('FAQ: fees question gets fees answer', !!feesReply);
  const genPhone = '919812340102';
  await post(`${GHOST}/simulate/whatsapp-inbound`, { from: genPhone, pushName: 'Random Asker', text: 'do you have aerial yoga for kids on weekends' });
  const genReply = await waitFor('generic reply', async () => {
    const s = await state();
    return (s.outbox || []).find((m) => String(m.to || '').includes(genPhone) && /Namaste/.test(m.text) && /reply within a few hours/.test(m.text)) || null;
  });
  check('FAQ: unknown question gets generic reply', !!genReply);

  // F4: review request after class
  const studentPhone = '919812340103';
  const reqsBefore = (await state()).reviewRequests.length;
  await post(`${GHOST}/simulate/class-completed`, { name: 'Kavya Nair', phone: studentPhone });
  const reviewReq = await waitFor('review request sent', async () => {
    const s = await state();
    const msg = (s.outbox || []).find((m) => String(m.to || '').includes(studentPhone) && m.text.includes('share.google'));
    return msg && s.reviewRequests.length > reqsBefore ? msg : null;
  });
  check('class completed -> WhatsApp review request with GBP link + recorded', !!reviewReq);

  // F5: 5-star review -> draft + owner notified
  await post(`${GHOST}/simulate/new-review`, { author: 'Test Reviewer', rating: 5, text: 'Best yoga studio in Bengaluru, life changing!' });
  const draft = await waitFor('testimonial draft', async () => {
    const s = await state();
    return (s.contentDrafts || []).find((d) => d.reviewAuthor === 'Test Reviewer' && d.status === 'pending_approval') || null;
  });
  check('5-star review -> testimonial draft recorded', !!draft);
  const ownerNotified = await waitFor('owner notified', async () => {
    const s = await state();
    return (s.outbox || []).find((m) => String(m.to || '').includes('919800000000') && m.text.includes('draft-approved')) || null;
  });
  check('owner notified with approval instructions', !!ownerNotified);

  // F6: approval -> Postiz social-proof post
  await post(`${N8N}/webhook/draft-approved`, { id: draft.id });
  const published = await waitFor('social-proof post scheduled', async () => {
    const s = await state();
    const d = (s.contentDrafts || []).find((x) => x.id === draft.id);
    const post = (s.postizPosts || []).find((p) => JSON.stringify(p.posts || []).includes('utm_campaign=social-proof'));
    return d && d.status === 'approved' && post ? true : null;
  });
  check('draft approved -> approved status + Postiz post with social-proof UTM', !!published);

  // F7: negative review -> alert, no draft
  const draftsBefore = (await state()).contentDrafts.length;
  await post(`${GHOST}/simulate/new-review`, { author: 'Unhappy Person', rating: 2, text: 'Not great' });
  const alertSent = await waitFor('negative review alert', async () => {
    const s = await state();
    return (s.outbox || []).find((m) => String(m.to || '').includes('919800000000') && m.text.includes('Heads up') && m.text.includes('Unhappy Person')) || null;
  });
  const s7 = await state();
  check('2-star review -> owner alert sent', !!alertSent);
  check('2-star review -> no draft recorded', s7.contentDrafts.length === draftsBefore);

  // F8: win-back reaches stale leads
  await post(`${GHOST}/simulate/stale-lead`, { name: 'Old Lead', phone: '919812340104', daysAgo: 30 });
  await post(`${N8N}/webhook/test-winback`, {});
  const winback = await waitFor('win-back message', async () => {
    const s = await state();
    return (s.outbox || []).find((m) => String(m.to || '').includes('919812340104') && /missed you/.test(m.text)) || null;
  });
  check('win-back: stale lead gets re-engagement message', !!winback);

  // F9: win-back excludes enrolled members
  const enrolled = await post(`${GHOST}/simulate/stale-lead`, { name: 'Enrolled Stale', phone: '919812340105', daysAgo: 30 });
  await post(`${GHOST}/simulate/deal-won`, { personId: enrolled.json.person.id, amount: 2500, campaign: 'new-year-2027' });
  const before105 = (await state()).outbox.filter((m) => String(m.to || '').includes('919812340105')).length;
  await post(`${N8N}/webhook/test-winback`, {});
  await sleep(3000);
  const s9 = await state();
  const enrolledMsgs = s9.outbox.filter((m) => String(m.to || '').includes('919812340105') && /missed you/.test(m.text)).length;
  check('win-back: enrolled member excluded', enrolledMsgs === 0 && s9.outbox.filter((m) => String(m.to || '').includes('919812340105')).length === before105);

  // F10: response-time metric in hub
  const conv = await post(`${GHOST}/simulate/chatwoot-lead`, { channel: 'whatsapp', senderName: 'RT Tester', phone: '+919812340106', message: 'hello' });
  await sleep(1000);
  const convId = conv.json && conv.json.fired ? (await state()).conversations.filter((c) => c.senderName === 'RT Tester').slice(-1)[0].id : null;
  await post(`${GHOST}/simulate/agent-reply`, { conversationId: convId });
  const login = await fetch(`${HUB}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user: 'admin', pass: 'adinath123' }), signal: AbortSignal.timeout(5000) });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const derived = (await getJson(`${HUB}/api/derived`, cookie)).json;
  check('hub shows median first-response time', derived.today && typeof derived.today.medianResponseMins === 'number');

  // F11: value map includes Google Business Profile
  const gbp = (derived.value || []).find((v) => v.component === 'Google Business Profile');
  check('value map includes GBP with captured reviews', !!gbp && gbp.value >= 2 && gbp.status === 'producing');

  // F12: lead scoring wired end-to-end (chatwoot lead -> AI score -> grade on person)
  await post(`${GHOST}/simulate/chatwoot-lead`, { channel: 'whatsapp', senderName: 'Score Tester', phone: '+919812340107', message: 'I want to join the morning batch, what are fees?' });
  const scored = await waitFor('lead scored', async () => {
    const s = await state();
    const p = (s.persons || []).find((x) => x.name === 'Score Tester');
    return p && p.customFields && p.customFields['Lead Grade'] ? p : null;
  });
  check('new lead gets AI score + grade on the CRM record', !!scored && ['A', 'B', 'C'].includes(scored.customFields['Lead Grade']));

  // F13: every review gets an AI-drafted owner reply (any rating)
  await post(`${GHOST}/simulate/new-review`, { author: 'Reply Tester', rating: 3, text: 'Decent classes but the studio was crowded.' });
  const reply = await waitFor('owner reply drafted', async () => {
    const s = await state();
    return (s.reviewReplies || []).find((r) => r.reviewAuthor === 'Reply Tester') || null;
  });
  check('3-star review -> AI owner-reply drafted', !!reply && reply.text.includes('Team Adinath'));

  // F14: booking reminder sent within 24h window
  const booking = await post(`${GHOST}/simulate/booking`, { name: 'Booked Client', phone: '919812340108', startsInHours: 20 });
  await post(`${N8N}/webhook/test-reminders`, {});
  const reminded = await waitFor('booking reminder', async () => {
    const s = await state();
    const msg = (s.outbox || []).find((m) => String(m.to || '').includes('919812340108') && /Reminder/.test(m.text));
    const b = (s.bookings || []).find((x) => x.id === booking.json.booking.id);
    return msg && b && b.reminded ? msg : null;
  });
  check('booking within 24h -> WhatsApp reminder + marked reminded', !!reminded);

  // F15: reminders are idempotent (no double-send)
  const reminderCount = (await state()).outbox.filter((m) => String(m.to || '').includes('919812340108') && /Reminder/.test(m.text)).length;
  await post(`${N8N}/webhook/test-reminders`, {});
  await sleep(3000);
  const reminderCountAfter = (await state()).outbox.filter((m) => String(m.to || '').includes('919812340108') && /Reminder/.test(m.text)).length;
  check('reminder not re-sent on next run', reminderCountAfter === reminderCount);

  console.log('\n' + results.join('\n'));
  console.log(`\n${passed}/${passed + failed} checks passed`);
  process.exit(failed ? 1 : 0);
})();
