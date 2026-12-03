#!/usr/bin/env node
/**
 * Content rotation validator — enforces the coherence contract mechanically.
 *
 *   V1  every post folder has meta.json with a valid strategy id
 *   V2  rotation: first post opens with strategies[0], then cycles in order,
 *       adjacent posts never repeat a strategy
 *   V3  every caption carries utm_campaign=<campaign> (attribution contract I7)
 *   V4  every caption names the offer exactly ("21-Day New Year Challenge") — I4
 *   V5  no banned claims in caption or slide copy (bannedClaims list)
 *   V8  the Instagram attention contract (docs/instagram-attention.md):
 *       a. every post declares its hook (meta.json hook), max 12 words
 *       b. the caption's first line stands alone and fits 125 chars
 *       c. every post has 4-10 slides
 *   V9  no studio-speak (I10): captions and hooks use the words the
 *       audience carries (docs/audience-vocabulary.md)
 *
 * Usage: node content/validate-rotation.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, 'posts');
const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'strategies.json'), 'utf-8'));

let passed = 0, failed = 0;
const results = [];
function check(name, ok, detail = '') {
  if (ok) { passed++; results.push(`  PASS  ${name}`); }
  else { failed++; results.push(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`); }
}

const posts = fs.readdirSync(ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

// V1: meta present + valid strategy
const metas = [];
let metaOk = true;
for (const p of posts) {
  const metaPath = path.join(ROOT, p, 'meta.json');
  if (!fs.existsSync(metaPath)) { metaOk = false; results.push(`  FAIL  ${p}: missing meta.json`); failed++; continue; }
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
  if (!cfg.strategies.some((s) => s.id === meta.strategy)) {
    metaOk = false; failed++; results.push(`  FAIL  ${p}: unknown strategy "${meta.strategy}"`);
  }
  metas.push({ post: p, ...meta });
}
// Rotation order is the publishing sequence, not alphabetical folder order.
metas.sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0));
check('V1 every post declares a valid strategy', metaOk && metas.length === posts.length,
  `${metas.length}/${posts.length} posts tagged`);

// V2: rotation order from strategies[0], no adjacent repeats
const order = cfg.strategies.map((s) => s.id);
let rotationOk = metas.length > 0 && metas[0].strategy === order[0];
for (let i = 1; i < metas.length && rotationOk; i++) {
  const expected = order[(order.indexOf(metas[i - 1].strategy) + 1) % order.length];
  if (metas[i].strategy !== expected) rotationOk = false;
}
check('V2 rotation follows R1..R6 order, no adjacent repeats', rotationOk,
  metas.map((m) => m.strategy).join(' -> '));

// V3/V4/V5/V6: caption contracts
const utm = `utm_campaign=${cfg.campaign}`;
let utmOk = true, offerOk = true, claimsOk = true, toneOk = true;
for (const p of posts) {
  const capPath = path.join(ROOT, p, 'caption.md');
  const text = fs.existsSync(capPath) ? fs.readFileSync(capPath, 'utf-8') : '';
  if (!text.includes(utm)) { utmOk = false; results.push(`  FAIL  ${p}: caption missing ${utm}`); failed++; }
  if (!text.includes(cfg.offerName)) { offerOk = false; results.push(`  FAIL  ${p}: caption missing exact offer name "${cfg.offerName}"`); failed++; }
  const lower = text.toLowerCase();
  for (const banned of cfg.bannedClaims) {
    if (lower.includes(banned.toLowerCase())) {
      claimsOk = false; failed++; results.push(`  FAIL  ${p}: banned claim "${banned}"`);
    }
  }
  for (const tone of (cfg.bannedTone || [])) {
    if (lower.includes(tone.toLowerCase())) {
      toneOk = false; failed++; results.push(`  FAIL  ${p}: banned tone "${tone}" (the sitting-beside voice, docs/voice.md)`);
    }
  }
}
check('V3 every caption carries the campaign UTM link', utmOk);
check('V4 every caption names the one offer exactly', offerOk);
check('V5 no banned claims anywhere', claimsOk);
check('V6 the sitting-beside voice: no exclamation, no urgency theater', toneOk);

// V7: every post declares its root fact/belief (I9 — words are facts,
// interpretations branch from one root)
let rootOk = true;
for (const m of metas) {
  const r = m.rootFact;
  if (!r || typeof r.text !== 'string' || !r.text.trim()
      || !['fact', 'belief'].includes(r.type)
      || typeof r.source !== 'string' || !r.source.trim()) {
    rootOk = false; failed++; results.push(`  FAIL  ${m.post}: missing/invalid rootFact {text, type: fact|belief, source}`);
  }
}
check('V7 every post is built on one declared root fact or belief', rootOk && metas.length > 0);

// V8: the Instagram attention contract (docs/instagram-attention.md)
//  a. hook declared, max 12 words (Ogilvy: the headline carries the promise)
let hookOk = true;
for (const m of metas) {
  const words = typeof m.hook === 'string' ? m.hook.trim().split(/\s+/).filter(Boolean) : [];
  if (words.length === 0 || words.length > 12) {
    hookOk = false; failed++; results.push(`  FAIL  ${m.post}: hook missing or ${words.length} words (max 12)`);
  }
}
check('V8a every post declares its hook, max 12 words', hookOk && metas.length > 0);

//  b. caption first line stands alone within the ~125-char "… more" fold
let foldOk = true;
for (const p of posts) {
  const capPath = path.join(ROOT, p, 'caption.md');
  const lines = fs.existsSync(capPath) ? fs.readFileSync(capPath, 'utf-8').split('\n') : [];
  const first = lines.find((l) => l.trim() && !l.trim().startsWith('#')) || '';
  if (!first.trim() || first.length > 125) {
    foldOk = false; failed++; results.push(`  FAIL  ${p}: caption first line ${first.length} chars (max 125 before the "… more" fold)`);
  }
}
check('V8b caption first line fits the 125-char fold', foldOk);

//  c. 4-10 slides (5-7 is the save/share sweet spot; 4-10 is the hard bound)
let slidesOk = true;
for (const p of posts) {
  const n = fs.readdirSync(path.join(ROOT, p)).filter((f) => /^slide-\d+\.png$/.test(f)).length;
  if (n < 4 || n > 10) {
    slidesOk = false; failed++; results.push(`  FAIL  ${p}: ${n} slides (allowed 4-10)`);
  }
}
check('V8c every post has 4-10 slides', slidesOk);

// V9: the words they carry (I10, docs/audience-vocabulary.md) — studio-speak
// never appears in captions or declared hooks
let vocabOk = true;
for (const m of metas) {
  const capPath = path.join(ROOT, m.post, 'caption.md');
  const hay = [
    fs.existsSync(capPath) ? fs.readFileSync(capPath, 'utf-8') : '',
    typeof m.hook === 'string' ? m.hook : '',
  ].join('\n').toLowerCase();
  for (const w of (cfg.bannedVocabulary || [])) {
    if (hay.includes(w.toLowerCase())) {
      vocabOk = false; failed++; results.push(`  FAIL  ${m.post}: studio-speak "${w}" (use the words they carry, docs/audience-vocabulary.md)`);
    }
  }
}
check('V9 no studio-speak: captions and hooks use the words they carry', vocabOk);

console.log('— Content rotation validation —\n');
console.log(results.join('\n'));
console.log(`\n${passed}/${passed + failed} checks passed (${posts.length} posts)`);
process.exit(failed ? 1 : 0);
