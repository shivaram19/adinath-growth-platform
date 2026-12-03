#!/usr/bin/env node
/**
 * Post 2 — R2 accessibility: "Too stiff for yoga?" (4:5, 5 slides).
 * Drives the open-carrusel studio API, exports PNGs, saves artifacts here.
 *
 * Usage: node build.js   (studio must be running: npm run carrusel)
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const STUDIO = process.env.CARRUSEL_URL || 'http://127.0.0.1:3000';
const OUT = __dirname;

const { C, H, wrap, wrapPhoto, wrapCardPhoto, withProgress, kicker, footer, focal, lead, callout, arrowRow, ctaButton } = require('../../lib/slide-kit');

const PHOTO = '1588286840104-8957b019727f.jpg';

const slides = withProgress([
  // 1 — hook: name the disqualifier
  wrapPhoto(PHOTO, { veil: 0.85, gradient: true }, `
    ${kicker('ADINATH YOGA · FIRST-TIMERS')}
    <div style="margin-top:150px">
    ${focal('Too stiff<br/>for yoga?', 104)}
    ${lead('That is exactly who walks in.<br/><b>Every single morning.</b>', 44)}
    </div>
    ${footer('Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru')}
  `),
  // 2 — the Iyengar truth
  wrapCardPhoto(PHOTO, `
    ${kicker('THE TRUTH')}
    ${focal('Flexibility is the <span style="color:' + C.deepSaffron + '">result</span>,<br/>not the entry ticket.', 62)}
    ${lead('Blocks, straps, chairs, walls — the practice adapts to your body, never the other way around. A stiff back is a starting point, not a verdict.', 34)}
    ${callout('The method that made this possible: B.K.S. Iyengar, <i>Light on Yoga</i> (1966).')}
    ${footer('The tool bends. You don\u2019t have to — yet.')}
  `),
  // 3 — who is actually on the mats
  wrapCardPhoto(PHOTO, `
    ${kicker('WHO SHOWS UP AT 6AM')}
    <div style="margin-top:88px;display:flex;flex-direction:column;gap:60px">
      ${arrowRow('Desk backs that haven\u2019t touched their toes since school', 40)}
      ${arrowRow('Knees that are 50+, 60+, and done with painkillers', 40)}
      ${arrowRow('First-timers who almost didn\u2019t come <b style="color:' + C.rust + '">(like you, last week)</b>', 40)}
    </div>
    ${footer('Nobody in our studio looks like Instagram. That\u2019s the point.')}
  `),
  // 4 — what a first class feels like (Rogers: no judgment)
  wrapCardPhoto(PHOTO, `
    ${kicker('YOUR FIRST CLASS')}
    <div style="margin-top:80px;display:flex;flex-direction:column;gap:56px;font-size:38px;color:${C.teal};line-height:1.45">
      <div><b style="color:${C.rust}">No experience assumed.</b> The teacher demonstrates everything, twice.</div>
      <div><b style="color:${C.rust}">No judgment, ever.</b> Modified pose = correct pose.</div>
      <div><b style="color:${C.rust}">No chanting required.</b> Science-first teaching, all faiths welcome.</div>
    </div>
    ${footer('Sixty minutes. You will surprise yourself.')}
  `),
  // 5 — CTA: trial class
  wrapPhoto(PHOTO, { veil: 0.9, gradient: true }, `
    ${kicker('COME AS YOU ARE')}
    ${focal('Your stiff back<br/>is welcome here.', 72)}
    ${lead('Book a trial class this week — or jump straight into the <b>21-Day New Year Challenge</b>. Beginners lead the room, not lag behind it.', 36)}
    ${ctaButton('WhatsApp us · link in bio')}
    ${footer('Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru')}
  `),
]);

const caption = {
  caption: `Too stiff for yoga? That's exactly who walks in every morning. \n\nFlexibility is the result, not the entry ticket — blocks, straps and chairs adapt the practice to your body (a method from B.K.S. Iyengar's Light on Yoga, 1966). Desk backs, 50+ knees, first-timers: our 6am mats are full of people who thought they couldn't.\n\nCome as you are: book a trial class this week, or join the 21-Day New Year Challenge — beginners lead the room here. WhatsApp us (link in bio): Panathur Road, Bengaluru.\n\nhttps://adinath.mydomainbook.com/join?utm_source=instagram&utm_medium=carousel&utm_campaign=new-year-2027&utm_content=too-stiff-for-yoga`,
  hashtags: ['AdinathYoga', 'YogaForBeginners', 'TooStiffForYoga', 'PanathurRoad', 'BengaluruYoga', 'YogaOver50', 'BeginnerYoga', '21DayChallenge'],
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
  const created = await post(`${STUDIO}/api/carousels`, { name: 'Post 2 — Too stiff for yoga? (new-year-2027, R2)', aspectRatio: '4:5' });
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
        "post": "2026-12-01-too-stiff-for-yoga",
        "strategy": "R2-accessibility",
        "campaign": "new-year-2027",
        "utmContent": "too-stiff-for-yoga",
        "publishedVia": "open-carrusel studio API",
        "notes": "Rotation position 2. Iyengar accessibility angle; CTA trial class + challenge; no prerequisites implied (I3).",
        "sequence": 2,
        "rootFact": {
            "text": "Props and alignment adapt the practice to any body — stiffness is a starting point, not a disqualifier",
            "type": "fact",
            "source": "B.K.S. Iyengar, Light on Yoga (1966) — the method that made yoga teachable to the stiff, old, and injured"
        },
        "hook": "Too stiff for yoga? That is exactly who walks in."
    },
    carouselId: created.id,
  }, null, 2));
  console.log('exported', entries.length, 'PNGs + caption.md + meta.json to', OUT);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
