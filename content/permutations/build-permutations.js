#!/usr/bin/env node
/**
 * The permutation atlas — 100 slides: every combination of
 *   5 photos × 5 hooks × 4 language blends (cafe, bento, cosmic, brutalism-tamed)
 * The doctrine never moves: same light, same skeleton, same voice. What
 * permutes is the surface — proving the system's tokens compose freely
 * without ever breaking a law (light, AA contrast, sitting-beside voice).
 *
 * Full renders land in full/ (gitignored — 100 × ~400KB); committed
 * thumbnails land in thumbs/ for the showcase site. manifest.json maps
 * every index to its combination.
 *
 * Usage: node content/permutations/build-permutations.js [--from N] [--to N]
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const STUDIO = process.env.CARRUSEL_URL || 'http://127.0.0.1:3000';
const ROOT = __dirname;
const { C, H, B } = require('../lib/slide-kit');

const PHOTOS = [
  '1506126613408-eca07ce68773.jpg', // meditation silhouette
  '1588286840104-8957b019727f.jpg', // real class
  '1545205597-3d9d02c29597.jpg',    // beach community
  '1449824913935-59a10b8d2000.jpg', // city avenue
  '1544367567-0f2fcb009e0b.jpg',    // sunset lunge
];
const HOOKS = [
  { kicker: 'BREATHWORK 101', hook: 'Mind racing<br/>at 11pm?', lead: 'Your breath is the off-switch.' },
  { kicker: 'FIRST-TIMERS', hook: 'Too stiff<br/>for yoga?', lead: 'That is exactly who walks in.' },
  { kicker: 'FOR THE NEW IN TOWN', hook: 'New to<br/>this city?', lead: 'The boxes are unpacked. The quiet isn\u2019t.' },
  { kicker: 'PANATHUR ROAD', hook: 'You pass us<br/>every morning.', lead: '8:40, near the signal.' },
  { kicker: 'FOR EVERY BODY', hook: 'Your knees have<br/>opinions.', lead: 'We listen to them.' },
];
const LANGS = {
  cafe:       { card: 'rgba(251,243,230,0.88)', radius: 48, border: 'none', shadow: '0 30px 80px rgba(124,45,18,0.16), inset 0 1px 0 rgba(255,255,255,0.7)', accent: C.rust, tracking: 4, glow: '' },
  bento:      { card: 'rgba(253,250,243,0.88)', radius: 24, border: 'none', shadow: '0 24px 60px rgba(19,78,74,0.14), inset 0 1px 0 rgba(255,255,255,0.7)', accent: C.teal, tracking: 4, glow: '' },
  cosmic:     { card: 'rgba(255,251,245,0.86)', radius: 40, border: 'none', shadow: '0 30px 80px rgba(19,78,74,0.16), inset 0 1px 0 rgba(255,255,255,0.7)', accent: C.teal, tracking: 4,
    glow: `<div style="position:absolute;top:-140px;right:-120px;width:480px;height:480px;border-radius:50%;background:radial-gradient(circle, rgba(19,78,74,0.16) 0%, rgba(19,78,74,0) 70%)"></div><div style="position:absolute;bottom:-160px;left:-100px;width:520px;height:520px;border-radius:50%;background:radial-gradient(circle, rgba(245,158,11,0.14) 0%, rgba(245,158,11,0) 70%)"></div>` },
  brutalism:  { card: 'rgba(255,251,245,0.92)', radius: 0, border: `3px solid ${C.rust}`, shadow: 'none', accent: C.rust, tracking: 6, glow: '' },
};
const LANG_NAMES = Object.keys(LANGS);

const photoCache = {};
const photoDataUri = (file) => {
  if (!photoCache[file]) {
    photoCache[file] = `data:image/jpeg;base64,${fs.readFileSync(path.join(ROOT, '..', 'assets', 'photos', file)).toString('base64')}`;
  }
  return photoCache[file];
};

// Combination n (0..99): photo = n % 5, hook = floor(n/5) % 5, lang = floor(n/25)
function combo(n) {
  const photo = PHOTOS[n % 5];
  const copy = HOOKS[Math.floor(n / 5) % 5];
  const langName = LANG_NAMES[Math.floor(n / 25)];
  return { photo, copy, langName, lang: LANGS[langName] };
}

function slide({ photo, copy, lang }) {
  return `
<div style="width:100%;height:100%;position:relative;${B};overflow:hidden">
  <img data-oc-photo="1" data-oc-blur="12" src="${photoDataUri(photo)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"/>
  <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(255,251,245,0.4) 0%, rgba(255,251,245,0.58) 100%)"></div>
  <div style="position:relative;width:100%;height:100%;padding:44px;box-sizing:border-box">
    <div style="position:relative;width:100%;height:100%;box-sizing:border-box;background:${lang.card};border:${lang.border};border-radius:${lang.radius}px;
         box-shadow:${lang.shadow};padding:60px;display:flex;flex-direction:column;overflow:hidden">
      ${lang.glow}
      <div style="display:flex;justify-content:space-between;align-items:center;gap:24px">
        <div style="${H};font-size:28px;color:${lang.accent};letter-spacing:${lang.tracking}px">ADINATH YOGA · ${copy.kicker}</div>
        <div style="width:30px;height:12px;border-radius:${lang.radius === 0 ? 0 : 999}px;background:${lang.accent};flex:none"></div>
      </div>
      <div style="margin-top:120px">
        <h1 style="${H};font-size:80px;color:${C.rust};margin:0 0 34px;line-height:1.1">${copy.hook}</h1>
        <p style="font-size:38px;color:${C.teal};line-height:1.5;margin:0">${copy.lead}</p>
      </div>
      <div style="margin-top:auto;font-size:24px;color:${C.rust};opacity:0.85">Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru</div>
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
  const arg = (flag, dflt) => { const i = process.argv.indexOf(flag); return i > -1 ? parseInt(process.argv[i + 1], 10) : dflt; };
  const from = arg('--from', 0), to = arg('--to', 99);
  fs.mkdirSync(path.join(ROOT, 'full'), { recursive: true });
  const manifest = [];
  for (let n = from; n <= to; n++) {
    const c = combo(n);
    const id = String(n + 1).padStart(3, '0');
    const created = await post(`${STUDIO}/api/carousels`, { name: `perm-${id}`, aspectRatio: '4:5' });
    await post(`${STUDIO}/api/carousels/${created.id}/slides`, { html: slide(c) });
    const exp = await fetch(`${STUDIO}/api/carousels/${created.id}/export`, { method: 'POST', signal: AbortSignal.timeout(420000) });
    if (exp.status !== 200) throw new Error(`export perm-${id} -> ${exp.status}`);
    const entries = readZip(Buffer.from(await exp.arrayBuffer()));
    fs.writeFileSync(path.join(ROOT, 'full', `p${id}.png`), entries[0].data);
    manifest.push({ id: `p${id}`, lang: c.langName, photo: c.photo, kicker: c.copy.kicker, hook: c.copy.hook.replace(/<br\/>/g, ' ') });
    if ((n + 1) % 10 === 0) console.log(`${n + 1}/100`);
  }
  const mPath = path.join(ROOT, 'manifest.json');
  const existing = fs.existsSync(mPath) ? JSON.parse(fs.readFileSync(mPath, 'utf-8')) : [];
  const merged = [...existing.filter((e) => !manifest.some((m) => m.id === e.id)), ...manifest]
    .sort((a, b) => a.id.localeCompare(b.id));
  fs.writeFileSync(mPath, JSON.stringify(merged, null, 2));
  console.log('done:', manifest.length, 'renders; manifest has', merged.length);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
