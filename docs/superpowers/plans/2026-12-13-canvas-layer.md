# Plan — Freeform Canvas Layer in the Studio (open-source Canva-like editing, glued to the existing slide/export pipeline)

Date: 2026-12-13 · Phase: Studio Canvas extension · Status: approved for execution

## Context and research basis (the "checked the open-source alternative" part)

User directive: editable canvas — add text, attach images, Canva-like — glued into the UI.

| Candidate | License / cost | Verdict |
|---|---|---|
| Polotno SDK | Commercial — [$249–$899/mo](https://orshot.com/blog/polotno-studio-alternative), [custom license](https://polotno.com/license), API key required | **Rejected** — violates "API key (OpenAI) is our only investment" |
| @reyka/openpolotno ("OpenPolotno") | npm, v1.6.0, ~2 months old, single-maintainer | **Rejected** — too young/unproven to glue into a production tool |
| Fabric.js | MIT | Viable, but no first-party React binding; more imperative editor scaffolding to maintain ourselves |
| **Konva.js + react-konva** | **[MIT](https://konvajs.org/docs/about.html)**, actively maintained, official React bindings — the same engine the commercial Polotno is built on ([polotno.com/sdk/product/compare/polotno-sdk-vs-konvajs](https://polotno.com/sdk/product/compare/polotno-sdk-vs-konvajs)) | **Chosen** — the free engine under the paid product; zero paid dependencies |

Basis: recognition over recall (Nielsen #6) — direct manipulation of the artifact beats
re-describing edits to the chat; Fitt/Hick — one toolbar, one canvas, no menu depth.

## Component Statement

**Component:** `CanvasLayer` — an optional freeform overlay per slide (text nodes, image
nodes), edited with a Konva-based editor, baked to PNG, rendered as an overlay in every
preview surface, and composited into exports.

**Why present:** the chat drafts well-structured slides but cannot do spontaneous visual
editing ("move this line up", "stick our logo here", "add a handwritten-feel arrow").
Today those edits are impossible without asking the AI to regenerate the whole slide —
regeneration is recall-and-pray (Nielsen #6 violation) and burns tokens. A canvas layer
gives the operator direct manipulation of the final artifact while leaving the structured
slide HTML untouched underneath.

**Conscious impact (value channels):**
1. *Behavioral* — direct manipulation (recognition over recall): edit latency drops from a
   regen round-trip to seconds; falsifiable: overlay edits never trigger slide-html changes.
2. *Prevented-loss* — the AI never sees hand-placed decorations, so regeneration cannot
   silently destroy manual work (the layer is keyed to the slide, outside `slide.html`).
3. *Measured* — `verify:canvas` (8th doctor) asserts scene↔PNG↔metadata consistency;
   layer save count appears in traces via existing meta event surface later.

**Why baked-PNG-over-live-Konva in preview/export (the glue decision):** the slide
rendering contract is `wrapSlideHtml` (shared by preview iframe and Puppeteer export).
A Konva stage cannot live inside that document, so the layer is **edited live in Konva,
then baked to a PNG** which is (a) overlaid as a plain `<img>` in preview surfaces and
(b) injected into the export HTML. Export already inlines `/uploads/*` to data URIs, so
the baked PNG flows through the existing pipeline untouched.

**Chromium raster landmine (must follow the existing pattern):** this machine's Chromium
crashes compositing raster images in `captureScreenshot` — the vendored `data-oc-photo`
mechanism pulls photos out pre-capture and re-composites with sharp (alpha compositing is
associative). The canvas overlay PNG MUST use the same pattern: `data-oc-canvas` marker →
pulled before Chromium → sharp-composited after. Deviating = export crashes.

## What gets built

### Data model (src/types/carousel.ts)
```ts
export interface CanvasLayerMeta { pngUrl: string; updatedAt: string; }
export interface Slide { /* ...existing */ canvasLayer?: CanvasLayerMeta | null; }
```
Scene JSON (editable source of truth for re-opening the editor): `data/canvas-layers/<slideId>.json`,
gitignored runtime data, same class as carousels.json.

### Lib (src/lib/canvas-layer.ts)
- `CANVAS_DIR = public/uploads/canvas` — baked PNGs at `public/uploads/canvas/<slideId>.png`
  (flows through existing `/uploads/*` inlining).
- `overlayImgHtml(meta, aspectRatio)` → pure function: the absolute-positioned
  `<img data-oc-canvas src="..." style="position:absolute;inset:0;width:100%;height:100%;
  pointer-events:none">` block. Unit-testable contract; used by export injection and
  asserted by verify:canvas.
- `scenePathFor(slideId)`, `writeScene`, `readScene` (fs helpers, mirror carousels.ts style).

### API (new route)
`PUT/DELETE /api/carousels/[id]/slides/[slideId]/canvas`
- PUT body `{ scene: CanvasScene, pngDataUrl: "data:image/png;base64,..." }` → validate
  slide exists (404), decode+write PNG (public/uploads/canvas), write scene JSON, set
  `slide.canvasLayer` via existing carousels store; bump carousel updatedAt.
- DELETE → remove files + clear field.
- Route-handler conventions match existing slide routes; no body-size assumptions beyond
  ~8MB (1080×1920 sparse overlay PNGs are 100–500KB; assert with real save).

### CanvasScene type (src/types/canvas.ts)
`{ version: 1, nodes: CanvasNode[] }` where node = `{ id, type: "text"|"image",
x, y, width?, height?, rotation, z, text?, fontSize?, fill?, align?, src?, opacity? }`.
Deliberately small — text + images only (user's ask), no shapes/filters v1.

### UI (src/components/editor/canvas/CanvasLayerEditor.tsx + CanvasToolbar)
- Entry: "Canvas" button in the editor toolbar (next to safe-zone toggle) → opens the
  editor for the active slide (modal/sheet, Radix pattern like the rest of the design
  system).
- react-konva `Stage` at `DIMENSIONS[aspectRatio]` scaled to fit; background = the slide's
  current rendered look is NOT required v1 (edit over checkerboard/blank; the overlay
  sits on top of the slide in previews anyway). Load existing scene from the API on open.
- Toolbar: add text (click to add default node), add image (file picker → existing
  `/api/upload` → use returned URL), select/drag/resize via Konva Transformer, delete
  node, z-up/z-down, text color + font size when a text node is selected, Save (bakes
  `stage.toDataURL({ pixelRatio: 1 })` at exact slide dims → PUT), Clear layer, Close.
- Vendor-eslint compliance: no synchronous setState in effects (use render-time
  compare-and-reset), no render-phase ref mutation.
- "react" and "react-konva" versions must match the app's React major (check
  package.json; react-konva 19.x for React 19). Add `konva` + `react-konva` — the only
  new deps, both MIT. No other dependency additions.

### Preview glue
- `CarouselPreview`: when active slide has `canvasLayer`, render the overlay `<img>`
  (absolute, pointer-events-none) above `SlideRenderer` but below `SafeZoneOverlay`.
  z-order: slide HTML → canvas layer → safe zones.
- `FullscreenPreview`: same overlay.
- After save/delete the parent page refreshes carousel state from the API (existing
  patterns for slide mutation) so overlays appear without reload.

### Export glue (src/lib/export-slides.ts — extend, don't restructure)
- After the existing `data-oc-photo` pull, detect `<img data-oc-canvas>` (injected when a
  slide has a canvas layer — injection point: where fullHtml is assembled, add the
  overlay block before wrap), extract its data URI, sharp-composite it over the captured
  PNG (same associative-composite pattern as the photo path). The existing
  `inlineImages` step already turns its `/uploads/*` src into a data URI.
- Injection must be conditional on `slide.canvasLayer` so slides without layers are
  byte-identical to today.

### Verify (8th doctor) — scripts/verify-canvas.mjs + npm run doctor chain + package.json
- Every slide with `canvasLayer` in carousels.json: PNG file exists, scene JSON exists
  and parses (schema: version, nodes array, node fields), pngUrl matches the on-disk
  file path convention.
- Orphans: scene/PNG files with no owning slide → reported (fail-safe).
- `overlayImgHtml` contract: pure-function check — output contains data-oc-canvas,
  absolute inset positioning, and the slide's pngUrl.
- npm run doctor gains an 8th suite; registry + /observatory pick it up automatically.

### Registry (parent docs/ui-ux-functionality-plan.md)
- §2.1 new row C9 (CanvasLayer: direct-manipulation overlay; basis Nielsen #6 + Konva MIT
  choice) · §6.1 component entry with value derivation · §5 resolved/open notes.

## Explicitly out of scope (v1)

- Shapes, drawings, image filters, templates inside the canvas, multi-page canvas docs.
- Touch/gesture polish beyond Konva defaults. Moving canvas-layer nodes via chat.
- The layer is per-slide only (no carousel-wide master layer).

## Verification (impact-backed gate)

1. `npm run verify:canvas` green; `npm run doctor` 8/8; `npx tsc --noEmit` clean;
   eslint clean on all touched files.
2. Playwright e2e proof: open editor → open canvas editor on a slide → add text node +
   upload an image → save → screenshot showing overlay on the slide in CarouselPreview →
   reload page → overlay still present (persistence) → delete layer → gone.
3. Export round-trip: export an *approved* test carousel whose slide has a canvas layer →
   exported PNG contains the overlay (pixel-diff or visual check). If the full export is
   too heavy in-session, at minimum prove the composite function on fixture inputs
   (photo path unchanged for non-canvas slides — regression guard).
4. Regression guard: existing export of a non-canvas carousel byte-behaves as before
   (the conditional injection keeps no-layer slides untouched).

## Assumptions

- Modal-over-slide editing (not inline in the preview iframe) — the iframe contract is
  load-bearing; v1 keeps it untouched.
- Baked PNG at pixelRatio 1 at exact DIMENSIONS — crisp because the stage is authored at
  those exact dimensions.
- data/ and public/uploads/canvas are gitignored runtime artifacts, same convention as
  existing data stores and uploads.
