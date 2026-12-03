#!/usr/bin/env node
/**
 * Post 4 — R4 local-life: "You pass us every morning" (4:5, 5 slides).
 * Written in the poet's register (docs/voice.md §poet's register): the
 * reader's own commute as the beloved's road — Kalidasa's messenger method.
 * Drives the open-carrusel studio API, exports PNGs, saves artifacts here.
 *
 * Usage: node build.js   (studio must be running: npm run carrusel)
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const STUDIO = process.env.CARRUSEL_URL || 'http://127.0.0.1:3000';
const OUT = __dirname;

const { C, H, wrap, wrapPhoto, wrapCardPhoto, withProgress, kicker, footer, focal, lead, ctaButton } = require('../../lib/slide-kit');

const PHOTO = '1449824913935-59a10b8d2000.jpg';
const quiet = (html, mt = 140) => `<div style="margin-top:${mt}px">${html}</div>`;

const slides = withProgress([
  // 1 — the particular is the universal: their exact morning
  wrapPhoto(PHOTO, { veil: 0.85, gradient: true }, `
    ${kicker('ADINATH YOGA · PANATHUR ROAD')}
    ${quiet(`
      ${focal('You pass us<br/>every morning.', 84)}
      ${lead('8:40, near the signal.<br/>The same streetlight counts you to work.', 42)}
    `)}
    ${footer('Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru')}
  `),
  // 2 — we have stood where you stand
  wrapCardPhoto(PHOTO, `
    ${kicker('WE KNOW THAT ROAD')}
    ${quiet(`
      ${focal('The road knows<br/>your hurry.', 76)}
      ${lead('The horns at the junction. The deadline in your pocket. The elevator rush at Ecospace. We have stood at that same signal, watching the same red light.', 36)}
    `, 120)}
    ${footer('A studio is not a destination. It is a pause on a road you already walk.')}
  `),
  // 3 — five minutes, made felt
  wrapCardPhoto(PHOTO, `
    ${kicker('WHAT IS FIVE MINUTES, REALLY')}
    ${quiet(`
      ${focal('One turn off a road<br/>you already travel.', 60)}
      ${lead('Between the signal and your desk there is a room, a mat, and a slower breath. We are that close. Closer than your second coffee.', 38)}
    `, 120)}
    ${footer('No new route to learn. Just one turn, taken gently.')}
  `),
  // 4 — not another errand
  wrapCardPhoto(PHOTO, `
    ${kicker('THE DIFFERENCE')}
    ${quiet(`
      ${focal('Not another errand.<br/>A return.', 80)}
      ${lead('The commute will happen anyway. Let one turn of it bring you back to yourself — ten quiet minutes before the day begins spending you.', 38)}
    `, 120)}
    ${footer('The road takes you to work. This part of it brings you home.')}
  `),
  // 5 — soft CTA: the red light as the messenger
  wrapPhoto(PHOTO, { veil: 0.9, gradient: true }, `
    ${kicker('WHEN THE LIGHT TURNS RED')}
    ${quiet(`
      ${focal('Remember us.', 96)}
      ${lead('A trial class, or the 21-Day New Year Challenge — five minutes from everything you already do. The mat is here when you are.', 36)}
      ${ctaButton('WhatsApp us · link in bio')}
    `, 90)}
    ${footer('Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru')}
  `),
]);

const caption = {
  caption: `You pass us every morning. 8:40, near the signal — the same streetlight counts you to work.\n\nThe horns at the junction, the deadline in your pocket, the elevator rush at Ecospace. We know that road; we have stood at that same red light. रास्ता वही, सफ़र नया — the road is the same; how you travel it can change.\n\nBetween the signal and your desk there is a room, a mat, and a slower breath. Not another errand — a return. Ten quiet minutes before the day begins spending you.\n\nA trial class, or the 21-Day New Year Challenge. When the light turns red, remember us — the mat is five minutes from everything you already do.\n\nhttps://adinath.mydomainbook.com/join?utm_source=instagram&utm_medium=carousel&utm_campaign=new-year-2027&utm_content=the-road-you-travel`,
  hashtags: ['AdinathYoga', 'PanathurRoad', 'OuterRingRoad', 'BengaluruYoga', 'MorningYoga', 'Ecospace', 'YogaNearMe', '21DayChallenge'],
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
  const created = await post(`${STUDIO}/api/carousels`, { name: 'Post 4 — You pass us every morning (new-year-2027, R4)', aspectRatio: '4:5' });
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
        "post": "2026-12-01-the-road-you-travel",
        "strategy": "R4-local-life",
        "campaign": "new-year-2027",
        "utmContent": "the-road-you-travel",
        "publishedVia": "open-carrusel studio API",
        "sequence": 4,
        "notes": "Rotation position 4. Poet's register applied to the most mundane strategy (local convenience): the reader's commute as the beloved's road — Kalidasa's messenger method. रास्ता वही, सफ़र नया.",
        "rootFact": {
            "text": "The studio is five minutes from the ORR/Ecospace commute our reader already makes every day",
            "type": "fact",
            "source": "Verifiable geography — Panathur Main Road behind RMZ Ecospace (sobha.com corridor guide)"
        },
        "hook": "You pass us every morning. 8:40, near the signal."
    },
    carouselId: created.id,
  }, null, 2));
  console.log('exported', entries.length, 'PNGs + caption.md + meta.json to', OUT);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
