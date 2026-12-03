#!/usr/bin/env node
/**
 * The combination atlas — 10 fusion slides. Each combination blends two or
 * more design languages from awesome-design-skills AND bakes in named
 * Instagram attention mechanics (docs/instagram-attention.md): the ≤12-word
 * hook, progress dots, the save-worthy reference chip, the send-trigger
 * line, the gradient scrim, the caption-fold echo. The recipe is printed on
 * the slide itself — the atlas documents its own combinatorics.
 *
 * Usage: node content/combos/build-combos.js  (studio must be running)
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const STUDIO = process.env.CARRUSEL_URL || 'http://127.0.0.1:3000';
const ROOT = __dirname;
const { C, H, B } = require('../lib/slide-kit');

const PHOTOS = [
  '1506126613408-eca07ce68773.jpg',
  '1588286840104-8957b019727f.jpg',
  '1545205597-3d9d02c29597.jpg',
  '1449824913935-59a10b8d2000.jpg',
  '1544367567-0f2fcb009e0b.jpg',
];
const photoCache = {};
const photoDataUri = (file) => {
  if (!photoCache[file]) {
    photoCache[file] = `data:image/jpeg;base64,${fs.readFileSync(path.join(ROOT, '..', 'assets', 'photos', file)).toString('base64')}`;
  }
  return photoCache[file];
};

// Reusable language ingredients (tokens from the variations/blends work)
const L = {
  warmCard: 'rgba(251,243,230,0.88)', coolCard: 'rgba(253,250,243,0.88)', lightCard: 'rgba(255,251,245,0.86)', firmCard: 'rgba(255,251,245,0.92)',
  softShadow: '0 30px 80px rgba(124,45,18,0.16), inset 0 1px 0 rgba(255,255,255,0.7)',
  tealShadow: '0 30px 80px rgba(19,78,74,0.16), inset 0 1px 0 rgba(255,255,255,0.7)',
  glow: `<div style="position:absolute;top:-140px;right:-120px;width:480px;height:480px;border-radius:50%;background:radial-gradient(circle, rgba(19,78,74,0.16) 0%, rgba(19,78,74,0) 70%)"></div><div style="position:absolute;bottom:-160px;left:-100px;width:520px;height:520px;border-radius:50%;background:radial-gradient(circle, rgba(245,158,11,0.14) 0%, rgba(245,158,11,0) 70%)"></div>`,
  frame: `3px solid ${C.rust}`,
};
// Instagram mechanics as ingredients
const dots = (accent) => `<div style="display:flex;align-items:center;gap:10px;flex:none">${[1, 2, 3, 4, 5].map((k) => k === 1 ? `<div style="width:30px;height:12px;border-radius:999px;background:${accent}"></div>` : `<div style="width:12px;height:12px;border-radius:50%;background:rgba(124,45,18,0.25)"></div>`).join('')}</div>`;
const saveChip = (items, tint) => `<div style="display:flex;gap:16px;margin-top:40px">${items.map((i) => `<div style="background:${tint};border-radius:16px;padding:20px 26px;font-size:30px;color:${C.teal}"><b style="${H};color:${C.rust}">${i[0]}</b> ${i[1]}</div>`).join('')}</div>`;
const sendLine = (t) => `<div style="margin-top:36px;font-size:26px;color:${C.deepSaffron};${H};font-style:italic">${t}</div>`;

const COMBOS = [
  { id: 'c01', name: 'CAFE × BENTO', ig: 'the save card',
    card: L.warmCard, radius: 48, border: 'none', shadow: L.softShadow, accent: C.rust, tracking: 4, decor: '',
    body: saveChip([['4', 'in'], ['7', 'hold'], ['8', 'out']], 'rgba(124,45,18,0.08)'),
    note: 'cafe warmth carries bento chips — the 4-7-8 counts as a reference card worth saving (3.4× saves, Sprout Social).' },
  { id: 'c02', name: 'COSMIC × CAFE', ig: 'the thumb-stop',
    card: L.lightCard, radius: 44, border: 'none', shadow: L.tealShadow, accent: C.deepSaffron, tracking: 4, decor: L.glow,
    body: '',
    note: 'dawn glow over cafe warmth — novelty stops the scroll (orienting response, Sokolov 1963), warmth keeps it.' },
  { id: 'c03', name: 'BENTO × BRUTALISM', ig: 'structure = dwell',
    card: L.coolCard, radius: 0, border: L.frame, shadow: 'none', accent: C.teal, tracking: 6, decor: '',
    body: saveChip([['4', 'in'], ['7', 'hold'], ['8', 'out']], 'rgba(19,78,74,0.08)'),
    note: 'the grid inside an honest frame — visible structure holds the eye (dwell time is a top-3 signal, Mosseri).' },
  { id: 'c04', name: 'COSMIC × BENTO', ig: 'the cold-reader',
    card: L.coolCard, radius: 24, border: 'none', shadow: L.tealShadow, accent: C.teal, tracking: 4, decor: L.glow,
    body: `<div style="margin-top:40px;font-size:28px;color:${C.rust};${H}">Slide 2 of 5 — readable even if you start here.</div>`,
    note: 'glow + grid on a slide that re-orients a reader the algorithm re-served mid-carousel.' },
  { id: 'c05', name: 'BRUTALISM × CAFE', ig: 'contrast, softly',
    card: L.warmCard, radius: 0, border: L.frame, shadow: 'none', accent: C.rust, tracking: 6, decor: '',
    body: '',
    note: 'the hard frame on warm cream — pattern interrupt without breaking the light law.' },
  { id: 'c06', name: 'GLASS × GRADIENT', ig: 'the house funnel',
    card: 'rgba(255,251,245,0.84)', radius: 44, border: 'none', shadow: L.softShadow, accent: C.rust, tracking: 4, decor: '',
    body: sendLine('For someone whose 11pm looks like this.'),
    note: 'the shipped treatment: stop (scrim) → stay (glass) → send (the soft forward line — sends per reach, Mosseri).' },
  { id: 'c07', name: 'CAFE × COSMIC × BENTO', ig: 'the send trigger',
    card: L.warmCard, radius: 40, border: 'none', shadow: L.softShadow, accent: C.deepSaffron, tracking: 4, decor: L.glow,
    body: sendLine('You know one person who needs this tonight.'),
    note: 'three languages, one job: a post written to be forwarded to one specific friend (Nelson-Field).' },
  { id: 'c08', name: 'BRUTALISM × COSMIC', ig: 'original, by construction',
    card: L.firmCard, radius: 0, border: L.frame, shadow: 'none', accent: C.teal, tracking: 6, decor: L.glow,
    body: '',
    note: 'frame + glow, rendered from our own kit — no watermarks, recommendation-eligible by construction.' },
  { id: 'c09', name: 'BENTO × CAFE × GLASS', ig: 'the fold echo',
    card: L.warmCard, radius: 32, border: 'none', shadow: L.softShadow, accent: C.rust, tracking: 4, decor: '',
    body: `<div style="margin-top:40px;background:rgba(255,251,245,0.75);border-radius:20px;padding:24px 28px;font-size:27px;color:${C.teal}">Caption\u2019s first 125 chars, echoed: <i>Mind racing at 11pm? The 4-7-8 breath — 2 minutes, free, works tonight.</i></div>`,
    note: 'what the slide promises, the caption\u2019s first line repeats before the "… more" fold.' },
  { id: 'c10', name: 'ALL FOUR', ig: 'every mechanic at once',
    card: 'rgba(253,246,236,0.88)', radius: 36, border: `2px solid ${C.rust}`, shadow: L.softShadow, accent: C.rust, tracking: 5, decor: L.glow,
    body: saveChip([['4', 'in'], ['7', 'hold'], ['8', 'out']], 'rgba(180,83,9,0.10)') + sendLine('For someone whose 11pm looks like this.'),
    note: 'cafe warmth + bento chips + cosmic glow + brutalism spine — and every IG mechanic on one slide.' },
];

function comboSlide(c, photo) {
  return `
<div style="width:100%;height:100%;position:relative;${B};overflow:hidden">
  <img data-oc-photo="1" data-oc-blur="12" src="${photoDataUri(photo)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"/>
  <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(255,251,245,0.4) 0%, rgba(255,251,245,0.58) 100%)"></div>
  <div style="position:relative;width:100%;height:100%;padding:44px;box-sizing:border-box">
    <div style="position:relative;width:100%;height:100%;box-sizing:border-box;background:${c.card};border:${c.border};border-radius:${c.radius}px;
         box-shadow:${c.shadow};padding:60px;display:flex;flex-direction:column;overflow:hidden">
      ${c.decor}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:24px">
        <div style="${H};font-size:28px;color:${c.accent};letter-spacing:${c.tracking}px">ADINATH YOGA · BREATHWORK 101</div>
        ${dots(c.accent)}
      </div>
      <div style="margin-top:96px">
        <h1 style="${H};font-size:76px;color:${C.rust};margin:0 0 30px;line-height:1.1">Mind racing<br/>at 11pm?</h1>
        <p style="font-size:36px;color:${C.teal};line-height:1.5;margin:0">Your breath is the off-switch.<br/><b>Two minutes. Free. Works tonight.</b></p>
        ${c.body}
      </div>
      <div style="margin-top:auto">
        <div style="${H};font-size:22px;letter-spacing:3px;color:${c.accent};margin-bottom:14px">${c.name} · ${c.ig.toUpperCase()}</div>
        <div style="font-size:24px;color:${C.rust};opacity:0.85">Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru</div>
      </div>
    </div>
  </div>
</div>`;
}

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
  for (const [i, c] of COMBOS.entries()) {
    const created = await post(`${STUDIO}/api/carousels`, { name: `combo-${c.id}`, aspectRatio: '4:5' });
    await post(`${STUDIO}/api/carousels/${created.id}/slides`, { html: comboSlide(c, PHOTOS[i % PHOTOS.length]) });
    const exp = await fetch(`${STUDIO}/api/carousels/${created.id}/export`, { method: 'POST', signal: AbortSignal.timeout(420000) });
    if (exp.status !== 200) throw new Error(`export ${c.id} -> ${exp.status}`);
    const entries = readZip(Buffer.from(await exp.arrayBuffer()));
    const outDir = path.join(ROOT, c.id);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'slide.png'), entries[0].data);
    fs.writeFileSync(path.join(outDir, 'theme.json'), JSON.stringify({ combo: c.id, recipe: c.name, instagramAspect: c.ig, note: c.note, carouselId: created.id }, null, 2));
    console.log(c.id, c.name, '->', entries[0].data.length, 'bytes');
  }
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
