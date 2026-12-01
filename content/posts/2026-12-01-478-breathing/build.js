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

const C = { rust: '#7C2D12', teal: '#134E4A', saffron: '#F59E0B', cream: '#FFFBF5' };
const H = `font-family:'Playfair Display',serif`;
const B = `font-family:Inter,sans-serif`;
const wrap = (inner) => `
<div style="width:100%;height:100%;background:${C.cream};${B};display:flex;flex-direction:column;
     padding:72px;box-sizing:border-box;overflow:hidden">${inner}</div>`;
const kicker = (t) => `<div style="${H};font-size:28px;color:${C.saffron};letter-spacing:3px">${t}</div>`;
const footer = (t) => `<div style="margin-top:auto;font-size:24px;color:${C.rust}">${t}</div>`;

const slides = [
  // 1 — hook (S1 tech workers: sleep + racing mind)
  wrap(`
    ${kicker('ADINATH YOGA · BREATHWORK 101')}
    <h1 style="${H};font-size:84px;color:${C.rust};margin:36px 0 24px;line-height:1.1">Mind racing at 11pm?</h1>
    <p style="font-size:38px;color:${C.teal};line-height:1.5">Your breath is the off-switch.<br/>Two minutes. Free. Works tonight.</p>
    ${footer('Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru')}
  `),
  // 2 — the technique
  wrap(`
    ${kicker('THE 4-7-8 BREATH')}
    <div style="margin-top:120px;display:flex;flex-direction:column;gap:78px">
      ${[['4', 'Breathe IN through your nose', C.teal],
         ['7', 'HOLD — shoulders soft, jaw loose', C.saffron],
         ['8', 'Breathe OUT through your mouth', C.rust]]
        .map(([n, t, col]) => `
        <div style="display:flex;align-items:center;gap:44px">
          <div style="${H};font-size:150px;color:${col};min-width:160px;line-height:1">${n}</div>
          <div style="font-size:40px;color:${C.teal};line-height:1.35">${t}</div>
        </div>`).join('')}
    </div>
    <p style="font-size:34px;color:${C.rust};margin-top:110px">Repeat 4 cycles. That's it.</p>
    ${footer('No mat. No app. No experience needed.')}
  `),
  // 3 — why it works (evidence-first for S1)
  wrap(`
    ${kicker('WHY IT WORKS')}
    <h1 style="${H};font-size:64px;color:${C.rust};margin:32px 0;line-height:1.15">Long exhales tell your body: <span style="color:${C.saffron}">you are safe.</span></h1>
    <p style="font-size:34px;color:${C.teal};line-height:1.55">Slow breathing stimulates the vagus nerve, shifts you into "rest and digest", and lowers cortisol — the stress hormone keeping you wired.</p>
    <div style="margin-top:48px;padding:28px 32px;background:#F5EDE3;border-radius:16px;font-size:28px;color:${C.rust};line-height:1.5">
      Backed by a 2023 meta-analysis of 12 randomised trials — <i>Scientific Reports</i> (Nature).
    </div>
    ${footer('Science first. Always.')}
  `),
  // 4 — when to use it (local anchors)
  wrap(`
    ${kicker('WHEN TO USE IT')}
    <div style="margin-top:110px;display:flex;flex-direction:column;gap:72px;font-size:42px;color:${C.teal};line-height:1.4">
      <div><span style="color:${C.saffron};${H};font-size:48px">→</span>&nbsp; Lights off, mind on — <b style="color:${C.rust}">before sleep</b></div>
      <div><span style="color:${C.saffron};${H};font-size:48px">→</span>&nbsp; Two minutes <b style="color:${C.rust}">before the big demo</b></div>
      <div><span style="color:${C.saffron};${H};font-size:48px">→</span>&nbsp; Stuck at the <b style="color:${C.rust}">ORR signal</b> (parked, obviously)</div>
    </div>
    ${footer('Stress does not book appointments. Neither should relief.')}
  `),
  // 5 — CTA (routes to the 21-day challenge)
  wrap(`
    ${kicker('START TONIGHT')}
    <h1 style="${H};font-size:72px;color:${C.rust};margin:36px 0 28px;line-height:1.12">Then make it a habit — with us.</h1>
    <p style="font-size:36px;color:${C.teal};line-height:1.5">Join the <b>21-Day New Year Challenge</b> at Adinath Yoga.<br/>Guided breathwork, beginners welcome, all faiths welcome.</p>
    <div style="margin-top:48px;display:inline-block;background:${C.rust};color:${C.cream};font-size:34px;padding:26px 44px;border-radius:999px">WhatsApp us · link in bio</div>
    ${footer('Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru')}
  `),
];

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
  const exp = await fetch(`${STUDIO}/api/carousels/${created.id}/export`, { method: 'POST', signal: AbortSignal.timeout(120000) });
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
