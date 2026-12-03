#!/usr/bin/env node
/**
 * Build the first Adinath post: 4-7-8 breathing carousel (4:5, 5 slides).
 * Drives the open-carrusel studio API, exports PNGs, and saves artifacts
 * next to this script (slide-N.png + caption.md + carousel.json).
 *
 * Usage: node build.js   (studio must be running: npm run carrusel)
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const STUDIO = process.env.CARRUSEL_URL || 'http://127.0.0.1:3000';
const OUT = __dirname;

const { C, H, wrap, wrapPhoto, wrapCardPhoto, withProgress, kicker, footer, focal, lead, callout, breathRings, stepRow, arrowRow, ctaButton } = require('../../lib/slide-kit');

const PHOTO = '1506126613408-eca07ce68773.jpg'; // meditation silhouette, warm sunrise (Unsplash)

const slides = withProgress([
  // 1 — hook (S1 tech workers: sleep + racing mind)
  wrapPhoto(PHOTO, { veil: 0.85, gradient: true }, `
    ${kicker('ADINATH YOGA · BREATHWORK 101')}
    <div style="margin-top:150px">
    ${focal('Mind racing<br/>at 11pm?', 96)}
    ${lead('Your breath is the off-switch.<br/><b>Two minutes. Free. Works tonight.</b>', 42)}
    </div>
    ${footer('Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru')}
  `),
  // 2 — the technique: the rings teach the ratio before a word is read
  wrapCardPhoto(PHOTO, `
    ${kicker('THE 4-7-8 BREATH')}
    <div style="display:flex;align-items:center;gap:56px;margin-top:64px">
      ${breathRings()}
      <div style="display:flex;flex-direction:column;gap:48px">
        <div style="font-size:36px;color:${C.teal};line-height:1.35"><b style="${H};font-size:52px;color:${C.rust}">4</b> — breathe in through your nose</div>
        <div style="font-size:36px;color:${C.teal};line-height:1.35"><b style="${H};font-size:52px;color:${C.deepSaffron}">7</b> — hold, shoulders soft</div>
        <div style="font-size:36px;color:${C.teal};line-height:1.35"><b style="${H};font-size:52px;color:${C.teal}">8</b> — out through your mouth</div>
      </div>
    </div>
    ${lead('Repeat 4 cycles. That\u2019s it.', 34).replace('margin:0', 'margin-top:64px;color:' + C.rust)}
    ${footer('No mat. No app. No experience needed.')}
  `),
  // 3 — why it works (evidence-first for S1)
  wrapCardPhoto(PHOTO, `
    ${kicker('WHY IT WORKS')}
    ${focal('Long exhales tell your body: <span style="color:' + C.deepSaffron + '">you are safe.</span>', 60)}
    ${lead('Slow breathing stimulates the vagus nerve, shifts you into \u201crest and digest\u201d, and lowers cortisol — the stress hormone keeping you wired.', 34)}
    ${callout('Backed by a 2023 meta-analysis of 12 randomised trials — <i>Scientific Reports</i> (Nature).')}
    ${footer('Science first. Always.')}
  `),
  // 4 — when to use it (local anchors)
  wrapCardPhoto(PHOTO, `
    ${kicker('WHEN TO USE IT')}
    <div style="margin-top:96px;display:flex;flex-direction:column;gap:72px">
      ${arrowRow('Lights off, mind on — <b style="color:' + C.rust + '">before sleep</b>', 42)}
      ${arrowRow('Two minutes <b style="color:' + C.rust + '">before the big demo</b>', 42)}
      ${arrowRow('Stuck at the <b style="color:' + C.rust + '">ORR signal</b> (parked, obviously)', 42)}
    </div>
    ${footer('Stress does not book appointments. Neither should relief.')}
  `),
  // 5 — CTA (routes to the 21-day challenge)
  wrapPhoto(PHOTO, { veil: 0.9, gradient: true }, `
    ${kicker('START TONIGHT')}
    ${focal('Then make it a habit —<br/>with us.', 72)}
    ${lead('Join the <b>21-Day New Year Challenge</b> at Adinath Yoga.<br/>Guided breathwork, beginners welcome, all faiths welcome.', 36)}
    ${ctaButton('WhatsApp us · link in bio')}
    ${footer('Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru')}
  `),
]);

const caption = {
  caption: `Mind racing at 11pm? Try the 4-7-8 breath — 2 minutes, free, works tonight. ನಿಮ್ಮ ಉಸಿರು, ನಿಮ್ಮ ಶಕ್ತಿ. 🌬️\n\nIn 4 · Hold 7 · Out 8 — repeat 4 cycles. Slow exhales calm the nervous system and lower cortisol (backed by a 2023 Scientific Reports meta-analysis of 12 trials).\n\nReady to make it a habit? Join our 21-Day New Year Challenge — beginners and all faiths welcome. WhatsApp us (link in bio) or drop in: Panathur Road, Bengaluru.\n\nhttps://adinath.mydomainbook.com/join?utm_source=instagram&utm_medium=carousel&utm_campaign=new-year-2027&utm_content=478-breathing`,
  hashtags: ['AdinathYoga', '478Breathing', 'Breathwork', 'PanathurRoad', 'BengaluruYoga', 'SleepBetter', 'StressRelief', 'YogaForBeginners', '21DayChallenge'],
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
  const created = await post(`${STUDIO}/api/carousels`, { name: 'Post 1 — 4-7-8 Breathing (new-year-2027)', aspectRatio: '4:5' });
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
  fs.writeFileSync(path.join(OUT, 'carousel.json'), JSON.stringify({ carouselId: created.id, slides: slides.length, exported: entries.map((e) => e.name), caption }, null, 2));
  console.log('exported', entries.length, 'PNGs + caption.md + carousel.json to', OUT);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
