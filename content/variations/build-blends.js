#!/usr/bin/env node
/**
 * Build the blend atlas: every design language from the variations
 * (cafe, bento, cosmic, brutalism) blended INTO the brand — same 4-7-8
 * copy, same photo, same light; only each language's signature tokens move.
 * Brutalism is tamed, not excluded: its visible structure survives, its
 * shout does not (I8). Proves the doctrine is the constant and every
 * language has a home when it sits beside.
 *
 * Usage: node content/variations/build-blends.js  (studio must be running)
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const STUDIO = process.env.CARRUSEL_URL || 'http://127.0.0.1:3000';
const ROOT = __dirname;
const { C, H, B } = require('../lib/slide-kit');

const PHOTO = '1506126613408-eca07ce68773.jpg';
const photoDataUri = `data:image/jpeg;base64,${fs.readFileSync(path.join(ROOT, '..', 'assets', 'photos', PHOTO)).toString('base64')}`;

// The one message every blend carries — the doctrine is the constant.
const COPY = {
  kicker: 'ADINATH YOGA · BREATHWORK 101',
  hook: 'Mind racing<br/>at 11pm?',
  lead: 'Your breath is the off-switch.<br/><b>Two minutes. Free. Works tonight.</b>',
  footer: 'Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru',
};

const BLENDS = {
  'cafe-blend': {
    note: 'cafe → warmth: warm cream, generous radius, soft double shadow, hospitality first',
    card: 'rgba(251,243,230,0.88)', radius: 48, border: 'none',
    shadow: '0 30px 80px rgba(124,45,18,0.16), inset 0 1px 0 rgba(255,255,255,0.7)',
    accent: C.rust, kickerTracking: 4, decoration: '',
  },
  'bento-blend': {
    note: 'bento → structure: tight radius, the lead split into grid chips',
    card: 'rgba(253,250,243,0.88)', radius: 24, border: 'none',
    shadow: '0 24px 60px rgba(19,78,74,0.14), inset 0 1px 0 rgba(255,255,255,0.7)',
    accent: C.teal, kickerTracking: 4, decoration: '',
    chips: ['Two minutes', 'Free', 'Works tonight'],
  },
  'cosmic-blend': {
    note: 'cosmic → glow: teal/saffron radial glows at whisper opacity — wonder without the dark',
    card: 'rgba(255,251,245,0.86)', radius: 40, border: 'none',
    shadow: '0 30px 80px rgba(19,78,74,0.16), inset 0 1px 0 rgba(255,255,255,0.7)',
    accent: C.teal, kickerTracking: 4,
    decoration: `
      <div style="position:absolute;top:-140px;right:-120px;width:480px;height:480px;border-radius:50%;background:radial-gradient(circle, rgba(19,78,74,0.16) 0%, rgba(19,78,74,0) 70%)"></div>
      <div style="position:absolute;bottom:-160px;left:-100px;width:520px;height:520px;border-radius:50%;background:radial-gradient(circle, rgba(245,158,11,0.14) 0%, rgba(245,158,11,0) 70%)"></div>`,
  },
  'brutalism-blend': {
    note: 'brutalism → honesty of structure: visible 3px rust frame, square corners, no shadow — the shout removed, the spine kept',
    card: 'rgba(255,251,245,0.92)', radius: 0, border: `3px solid ${C.rust}`,
    shadow: 'none',
    accent: C.rust, kickerTracking: 6, decoration: '',
  },
};

function blendSlide(b) {
  const lead = b.chips
    ? `<div style="display:flex;gap:18px;margin-top:44px">${b.chips.map((c) =>
        `<div style="background:rgba(19,78,74,0.08);border-radius:16px;padding:22px 26px;font-size:30px;color:${C.teal}">${c}</div>`).join('')}</div>`
    : `<p style="font-size:38px;color:${C.teal};line-height:1.5;margin:0">${COPY.lead}</p>`;
  return `
<div style="width:100%;height:100%;position:relative;${B};overflow:hidden">
  <img data-oc-photo="1" data-oc-blur="12" src="${photoDataUri}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"/>
  <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(255,251,245,0.4) 0%, rgba(255,251,245,0.58) 100%)"></div>
  <div style="position:relative;width:100%;height:100%;padding:44px;box-sizing:border-box">
    <div style="position:relative;width:100%;height:100%;box-sizing:border-box;background:${b.card};border:${b.border};border-radius:${b.radius}px;
         box-shadow:${b.shadow};padding:60px;display:flex;flex-direction:column;overflow:hidden">
      ${b.decoration}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:24px">
        <div style="${H};font-size:28px;color:${b.accent};letter-spacing:${b.kickerTracking}px">${COPY.kicker}</div>
        <div style="width:30px;height:12px;border-radius:${b.radius === 0 ? 0 : 999}px;background:${b.accent};flex:none"></div>
      </div>
      <div style="margin-top:120px">
        <h1 style="${H};font-size:80px;color:${b.accent === C.teal ? C.rust : b.accent};margin:0 0 34px;line-height:1.1">${COPY.hook}</h1>
        ${lead}
      </div>
      <div style="margin-top:auto;font-size:24px;color:${C.rust};opacity:0.85">${COPY.footer}</div>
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
  for (const [id, b] of Object.entries(BLENDS)) {
    const created = await post(`${STUDIO}/api/carousels`, { name: `Blend atlas — ${id}`, aspectRatio: '4:5' });
    await post(`${STUDIO}/api/carousels/${created.id}/slides`, { html: blendSlide(b) });
    const exp = await fetch(`${STUDIO}/api/carousels/${created.id}/export`, { method: 'POST', signal: AbortSignal.timeout(420000) });
    if (exp.status !== 200) throw new Error(`export ${id} -> ${exp.status}`);
    const entries = readZip(Buffer.from(await exp.arrayBuffer()));
    const outDir = path.join(ROOT, 'blends', id);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'hook.png'), entries[0].data);
    fs.writeFileSync(path.join(outDir, 'theme.json'), JSON.stringify({ blend: id, note: b.note, carouselId: created.id }, null, 2));
    console.log(id, '-> hook.png', entries[0].data.length, 'bytes');
  }
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
