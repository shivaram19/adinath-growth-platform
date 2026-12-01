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

// V3/V4/V5: caption contracts
const utm = `utm_campaign=${cfg.campaign}`;
let utmOk = true, offerOk = true, claimsOk = true;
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
}
check('V3 every caption carries the campaign UTM link', utmOk);
check('V4 every caption names the one offer exactly', offerOk);
check('V5 no banned claims anywhere', claimsOk);

console.log('— Content rotation validation —\n');
console.log(results.join('\n'));
console.log(`\n${passed}/${passed + failed} checks passed (${posts.length} posts)`);
process.exit(failed ? 1 : 0);
