#!/usr/bin/env node
/**
 * AI workflows + formal verification e2e.
 *
 *   A1  ai-service healthy (Quarkus)
 *   A2  /ai/draft-post: author + social-proof UTM + AI marker
 *   A3  /ai/faq-answer: fees question matched
 *   A4  /ai/faq-answer: unknown question declined (caller falls back)
 *   A5  /ai/nurture-email: day-0 welcome personalized
 *   A6  /ai/score-lead: hot lead = A, cold lead = C
 *   A7  /verify/run on the LIVE trace: all 5 safety invariants hold
 *   A8  mutation: removing a Mautic contact -> I1 violation detected
 *   A9  new 5-star review -> draft text comes from the AI service (marker present)
 *   A10 approving that draft -> Postiz post carries the AI text
 *
 * Usage: node mocks/run-tests-ai.js   (ghost :8765, n8n :5678, ai-service :8081)
 */
const GHOST = process.env.GHOST_URL || 'http://127.0.0.1:8765';
const N8N = process.env.N8N_BASE || 'http://127.0.0.1:5678';
const AI = process.env.AI_SERVICE_URL || 'http://127.0.0.1:8081';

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
      return { status: r.status, json: await r.json().catch(() => ({})) };
    } catch (err) {
      if (i === tries - 1) throw new Error(`GET ${url} failed: ${err.message}`);
      await sleep(1000);
    }
  }
}

async function post(url, body) {
  const r = await fetch(url, {
    method: 'POST', headers: { 'content-type': 'application/json' },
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
  console.log('— AI workflows + formal verification (mock mode) —\n');

  // A1: health
  let h = null; try { h = await getJson(`${AI}/q/health`); } catch {}
  check('ai-service healthy', h && h.json.status === 'UP');
  const ready = await waitFor('n8n webhooks', async () => {
    return (await post(`${N8N}/webhook/test-winback`, {})).status === 200;
  }, 90000);
  check('n8n webhooks registered', !!ready);
  await sleep(1500);

  // A2..A6: AI endpoints
  const draft = await post(`${AI}/ai/draft-post`, { reviewText: 'Wonderful teachers, calm space.', author: 'E2E Reviewer', rating: 5 });
  check('draft-post: author + UTM + AI marker',
    draft.status === 200 && draft.json.text.includes('E2E Reviewer')
    && draft.json.text.includes('utm_campaign=social-proof') && draft.json.text.includes('#AdinathYoga'));
  const faq = await post(`${AI}/ai/faq-answer`, { question: 'what are the fees?' });
  check('faq-answer: fees matched', faq.status === 200 && faq.json.matched === true && faq.json.answer.includes('2,500'));
  const faqMiss = await post(`${AI}/ai/faq-answer`, { question: 'do you teach aerial yoga for kids' });
  check('faq-answer: unknown declined', faqMiss.status === 200 && faqMiss.json.matched === false);
  const email = await post(`${AI}/ai/nurture-email`, { name: 'Anita Deshpande', day: 0, campaign: 'new-year-2027' });
  check('nurture-email: personalized day-0', email.status === 200 && email.json.subject.includes('Anita'));
  const hot = await post(`${AI}/ai/score-lead`, { source: 'whatsapp', campaign: 'new-year-2027', messageCount: 2, responded: true });
  const cold = await post(`${AI}/ai/score-lead`, { source: 'unknown', campaign: '', messageCount: 0, responded: false });
  check('score-lead: hot=A cold=C', hot.json.grade === 'A' && cold.json.grade === 'C');

  // A7: formal verification on the live trace
  const live = await getJson(`${AI}/verify/run`);
  const inv = live.json;
  check('formal verification: all 5 invariants hold on live trace',
    live.status === 200 && inv.ok === true && inv.invariantsChecked === 5,
    inv.ok === false ? JSON.stringify((inv.results || []).filter((r) => !r.ok).map((r) => r.id)) : '');

  // A8: mutation — the verifier must catch a removed Mautic contact
  const s = await state();
  const doctored = JSON.parse(JSON.stringify(s));
  const victim = doctored.mauticContacts.findIndex((c) => (c.tags || []).includes('new-year-2027'));
  if (victim >= 0) doctored.mauticContacts.splice(victim, 1);
  const mutated = await post(`${AI}/verify/check`, doctored);
  const i1 = (mutated.json.results || []).find((r) => r.id === 'I1-no-orphan-campaign-leads');
  check('mutation detected: orphan campaign lead violates I1', victim >= 0 && mutated.json.ok === false && i1 && i1.ok === false);

  // A9: review -> AI-drafted testimonial
  await post(`${GHOST}/simulate/new-review`, { author: 'AI Path Tester', rating: 5, text: 'The 21-day challenge changed my mornings completely.' });
  const aiDraft = await waitFor('AI draft', async () => {
    const st = await state();
    return (st.contentDrafts || []).find((d) => d.reviewAuthor === 'AI Path Tester') || null;
  });
  check('5-star review -> draft written by AI service (marker present)',
    !!aiDraft && aiDraft.text.includes('#AdinathYoga') && aiDraft.text.includes('utm_campaign=social-proof'));

  // A10: approval chain still works with AI text
  if (aiDraft) {
    await post(`${N8N}/webhook/draft-approved`, { id: aiDraft.id });
    const scheduled = await waitFor('AI post scheduled', async () => {
      const st = await state();
      return (st.postizPosts || []).find((p) => JSON.stringify(p.posts || []).includes('#AdinathYoga')
        && JSON.stringify(p.posts || []).includes('AI Path Tester')) || null;
    });
    check('approved AI draft -> Postiz post carries AI text', !!scheduled);
  } else {
    check('approved AI draft -> Postiz post carries AI text', false, 'no draft to approve');
  }

  console.log('\n' + results.join('\n'));
  console.log(`\n${passed}/${passed + failed} checks passed`);
  process.exit(failed ? 1 : 0);
})();
