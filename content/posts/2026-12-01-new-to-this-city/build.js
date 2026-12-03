#!/usr/bin/env node
/**
 * Post 3 — R3 community: "New to this city?" (4:5, 5 slides).
 * Written in the sitting-beside voice (docs/voice.md): one person,
 * feeling before fix, no exclamation, no urgency.
 * Drives the open-carrusel studio API, exports PNGs, saves artifacts here.
 *
 * Usage: node build.js   (studio must be running: npm run carrusel)
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const STUDIO = process.env.CARRUSEL_URL || 'http://127.0.0.1:3000';
const OUT = __dirname;

const { C, H, wrap, wrapPhoto, wrapCardPhoto, withProgress, kicker, footer, focal, lead, arrowRow, ctaButton } = require('../../lib/slide-kit');

const PHOTO = '1545205597-3d9d02c29597.jpg';
const quiet = (html, mt = 150) => `<div style="margin-top:${mt}px">${html}</div>`;

const slides = withProgress([
  // 1 — sit beside the loneliness first (rule 5)
  wrapPhoto(PHOTO, { veil: 0.85, gradient: true }, `
    ${kicker('ADINATH YOGA · FOR THE NEW IN TOWN')}
    ${quiet(`
      ${focal('New to this city?', 92)}
      ${lead('The boxes are unpacked.<br/>The quiet isn\u2019t.', 44)}
    `)}
    ${footer('Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru')}
  `),
  // 2 — name what the loneliness actually is
  wrapCardPhoto(PHOTO, `
    ${kicker('THE PART NOBODY MENTIONS')}
    ${quiet(`
      ${focal('The hardest part of a new city isn\u2019t the commute.', 56)}
      ${lead('It\u2019s dinner alone on a Tuesday.<br/>It\u2019s a whole day where nobody said your name.', 38)}
    `, 120)}
    ${footer('If you know this feeling, this post is for you.')}
  `),
  // 3 — the belonging, shown small and specific
  wrapCardPhoto(PHOTO, `
    ${kicker('THEN THERE\u2019S 6AM')}
    <div style="margin-top:80px;display:flex;flex-direction:column;gap:56px">
      ${arrowRow('Same faces, every morning — slowly becoming friends', 38)}
      ${arrowRow('Someone notices when you don\u2019t come', 38)}
      ${arrowRow('\u201CWe saved you a spot.\u201D', 38)}
    </div>
    ${footer('A studio is four walls. A sangha is a place to be known.')}
  `),
  // 4 — what this actually is (the reader is never broken, rule 6)
  wrapCardPhoto(PHOTO, `
    ${kicker('WHAT WE ACTUALLY OFFER')}
    ${quiet(`
      ${focal('Not fitness.<br/>Somewhere to belong.', 64)}
      ${lead('The stretching helps. The breathing calms. But what keeps people coming back is simpler: a room where you are expected, and glad to be seen.', 36)}
    `, 110)}
    ${footer('All faiths, all languages, all levels — one room.')}
  `),
  // 5 — soft CTA: the door stays open
  wrapPhoto(PHOTO, { veil: 0.9, gradient: true }, `
    ${kicker('WHEN YOU\u2019RE READY')}
    ${quiet(`
      ${focal('There\u2019s a mat here<br/>with your name on it.', 64)}
      ${lead('Come for a trial class, or walk the 21-Day New Year Challenge with us. No pressure, no clock — the door stays open.', 36)}
      ${ctaButton('WhatsApp us · link in bio')}
    `, 100)}
    ${footer('Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru')}
  `),
]);

const caption = {
  caption: `New to this city? The boxes are unpacked. The quiet isn't.\n\nThe hardest part of a new city isn't the commute — it's dinner alone on a Tuesday, a whole day where nobody said your name. नए शहर में अकेलापन सबसे भारी होता है।\n\nThen there's 6am. Same faces, slowly becoming friends. Someone who notices when you don't come. "We saved you a spot."\n\nThat's what we actually offer at Adinath — not just yoga, but somewhere to belong. All faiths, all languages, all levels. When you're ready, there's a mat here with your name on it: a trial class, or the 21-Day New Year Challenge. The door stays open.\n\nhttps://adinath.mydomainbook.com/join?utm_source=instagram&utm_medium=carousel&utm_campaign=new-year-2027&utm_content=your-6am-people`,
  hashtags: ['AdinathYoga', 'Your6amPeople', 'NewInBangalore', 'PanathurRoad', 'BengaluruYoga', 'Community', 'YogaCommunity', '21DayChallenge'],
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
  const created = await post(`${STUDIO}/api/carousels`, { name: 'Post 3 — New to this city? (new-year-2027, R3)', aspectRatio: '4:5' });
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
        "post": "2026-12-01-new-to-this-city",
        "strategy": "R3-community",
        "campaign": "new-year-2027",
        "utmContent": "your-6am-people",
        "publishedVia": "open-carrusel studio API",
        "notes": "Rotation position 3. First post fully in the sitting-beside voice (docs/voice.md): feeling before fix, no exclamation, door stays open.",
        "sequence": 3,
        "rootFact": {
            "text": "People stay where they are expected",
            "type": "belief",
            "source": "Declared belief — Rogers (unconditional positive regard) and Godin (tribes) as its intellectual parents, held as ours"
        },
        "hook": "New to this city? The boxes are unpacked. The quiet isn't."
    },
    carouselId: created.id,
  }, null, 2));
  console.log('exported', entries.length, 'PNGs + caption.md + meta.json to', OUT);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
