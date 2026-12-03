#!/usr/bin/env node
/**
 * Post 5 — R5 social-proof: "The ones who came before you" (4:5, 5 slides).
 * Campbell's hero's journey inverted: the reader is the hero, existing
 * members are the mentors who hold the threshold open. Honesty contract:
 * no member quote is fabricated — the post points to real, public Google
 * reviews and invites the reader to ask members after class.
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

const PHOTO = '1545205597-3d9d02c29597.jpg';
const quiet = (html, mt = 140) => `<div style="margin-top:${mt}px">${html}</div>`;

const slides = withProgress([
  // 1 — the hook: the hero is the reader
  wrapPhoto(PHOTO, { veil: 0.85, gradient: true }, `
    ${kicker('ADINATH YOGA · PANATHUR ROAD')}
    ${quiet(`
      ${focal('Someone on your street<br/>was once where you are.', 72)}
      ${lead('Before the mat, before the 6am, before the quiet — there was a first class. Everyone you would admire in that room had one.', 40)}
    `)}
    ${footer('Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru')}
  `),
  // 2 — the threshold is unglamorous
  wrapCardPhoto(PHOTO, `
    ${kicker('THE FIRST CLASS IS NEVER GLAMOROUS')}
    ${quiet(`
      ${focal('Stiff. Sleepy.<br/>Unsure where to stand.', 76)}
      ${lead('That is how every first day here begins — not with grace, but with an ordinary morning when someone decided to walk in anyway.', 38)}
    `, 120)}
    ${footer('The beginning asks for nothing but arrival.')}
  `),
  // 3 — what actually changes people
  wrapCardPhoto(PHOTO, `
    ${kicker('WHAT ACTUALLY CHANGES PEOPLE')}
    ${quiet(`
      ${focal('Not motivation.<br/>Company.', 84)}
      ${lead('A familiar face at the door. A spot saved beside someone. One class becoming a rhythm, a rhythm becoming a person who shows up.', 38)}
    `, 120)}
    ${footer('Nobody here did it alone. Nobody has to.')}
  `),
  // 4 — the mentors hold the door
  wrapCardPhoto(PHOTO, `
    ${kicker('THE ONES AHEAD OF YOU')}
    ${quiet(`
      ${focal('The door is held open<br/>by those who entered.', 68)}
      ${lead('Our members came to this road as strangers too — their words sit on our Google page, in their own hand. Ask them after class; they remember their first day, and they will remember yours.', 36)}
    `, 110)}
    ${footer('Real people, real beginnings — nothing here is scripted.')}
  `),
  // 5 — soft CTA: the next chapter
  wrapPhoto(PHOTO, { veil: 0.9, gradient: true }, `
    ${kicker('YOUR CHAPTER')}
    ${quiet(`
      ${focal('The story needs<br/>its next member.', 80)}
      ${lead('A trial class, or the 21-Day New Year Challenge. Come as you are — that is how everyone here started.', 38)}
      ${ctaButton('WhatsApp us · link in bio')}
    `, 90)}
    ${footer('Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru')}
  `),
]);

const caption = {
  caption: `Someone on your street was once where you are.\n\nBefore the mat, before the 6am, before the quiet — there was a first class. Stiff, sleepy, unsure where to stand. That is how every first day here begins.\n\nWhat changes people is rarely motivation. It is company — a familiar face at the door, a spot saved beside someone, one class becoming a rhythm. Our members came to this road as strangers too; their words sit on our Google page, in their own hand. Ask them after class. They remember their first day, and they will remember yours.\n\nA trial class, or the 21-Day New Year Challenge. Come as you are — that is how everyone here started.\n\nhttps://adinath.mydomainbook.com/join?utm_source=instagram&utm_medium=carousel&utm_campaign=new-year-2027&utm_content=the-ones-who-came`,
  hashtags: ['AdinathYoga', 'PanathurRoad', 'BengaluruYoga', 'YogaCommunity', 'RealPeopleRealStories', 'BeginnersYoga', '21DayChallenge'],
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
  const created = await post(`${STUDIO}/api/carousels`, { name: 'Post 5 — The ones who came before you (new-year-2027, R5)', aspectRatio: '4:5' });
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
        "post": "2026-12-03-the-ones-who-came",
        "strategy": "R5-social-proof",
        "campaign": "new-year-2027",
        "utmContent": "the-ones-who-came",
        "publishedVia": "open-carrusel studio API",
        "sequence": 5,
        "notes": "Rotation position 5. Campbell's hero's journey inverted: the reader is the hero, existing members are the mentors at the threshold. Honesty contract — no member quote is fabricated; the post points to real public Google reviews and invites the reader to ask members after class (Cialdini social proof, Luca reviews-to-revenue).",
        "rootFact": {
            "text": "Adinath's members began as beginners on this same road, and their Google reviews tell those beginnings in their own words",
            "type": "fact",
            "source": "Owner's Google Business Profile — https://share.google/3bgABwQoq9EbJ9GLu (reviews are real and public; this post fabricates no quotation)"
        },
        "hook": "Someone on your street was once where you are."
    },
    carouselId: created.id,
  }, null, 2));
  console.log('exported', entries.length, 'PNGs + caption.md + meta.json to', OUT);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
