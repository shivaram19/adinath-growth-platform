#!/usr/bin/env node
/**
 * Post 7 — R1 (cycle 2): "Expectation vs reality: week one of the 4-7-8"
 * (4:5, 6 slides). First deployment of the trend radar
 * (docs/trend-radar.md): the expectation-vs-reality split — a format the
 * feed already trusts — carrying the same root fact as the opener
 * (Fincham et al. 2023), told as the honest week-one story.
 * Drives the open-carrusel studio API, exports PNGs, saves artifacts here.
 *
 * Usage: node build.js   (studio must be running: npm run carrusel)
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const STUDIO = process.env.CARRUSEL_URL || 'http://127.0.0.1:3000';
const OUT = __dirname;

const { wrap, wrapPhoto, wrapCardPhoto, withProgress, kicker, footer, focal, lead, ctaButton } = require('../../lib/slide-kit');

const PHOTO = '1506126613408-eca07ce68773.jpg';
const quiet = (html, mt = 140) => `<div style="margin-top:${mt}px">${html}</div>`;

const slides = withProgress([
  // 1 — the hook: the trend names itself
  wrapPhoto(PHOTO, { veil: 0.85, gradient: true }, `
    ${kicker('ADINATH YOGA · PANATHUR ROAD')}
    ${quiet(`
      ${focal('Expectation vs reality:<br/>week one of the 4-7-8.', 64)}
      ${lead('Everyone posts the calm part. Here is the honest version — the true story, before you start.', 40)}
    `)}
    ${footer('Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru')}
  `),
  // 2 — night 1
  wrapCardPhoto(PHOTO, `
    ${kicker('NIGHT 1 · EXPECTED: LIGHTS OUT')}
    ${quiet(`
      ${focal('Real: the mind<br/>talks.', 92)}
      ${lead('You counted, you fidgeted, you replayed the standup. That is not failure — it is a mind meeting silence for the first time in months.', 38)}
    `, 120)}
    ${footer('The talking is the beginning, not the problem.')}
  `),
  // 3 — night 3
  wrapCardPhoto(PHOTO, `
    ${kicker('NIGHT 3 · EXPECTED: INSTANT CALM')}
    ${quiet(`
      ${focal('Real: you remembered<br/>only at bedtime.', 68)}
      ${lead('So anchor it to something you already do — brushing your teeth, switching off the geyser. Intending is not a plan. Attaching is.', 38)}
    `, 120)}
    ${footer('A habit you already have is the hook to hang this on.')}
  `),
  // 4 — night 7
  wrapCardPhoto(PHOTO, `
    ${kicker('NIGHT 7 · EXPECTED: TWENTY MINUTES')}
    ${quiet(`
      ${focal('Real: asleep<br/>mid-count.', 92)}
      ${lead('Twice. That is the long exhale doing its job — slow out-breaths quiet the body\'s alarm (Fincham et al., 2023 — twelve trials, one finding: slow breathing measurably lowers stress).', 36)}
    `, 110)}
    ${footer('Falling asleep on the count is the technique working.')}
  `),
  // 5 — what actually changes
  wrapCardPhoto(PHOTO, `
    ${kicker('WHAT ACTUALLY CHANGES')}
    ${quiet(`
      ${focal('Not fireworks.<br/>A pause.', 92)}
      ${lead('The pause before you reply. The signal you don\'t carry into the house. Small, quiet, and yours — if the week is honest enough to keep.', 38)}
    `, 120)}
    ${footer('Week one is not the result. It is the door.')}
  `),
  // 6 — soft CTA
  wrapPhoto(PHOTO, { veil: 0.9, gradient: true }, `
    ${kicker('WEEK ONE, WITH US')}
    ${quiet(`
      ${focal('Start your<br/>week one.', 92)}
      ${lead('A trial class, or the 21-Day New Year Challenge. Bring the fidgeting — we will sit beside it.', 38)}
      ${ctaButton('WhatsApp us · link in bio')}
    `, 90)}
    ${footer('Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru')}
  `),
]);

const caption = {
  caption: `Expectation vs reality: week one of the 4-7-8 breath.\n\nNight 1 — expected: lights out. Real: you counted, you fidgeted, you replayed the standup. That is not failure; it is a mind meeting silence for the first time in months.\n\nNight 3 — expected: instant calm. Real: you remembered only at bedtime. So anchor it to something you already do — brushing your teeth, switching off the geyser. Intending is not a plan; attaching is.\n\nNight 7 — expected: twenty minutes. Real: asleep mid-count, twice. That is the long exhale doing its job — slow out-breaths quiet the body's alarm (Fincham et al., 2023: twelve trials, one finding).\n\nWhat actually changes is not fireworks. It is a pause — before you reply, at the signal, at the door. A trial class, or the 21-Day New Year Challenge. Bring the fidgeting; we will sit beside it.\n\nhttps://adinath.mydomainbook.com/join?utm_source=instagram&utm_medium=carousel&utm_campaign=new-year-2027&utm_content=expectation-vs-reality`,
  hashtags: ['AdinathYoga', 'PanathurRoad', 'BengaluruYoga', '478Breathing', 'ExpectationVsReality', 'Breathwork', 'SleepBetter', '21DayChallenge'],
};

function readZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) { if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; } }
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const entries = [];
  for (let n = 0; n < count; n++) {
    const cs = buf.readUInt32LE(off + 20), nl = buf.readUInt16LE(off + 28), el = buf.readUInt16LE(off + 30), cl = buf.readUInt16LE(off + 32), lo = buf.readUInt32LE(off + 42);
    const name = buf.slice(off + 46, off + 46 + nl).toString();
    const lnl = buf.readUInt16LE(lo + 26), lel = buf.readUInt16LE(lo + 28);
    entries.push({ name, data: zlib.inflateRawSync(buf.slice(lo + 30 + lnl + lel, lo + 30 + lnl + lel + cs)) });
    off += 46 + nl + el + cl;
  }
  return entries;
}

async function post(url, body, method = 'POST') {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(120000) });
  if (!r.ok && r.status !== 201) throw new Error(`${method} ${url} -> ${r.status}`);
  return r.json().catch(() => ({}));
}

(async () => {
  const created = await post(`${STUDIO}/api/carousels`, { name: 'Post 7 — Expectation vs reality: week one of the 4-7-8 (new-year-2027, R1)', aspectRatio: '4:5' });
  console.log('carousel', created.id);
  for (const html of slides) await post(`${STUDIO}/api/carousels/${created.id}/slides`, { html });
  console.log(slides.length, 'slides added');
  await post(`${STUDIO}/api/carousels/${created.id}/caption`, caption, 'PUT');
  const exp = await fetch(`${STUDIO}/api/carousels/${created.id}/export`, { method: 'POST', signal: AbortSignal.timeout(420000) });
  if (exp.status !== 200) throw new Error(`export -> ${exp.status}`);
  const entries = readZip(Buffer.from(await exp.arrayBuffer()));
  for (const e of entries) {
    if (e.data.readUInt32BE(16) !== 1080 || e.data.readUInt32BE(20) !== 1350) throw new Error(`${e.name} wrong size`);
    fs.writeFileSync(path.join(OUT, e.name), e.data);
  }
  fs.writeFileSync(path.join(OUT, 'caption.md'), `# Caption\n\n${caption.caption}\n\n# Hashtags\n\n${caption.hashtags.map((h) => '#' + h).join(' ')}\n`);
  fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify({
    ...{
        "post": "2026-12-03-expectation-vs-reality",
        "strategy": "R1-science-breathwork",
        "campaign": "new-year-2027",
        "utmContent": "expectation-vs-reality",
        "publishedVia": "open-carrusel studio API",
        "sequence": 7,
        "notes": "Cycle 2 begins — rotation wraps to R1. First deployment of the trend radar (docs/trend-radar.md): the expectation-vs-reality split (live format — SecretSauce Nov 2026 roundup, Crowbert 2026) carrying the opener's root fact as the honest week-one story. Trend is the vessel; doctrine unchanged.",
        "rootFact": {
            "text": "Slow, long-exhale breathing reduces self-reported stress and lowers cortisol — and week one of practicing it is unglamorous, which is normal",
            "type": "fact",
            "source": "Fincham et al. 2023, Scientific Reports meta-analysis of 12 RCTs (nature.com/articles/s41598-022-27247-y); format trend verified in docs/trend-radar.md"
        },
        "hook": "Expectation vs reality: week one of the 4-7-8 breath."
    },
    carouselId: created.id,
  }, null, 2));
  console.log('exported', entries.length, 'PNGs + caption.md + meta.json to', OUT);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
