#!/usr/bin/env node
/**
 * Post 6 — R6 habit-identity: "Become someone who shows up" (4:5, 6 slides).
 * Identity over motivation: Clear's votes, Fogg's anchor + celebrate,
 * Frankl's space between stimulus and choice. Written in the sitting-beside
 * voice — the reader is never broken, motivation is never shamed.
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

const PHOTO = '1545389336-cf090694435e.jpg';
const quiet = (html, mt = 140) => `<div style="margin-top:${mt}px">${html}</div>`;

const slides = withProgress([
  // 1 — the hook: trade motivation for a Tuesday
  wrapPhoto(PHOTO, { veil: 0.85, gradient: true }, `
    ${kicker('ADINATH YOGA · PANATHUR ROAD')}
    ${quiet(`
      ${focal('You don\'t need motivation.<br/>You need a Tuesday.', 68)}
      ${lead('Motivation visits when it likes. A Tuesday at 6am arrives whether you feel ready or not — and that is its gift.', 40)}
    `)}
    ${footer('Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru')}
  `),
  // 2 — weather vs climate
  wrapCardPhoto(PHOTO, `
    ${kicker('MOTIVATION IS WEATHER')}
    ${quiet(`
      ${focal('Identity is<br/>the climate.', 88)}
      ${lead('Feelings change by the hour. But "I am someone who shows up" — that is not a mood. It is a place you live from.', 38)}
    `, 120)}
    ${footer('You do not wait for the weather. You live in the climate.')}
  `),
  // 3 — Clear: every class is a vote
  wrapCardPhoto(PHOTO, `
    ${kicker('JAMES CLEAR · ATOMIC HABITS')}
    ${quiet(`
      ${focal('Every class is<br/>a vote.', 88)}
      ${lead('Each time you walk in, you cast a vote for the person you are becoming. No single vote decides the election — that is the relief of it. Miss a day; the ballot box stays open.', 36)}
    `, 110)}
    ${footer('Identity is built by votes, not by verdicts.')}
  `),
  // 4 — Fogg: anchor small, celebrate warm
  wrapCardPhoto(PHOTO, `
    ${kicker('BJ FOGG · TINY HABITS')}
    ${quiet(`
      ${focal('Ten minutes counts.<br/>Anchor it. Celebrate it.', 64)}
      ${lead('After the school drop, before the standup — attach the practice to a moment you already have. Then mark it with something warm: a breath, a smile, a message to a friend. Small done beats grand planned.', 36)}
    `, 110)}
    ${footer('The anchor carries you on the days you cannot carry yourself.')}
  `),
  // 5 — Frankl: the space between
  wrapCardPhoto(PHOTO, `
    ${kicker('VIKTOR FRANKL · MAN\'S SEARCH FOR MEANING')}
    ${quiet(`
      ${focal('Between the alarm<br/>and the mat, a space.', 68)}
      ${lead('In that space is your freedom to choose. Choosing, again and again, quietly becomes who you are. The 21 days are not a sprint — they are twenty-one rooms where the choosing gets easier.', 36)}
    `, 110)}
    ${footer('Meaning is not found. It is practised.')}
  `),
  // 6 — soft CTA: day one is a Tuesday
  wrapPhoto(PHOTO, { veil: 0.9, gradient: true }, `
    ${kicker('DAY ONE IS A TUESDAY')}
    ${quiet(`
      ${focal('Become someone<br/>who shows up.', 84)}
      ${lead('The 21-Day New Year Challenge begins with one class. Not a transformation — a Tuesday. The rest assembles itself.', 38)}
      ${ctaButton('WhatsApp us · link in bio')}
    `, 90)}
    ${footer('Adinath Yoga &amp; Meditation · Panathur Road, Bengaluru')}
  `),
]);

const caption = {
  caption: `You don't need motivation. You need a Tuesday.\n\nMotivation is weather — it visits when it likes. Identity is climate: "I am someone who shows up" is not a mood, it is a place you live from.\n\nEvery class is a vote for the person you are becoming (James Clear). Ten minutes counts — anchor it to a moment you already have, and mark it with something warm (BJ Fogg). Between the alarm and the mat there is a space, and in that space is your freedom to choose (Viktor Frankl). Choosing, again and again, quietly becomes who you are.\n\nThe 21-Day New Year Challenge begins with one class. Not a transformation — a Tuesday. The rest assembles itself.\n\nhttps://adinath.mydomainbook.com/join?utm_source=instagram&utm_medium=carousel&utm_campaign=new-year-2027&utm_content=someone-who-shows-up`,
  hashtags: ['AdinathYoga', 'PanathurRoad', 'BengaluruYoga', 'AtomicHabits', 'TinyHabits', 'MorningRoutine', 'ShowUpForYourself', '21DayChallenge'],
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
  const created = await post(`${STUDIO}/api/carousels`, { name: 'Post 6 — Become someone who shows up (new-year-2027, R6)', aspectRatio: '4:5' });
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
        "post": "2026-12-03-someone-who-shows-up",
        "strategy": "R6-habit-identity",
        "campaign": "new-year-2027",
        "utmContent": "someone-who-shows-up",
        "publishedVia": "open-carrusel studio API",
        "sequence": 6,
        "notes": "Rotation position 6 — completes the first full cycle R1..R6. Identity over motivation: Clear's identity votes, Fogg's anchor + celebrate, Frankl's space between stimulus and choice. Each researcher is named on the slide that carries their idea.",
        "rootFact": {
            "text": "Habits hold when they are anchored to moments that already exist and repeated as identity votes — not willed into being by motivation",
            "type": "fact",
            "source": "Fogg, Tiny Habits (2019) & Clear, Atomic Habits (2018) — behavior research summarized in docs/creative-lineage.md"
        },
        "hook": "You don't need motivation. You need a Tuesday."
    },
    carouselId: created.id,
  }, null, 2));
  console.log('exported', entries.length, 'PNGs + caption.md + meta.json to', OUT);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
