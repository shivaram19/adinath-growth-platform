#!/usr/bin/env node
/**
 * Content studio (open-carrusel) e2e — the design surface that turns
 * AI drafts into pixel-perfect Instagram carousels.
 *
 *   C1  studio up, Adinath brand seeded (name + fonts)
 *   C2  create carousel (4:5, January challenge theme)
 *   C3  three brand-styled slides accepted in order
 *   C4  export returns a ZIP of 3 PNGs
 *   C5  every PNG is exactly 1080x1350 (Instagram 4:5) with valid IHDR
 *   C6  caption + hashtags persist
 *   C7  slide version history: update then /undo restores previous HTML
 *
 * Usage: node mocks/run-tests-carrusel.js   (studio :3000)
 */
const zlib = require('zlib');
const STUDIO = process.env.CARRUSEL_URL || 'http://127.0.0.1:3000';

process.on('unhandledRejection', (err) => { console.error('UNHANDLED:', err.message); process.exit(1); });

let passed = 0, failed = 0;
const results = [];
function check(name, ok, detail = '') {
  if (ok) { passed++; results.push(`  PASS  ${name}`); }
  else { failed++; results.push(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, tries = 8) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
      return { status: r.status, json: await r.json().catch(() => ({})) };
    } catch (err) {
      if (i === tries - 1) throw new Error(`GET ${url} failed: ${err.message}`);
      await sleep(1500); // dev-server first compile can be slow
    }
  }
}

async function post(url, body, method = 'POST') {
  const r = await fetch(url, {
    method, headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(60000),
  });
  return { status: r.status, json: await r.json().catch(() => ({})) };
}

/**
 * Minimal ZIP reader via the central directory (archiver streams with data
 * descriptors, so local-header sizes are zero — CD sizes are authoritative).
 */
function readZip(buf) {
  // End of Central Directory: scan backwards for PK\x05\x06
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('no EOCD record');
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const entries = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) throw new Error(`bad CD header at ${off}`);
    const method = buf.readUInt16LE(off + 10);
    const compressedSize = buf.readUInt32LE(off + 20);
    const nameLen = buf.readUInt16LE(off + 28);
    const extraLen = buf.readUInt16LE(off + 30);
    const commentLen = buf.readUInt16LE(off + 32);
    const localOff = buf.readUInt32LE(off + 42);
    const name = buf.slice(off + 46, off + 46 + nameLen).toString('utf-8');
    // jump to the entry's local header to find its data start
    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtraLen = buf.readUInt16LE(localOff + 28);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const raw = buf.slice(dataStart, dataStart + compressedSize);
    entries.push({ name, data: method === 8 ? zlib.inflateRawSync(raw) : raw });
    off += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

const slide = (n, title, body) => `
<div style="width:100%;height:100%;background:#FFFBF5;font-family:Inter,sans-serif;
     display:flex;flex-direction:column;justify-content:center;padding:72px;box-sizing:border-box">
  <div style="font-family:'Playfair Display',serif;font-size:28px;color:#F59E0B;letter-spacing:2px">ADINATH YOGA · DAY ${n}</div>
  <h1 style="font-family:'Playfair Display',serif;font-size:76px;color:#7C2D12;margin:28px 0">${title}</h1>
  <p style="font-size:36px;color:#134E4A;line-height:1.45">${body}</p>
  <div style="margin-top:auto;font-size:24px;color:#7C2D12">21-Day New Year Challenge · Bengaluru</div>
</div>`;

(async () => {
  console.log('— Content studio / open-carrusel (mock mode) —\n');

  // C1: brand seeded
  const brand = await getJson(`${STUDIO}/api/brand`);
  check('studio up + Adinath brand seeded',
    brand.status === 200 && brand.json.name === 'Adinath Yoga & Meditation'
    && brand.json.fonts && brand.json.fonts.heading === 'Playfair Display',
    `got ${JSON.stringify(brand.json).slice(0, 120)}`);

  // C2: create carousel
  const created = await post(`${STUDIO}/api/carousels`, {
    name: 'E2E January 21-Day Challenge', aspectRatio: '4:5',
  });
  check('carousel created (4:5)', created.status === 201 && created.json.id && created.json.aspectRatio === '4:5');
  const id = created.json.id;

  // C3: three slides in order
  const slides = [
    slide(1, 'Show up on the mat', 'Ten mindful minutes before sunrise. That is the whole habit.'),
    slide(2, 'Breathe with intent', 'Pranayama sets the tone — four counts in, six counts out.'),
    slide(3, 'Join the challenge', '21 days, guided sessions, a community that keeps you honest.'),
  ];
  const added = [];
  for (const html of slides) added.push(await post(`${STUDIO}/api/carousels/${id}/slides`, { html }));
  const okAdded = added.every((r, i) => r.status === 201 && r.json.order === i && typeof r.json.html === 'string');
  check('3 slides accepted in order', okAdded, added.map((r) => r.status).join(','));

  // C4/C5: export -> zip of 3 PNGs at 1080x1350
  const exp = await fetch(`${STUDIO}/api/carousels/${id}/export`, { method: 'POST', signal: AbortSignal.timeout(120000) });
  const buf = Buffer.from(await exp.arrayBuffer());
  check('export returns ZIP of 3 PNGs',
    exp.status === 200 && (exp.headers.get('content-type') || '').includes('zip'),
    `status ${exp.status}`);
  let entries = [];
  try { entries = readZip(buf); } catch (err) { check('export returns ZIP of 3 PNGs', false, err.message); }
  const pngs = entries.filter((e) => e.name.endsWith('.png'));
  check('ZIP contains slide-1..3.png', pngs.length === 3 && pngs.every((e) => e.data.length > 5000),
    `entries: ${entries.map((e) => e.name).join(', ')}`);
  const dimsOk = pngs.length === 3 && pngs.every((e) => {
    const d = e.data;
    return d.readUInt32BE(0) === 0x89504e47 // PNG magic
      && d.readUInt32BE(16) === 1080 && d.readUInt32BE(20) === 1350; // IHDR w/h
  });
  check('every PNG is exactly 1080x1350 (Instagram 4:5)', dimsOk);

  // C6: caption + hashtags persist
  const cap = await post(`${STUDIO}/api/carousels/${id}/caption`,
    { caption: 'Day 1 of 21 — show up on the mat. #AdinathYoga #21DayChallenge', hashtags: ['AdinathYoga', '21DayChallenge'] },
    'PUT');
  check('caption + hashtags persist', cap.status === 200 && cap.json.hashtags.includes('21DayChallenge'));

  // C7: version history — update slide then undo restores original
  if (okAdded) {
    const slideId = added[0].json.id;
    const orig = added[0].json.html;
    await post(`${STUDIO}/api/carousels/${id}/slides/${slideId}`, { html: '<div>REPLACED</div>' }, 'PUT');
    const undone = await post(`${STUDIO}/api/carousels/${id}/slides/${slideId}/undo`, {});
    const after = await getJson(`${STUDIO}/api/carousels/${id}`);
    const restored = (after.json.slides || []).find((s) => s.id === slideId);
    check('slide update + /undo restores previous HTML',
      undone.status === 200 && restored && restored.html === orig);
  } else {
    check('slide update + /undo restores previous HTML', false, 'no slides added');
  }

  console.log('\n' + results.join('\n'));
  console.log(`\n${passed}/${passed + failed} checks passed`);
  process.exit(failed ? 1 : 0);
})();
