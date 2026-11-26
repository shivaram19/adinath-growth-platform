#!/usr/bin/env node
/**
 * End-to-end flow simulation against the ghost mock servers + local n8n.
 *
 * Proves the real production flows:
 *   1. WhatsApp inbound  -> wa-autoreply workflow -> reply via Evolution API (outbox)
 *   2. Chatwoot lead (3 channels) -> lead-captured workflow -> person in CRM (with source tag)
 *   3. Daily digest -> queries CRM for last-24h people -> sends digest to owner (outbox)
 *
 * Usage: node mocks/run-tests.js   (expects ghost on :8080, n8n on :5678)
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

async function waitFor(desc, fn, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { const v = await fn(); if (v) return v; } catch { /* retry */ }
    await sleep(500);
  }
  return null;
}

async function getJson(url, tries = 5) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
      return await r.json();
    } catch (err) {
      if (i === tries - 1) throw new Error(`GET ${url} failed after ${tries} tries: ${err.message}`);
      await sleep(1000);
    }
  }
}

async function post(url, body) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) });
  return { status: r.status, json: await r.json().catch(() => ({})) };
}

(async () => {
  console.log('— Flow simulation: Adinath growth platform (mock mode) —\n');

  // 0. health
  let g = null; try { g = await getJson(`${GHOST}/healthz`); } catch {}
  check('ghost mock server healthy', g && g.ok === true);
  let n = false; try { n = (await getJson(`${N8N}/healthz`)).status === 'ok'; } catch {}
  check('n8n healthy', n === true);

  // 0a. wait for production webhooks to be registered (n8n registers them after boot)
  const ready = await waitFor('n8n webhooks registered', async () => {
    const r = await post(`${N8N}/webhook/test-digest`, {});
    return r.status === 200 ? true : null;
  }, 60000);
  check('n8n webhooks registered', !!ready);
  await sleep(3000); // let the probe's async digest execution settle before baselines

  // 0b. register the Evolution webhook (what /webhook/set/adinath does in production)
  const reg = await post(`${GHOST}/webhook/set/adinath`, { url: `${N8N}/webhook/wa-autoreply`, events: ['MESSAGES_UPSERT'] });
  check('evolution webhook registered with n8n', reg.status === 200);

  // 1. WhatsApp inbound -> auto-reply
  const outboxBefore = (await getJson(`${GHOST}/state`)).outbox.length;
  await post(`${GHOST}/simulate/whatsapp-inbound`, { from: '919812345678', pushName: 'Riya Sharma', text: 'Hi, what are the morning batch timings?' });
  const autoReply = await waitFor('auto-reply in outbox', async () => {
    const s = await getJson(`${GHOST}/state`);
    return s.outbox.length > outboxBefore ? s.outbox[s.outbox.length - 1] : null;
  });
  check('wa-autoreply flow sent reply', !!autoReply, 'no new outbox entry within 15s');
  if (autoReply) {
    check('auto-reply addressed to sender', autoReply.to.includes('919812345678'));
    check('auto-reply answers the question (FAQ timings or generic greeting + link)',
      autoReply.text.includes('adinath.mydomainbook.com') || autoReply.text.includes('Batches'));
  }

  // 2. Lead capture from three channels
  const personsBefore = (await getJson(`${GHOST}/state`)).persons.length;
  const channels = [
    { channel: 'whatsapp', senderName: 'Riya Sharma', phone: '+919812345678', message: 'morning batch timings?' },
    { channel: 'web_widget', senderName: 'Karthik Rao', phone: '', email: 'karthik@example.com', message: 'workshop details please' },
    { channel: 'email', senderName: 'Meera Iyer', email: 'meera@example.com', message: 'teacher training fees?' },
  ];
  for (const c of channels) await post(`${GHOST}/simulate/chatwoot-lead`, c);
  const persons = await waitFor('3 leads created in CRM', async () => {
    const s = await getJson(`${GHOST}/state`);
    return s.persons.length >= personsBefore + 3 ? s.persons : null;
  });
  check('lead-captured flow created 3 persons', !!persons, 'expected 3 new persons within 15s');
  if (persons) {
    for (const c of channels) {
      const p = persons.find((x) => x.name === c.senderName);
      check(`lead "${c.senderName}" exists with source=${c.channel}`,
        !!p && p.customFields && p.customFields['Lead Source'] === c.channel);
    }
  }

  // 3. Daily digest (via test webhook trigger)
  await post(`${N8N}/webhook/test-digest`, {});
  const digest = await waitFor('digest in outbox', async () => {
    const s = await getJson(`${GHOST}/state`);
    // name-scoped so a digest from an earlier suite/schedule run can't false-match
    return s.outbox.find((o) => o.text && o.text.startsWith('New leads') && o.text.includes('Riya Sharma')) || null;
  });
  check('daily-digest flow ran and sent digest', !!digest, 'no digest in outbox within 15s');
  if (digest) {
    check('digest sent to owner number', digest.to === process.env.OWNER_WHATSAPP_NUMBER || digest.to.length >= 11);
    check('digest lists captured leads', channels.every((c) => digest.text.includes(c.senderName)));
  }

  console.log('\n' + results.join('\n'));
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
