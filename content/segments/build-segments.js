#!/usr/bin/env node
/**
 * Build the segment atlas: one blended-dialect hook slide per audience
 * segment (docs/segment-dialects.md). Exports hook.png per segment folder.
 * Lives outside content/posts/ so the rotation validator ignores it —
 * same pattern as content/variations/.
 *
 * Usage: node content/segments/build-segments.js  (studio must be running)
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const STUDIO = process.env.CARRUSEL_URL || 'http://127.0.0.1:3000';
const ROOT = __dirname;
const { DIALECTS } = require('../lib/segment-themes');
const { C, H, B } = require('../lib/slide-kit');

const photosDir = path.join(ROOT, '..', 'assets', 'photos');
const photoCache = {};
const photoDataUri = (file) => {
  if (!photoCache[file]) {
    photoCache[file] = `data:image/jpeg;base64,${fs.readFileSync(path.join(photosDir, file)).toString('base64')}`;
  }
  return photoCache[file];
};

// One slide per dialect: card-on-photo canvas where every token — cream,
// radius, accent, veil, type scale — comes from the dialect. The skeleton
// (kicker row, focal, lead, footer) is the brand's, unchanged.
function dialectSlide(d) {
  const s = d.typeScale;
  return `
<div style="width:100%;height:100%;position:relative;font-family:Inter,sans-serif;overflow:hidden">
  <img data-oc-photo="1" data-oc-blur="12" src="${photoDataUri(d.photo)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"/>
  <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(255,251,245,${d.veilTop}) 0%, rgba(255,251,245,${d.veilBottom}) 100%)"></div>
  <div style="position:relative;width:100%;height:100%;padding:44px;box-sizing:border-box">
    <div style="width:100%;height:100%;box-sizing:border-box;background:${d.card};border-radius:${d.radius}px;
         box-shadow:0 30px 80px rgba(124,45,18,0.14), inset 0 1px 0 rgba(255,255,255,0.7);
         padding:60px;display:flex;flex-direction:column;overflow:hidden">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:24px">
        <div style="${H};font-size:28px;color:${d.accent};letter-spacing:4px">ADINATH YOGA · ${d.label}</div>
        <div style="width:30px;height:12px;border-radius:999px;background:${d.accent};flex:none"></div>
      </div>
      <div style="margin-top:130px">
        <h1 style="${H};font-size:${Math.round(76 * s)}px;color:${d.accent};margin:0 0 34px;line-height:1.1">${d.hook}</h1>
        <p style="font-size:${Math.round(38 * s)}px;color:${C.teal};line-height:1.5;margin:0">${d.lead}</p>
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
  for (const [id, d] of Object.entries(DIALECTS)) {
    const created = await post(`${STUDIO}/api/carousels`, { name: `Segment atlas — ${id}`, aspectRatio: '4:5' });
    await post(`${STUDIO}/api/carousels/${created.id}/slides`, { html: dialectSlide(d) });
    const exp = await fetch(`${STUDIO}/api/carousels/${created.id}/export`, { method: 'POST', signal: AbortSignal.timeout(420000) });
    if (exp.status !== 200) throw new Error(`export ${id} -> ${exp.status}`);
    const entries = readZip(Buffer.from(await exp.arrayBuffer()));
    const outDir = path.join(ROOT, id);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'hook.png'), entries[0].data);
    fs.writeFileSync(path.join(outDir, 'theme.json'), JSON.stringify({ dialect: id, ...d, photo: undefined, carouselId: created.id }, null, 2));
    console.log(id, '-> hook.png', entries[0].data.length, 'bytes');
  }
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
