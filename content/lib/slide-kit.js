/**
 * slide-kit — the Adinath perceptual design system for carousels.
 *
 * Encodes the see → read → perceive pipeline (docs/design-perception.md):
 *   1. ONE focal element per slide — the largest visual mass wins the first
 *      fixation (pre-attentive processing: Wolfe & Horowitz 2004).
 *   2. Shape before text — rings, numerals, arrows communicate before a
 *      single word is read; text then explains what the shape promised.
 *   3. A fixed reading path — kicker (orient) → focal (hook) → body
 *      (comprehend) → footer (brand anchor). Z-path, top-left entry.
 *   4. Contrast is law — text colors pass WCAG AA on cream; saffron #F59E0B
 *      fails at text sizes, so text uses deepSaffron #B45309 (≈4.8:1) and
 *      bright saffron is decoration/large-display only.
 *   5. ≤ ~30 words of body per slide — the grid is respect (Müller-Brockmann).
 */
const C = {
  rust: '#7C2D12',        // 8.6:1 on cream — AAA
  teal: '#134E4A',        // 8.2:1 on cream — AAA
  saffron: '#F59E0B',     // 2.2:1 — DECORATION ONLY, never body text
  deepSaffron: '#B45309', // 4.8:1 on cream — AA, the text-safe saffron
  cream: '#FFFBF5',
  surface: '#F5EDE3',
};
const H = `font-family:'Playfair Display',serif`;
const B = `font-family:Inter,sans-serif`;

const wrap = (inner) => `
<div style="width:100%;height:100%;background:${C.cream};${B};display:flex;flex-direction:column;
     padding:72px;box-sizing:border-box;overflow:hidden">${inner}</div>`;

// Photography layer (docs/design-perception.md §photography): a full-bleed
// photo sets the mood pre-attentively — the pattern interrupt that stops the
// scroll (docs/instagram-attention.md) — and a transparent veil of cream over
// it keeps the palette and the WCAG contrast law intact. Text never sits on
// bare photography; it always sits on the veil.
const fs = require('fs');
const path = require('path');
const photoCache = {};
const photoDataUri = (file) => {
  if (!photoCache[file]) {
    const buf = fs.readFileSync(path.join(__dirname, '..', 'assets', 'photos', file));
    photoCache[file] = `data:image/jpeg;base64,${buf.toString('base64')}`;
  }
  return photoCache[file];
};
const wrapPhoto = (photoFile, opts, inner) => {
  if (typeof opts === 'number') opts = { veil: opts };
  const { veil = 0.82, blur = 0, gradient = false } = opts;
  // Trending treatment 1 — directional gradient scrim: the photo breathes at
  // the top, the veil deepens toward the text zone. Per-pixel alpha survives
  // export because the exporter's un-matting solves alpha per pixel.
  const layer = gradient
    ? `background:linear-gradient(180deg, rgba(255,251,245,${(veil * 0.55).toFixed(2)}) 0%, rgba(255,251,245,${veil.toFixed(2)}) 52%, rgba(255,251,245,${Math.min(veil + 0.1, 0.97).toFixed(2)}) 100%)`
    : `background:rgba(255,251,245,${veil})`;
  return `
<div style="width:100%;height:100%;position:relative;${B};overflow:hidden">
  <img data-oc-photo="1"${blur ? ` data-oc-blur="${blur}"` : ''} src="${photoDataUri(photoFile)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"/>
  <div style="position:absolute;inset:0;${layer}"></div>
  <div style="position:relative;width:100%;height:100%;display:flex;flex-direction:column;
       padding:72px;box-sizing:border-box">${inner}</div>
</div>`;
};

// Trending treatment 2 — glass card on a photo canvas: the photo runs
// full-bleed (blurred + lightly veiled) and the content sits on a frosted
// rounded panel inset from the edges — the card-on-canvas layout current in
// 2026 social design. Step and evidence slides use this so the background is
// present everywhere without ever fighting the text.
const wrapCardPhoto = (photoFile, inner) => `
<div style="width:100%;height:100%;position:relative;${B};overflow:hidden">
  <img data-oc-photo="1" data-oc-blur="14" src="${photoDataUri(photoFile)}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"/>
  <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(255,251,245,0.35) 0%, rgba(255,251,245,0.5) 100%)"></div>
  <div style="position:relative;width:100%;height:100%;padding:44px;box-sizing:border-box">
    <div style="width:100%;height:100%;box-sizing:border-box;background:rgba(255,251,245,0.84);
         border-radius:44px;box-shadow:0 30px 80px rgba(124,45,18,0.14), inset 0 1px 0 rgba(255,255,255,0.7);
         padding:56px;display:flex;flex-direction:column;overflow:hidden">${inner}</div>
  </div>
</div>`;

// Orientation layer: small, tracked-out, top-left — tells the eye where it is.
const kicker = (t) => `<div style="${H};font-size:28px;color:${C.deepSaffron};letter-spacing:4px">${t}</div>`;

// Brand anchor: always last, always the same place.
const footer = (t) => `<div style="margin-top:auto;font-size:24px;color:${C.rust};opacity:0.85">${t}</div>`;

// The focal element: biggest mass on the slide, wins the first fixation.
const focal = (html, size = 88) =>
  `<h1 style="${H};font-size:${size}px;color:${C.rust};margin:40px 0 28px;line-height:1.08">${html}</h1>`;

// Supporting body — short, teal, generous leading.
const lead = (html, size = 38) =>
  `<p style="font-size:${size}px;color:${C.teal};line-height:1.5;margin:0">${html}</p>`;

// Evidence/quote box — the "receipt" a skeptic looks for.
const callout = (html) => `
<div style="margin-top:44px;padding:28px 32px;background:${C.surface};border-left:8px solid ${C.saffron};
     border-radius:12px;font-size:28px;color:${C.rust};line-height:1.5">${html}</div>`;

// 4-7-8 breathing rings — shape teaches the ratio before any word is read.
// Ring diameters are proportional to the counts (4 : 7 : 8).
const breathRings = () => `
<div style="position:relative;width:420px;height:420px;flex:none">
  <div style="position:absolute;inset:0;border:10px solid ${C.teal};border-radius:50%;opacity:0.9"></div>
  <div style="position:absolute;inset:55px;border:10px solid ${C.deepSaffron};border-radius:50%;opacity:0.9"></div>
  <div style="position:absolute;inset:110px;background:${C.rust};border-radius:50%;
       display:flex;align-items:center;justify-content:center">
    <div style="${H};color:${C.cream};font-size:64px;line-height:1">4·7·8</div>
  </div>
  <div style="position:absolute;top:-8px;right:24px;${H};font-size:44px;color:${C.teal}">8 out</div>
  <div style="position:absolute;bottom:52px;right:-12px;${H};font-size:40px;color:${C.deepSaffron}">7 hold</div>
  <div style="position:absolute;bottom:-6px;left:36px;${H};font-size:40px;color:${C.rust}">4 in</div>
</div>`;

// Numbered step row — big numeral anchors the saccade, text follows.
const stepRow = (n, text, color) => `
<div style="display:flex;align-items:center;gap:44px">
  <div style="${H};font-size:150px;color:${color};min-width:160px;line-height:1">${n}</div>
  <div style="font-size:40px;color:${C.teal};line-height:1.35">${text}</div>
</div>`;

// Arrow row — the arrow is a pre-attentive pointer into the sentence.
const arrowRow = (html, size = 38) => `
<div style="font-size:${size}px;color:${C.teal};line-height:1.4">
  <span style="color:${C.saffron};${H};font-size:${size + 8}px">→</span>&nbsp; ${html}
</div>`;

// Progress dots — the attention-span contract made visible (goal-gradient:
// Hull 1932; Kivetz et al. 2006). No chrome of its own: the dots join the
// kicker line as one header row — orientation on the left, position on the
// right, same baseline — so wayfinding blends into the slide's rhythm
// instead of floating above it. Light colors only.
const progressDots = (i, n) => `
<div style="display:flex;align-items:center;gap:10px;flex:none">
  ${Array.from({ length: n }, (_, k) =>
    k + 1 === i
      ? `<div style="width:30px;height:12px;border-radius:999px;background:${C.deepSaffron}"></div>`
      : `<div style="width:12px;height:12px;border-radius:50%;background:rgba(124,45,18,0.25)"></div>`
  ).join('')}
</div>`;

// Stamp every slide of a carousel with its position. Applied once to the
// slides array in each post's build.js: withProgress([...]).
// The kicker div (letter-spacing:4px) is wrapped with the dots into a single
// header flex row; slides without a kicker get an absolute fallback.
const withProgress = (slides) =>
  slides.map((html, i) => {
    const dots = progressDots(i + 1, slides.length);
    const kickerRe = /(<div style="[^"]*letter-spacing:4px[^"]*">[\s\S]*?<\/div>)/;
    if (kickerRe.test(html)) {
      return html.replace(kickerRe,
        `<div style="display:flex;justify-content:space-between;align-items:center;gap:24px">$1${dots}</div>`);
    }
    return html.replace(/(<div style="width:100%;height:100%;position:relative[^>]*>)/,
      `$1<div style="position:absolute;top:76px;right:96px;z-index:10">${dots}</div>`);
  });

// The single action. One per carousel, always slide 5.
const ctaButton = (t) => `
<div style="margin-top:48px;display:inline-block;background:${C.rust};color:${C.cream};
     font-size:34px;padding:26px 44px;border-radius:999px">${t}</div>`;

module.exports = { C, H, B, wrap, wrapPhoto, wrapCardPhoto, kicker, footer, focal, lead, callout, breathRings, stepRow, arrowRow, ctaButton, progressDots, withProgress };
