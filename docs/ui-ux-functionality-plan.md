# UI/UX Functionality Plan — Domain-Driven, Research-Backed

Date: 2026-12-08 · Status: planning baseline for construction
Builds on: `docs/superpowers/specs/2026-12-08-operator-studio-design.md` (approved),
`docs/research-backed-fundamentals.md`, `docs/first-principles.md`

This document is the convergence point the user asked for: every UI/UX functionality the
Operator Studio needs, **placed inside a domain model** (DDD) and **backed by named
research** (the "impact backed" rule — no functionality ships without its research basis
and its verification). Construction follows the spec's five phases; this plan says what
each screen, control, and flow is *for*, in domain language, with the human-behavior
evidence behind it.

---

## 1. Domain model — the Ubiquitous Language

DDD rule: one language, shared by the code, the UI copy, and the marketing docs. If the UI
says "template" but the strategy docs say "rotation strategy," the operator is translating
in their head — that translation cost is a UX defect (Nielsen #2, match with the real world;
Nielsen #6, recognition over recall).

### Bounded contexts

| Context | Owns | Lives in (code) |
|---|---|---|
| **Studio Canvas** | Carousel, Slide, BrandKit, StylePreset | `src/components/editor/*`, `data/brand.json`, `data/style-presets.json` |
| **Plugin Gallery** | Plugin, Capability, Manifest | `plugins/`, `src/lib/plugins.ts`, `src/components/plugins/` |
| **Conversation** | ChatSession, SystemPrompt assembly | `src/components/editor/chat/`, `src/lib/chat-system-prompt.ts`, `src/app/api/chat/` |
| **Knowledge Shelf** | KnowledgeIndex, Source, Chunk | `src/lib/knowledge.ts` (Phase 2), `docs/`, `content/` |
| **Approval Gateway** | StagedAction, GatewayState, Note | `data/staged-actions.json`, `data/gateway-log.jsonl` (Phase 3) |
| **Prompt Lab** | PromptVersion, EvalScenario, EvalReport | `data/prompts/`, `data/eval-reports/` (Phase 4) |
| **Observation Deck** | Trace, DoctorReport | `data/traces/`, `scripts/verify-*.mjs` (Phase 5) |

### Ubiquitous language (term → one meaning, everywhere)

| Term | Meaning | Domain source |
|---|---|---|
| **Carousel / Slide** | The publishable artifact and its pages | existing open-carrusel model |
| **Rotation strategy (R1–R6)** | A recurring content theme; the spacing-effect mechanism for audience memory (Ebbinghaus 1885; Cepeda et al. 2006) | `docs/content-rotation.md` |
| **Segment dialect** | The vocabulary register for one audience persona | `docs/segment-dialects.md`, `docs/audience-personas.md` |
| **V9 voice** | The banned/approved word register (banned: "mindful", etc.) | `docs/audience-vocabulary.md` |
| **Distinctive asset** | A brand cue that must survive every slide (color, layout code, voice) — fame × uniqueness per Romaniuk's Distinctive Asset Grid | `docs/design-perception.md` |
| **Category entry point (CEP)** | An owned demand entry (class, retreat, corporate wellness) a post must link to | Romaniuk, Ehrenberg-Bass |
| **Plugin** | A manifest-declared extension with an allowlisted capability (Figma pattern) | Phase 1 build |
| **Staged / Approved** | Gateway states: `draft → staged → approved → exported` | spec §3 |
| **Trace** | One recorded chat run: `{ts, promptVersion, plugins[], slideActions, durationMs}` | spec §4 |
| **Doctor** | The full verification suite; the only authority on "does it work" | repo convention |

---

## 2. Functionality inventory — per context, per behavior

Format: **Functionality → domain object → research basis → UX principle → verification.**
Status: ✅ built (Phase 1) · 🔨 planned (phase number).

### 2.1 Studio Canvas — where the artifact is made

| # | Functionality | Domain object | Research basis | UX principle | Status / verification |
|---|---|---|---|---|---|
| C1 | Live slide preview (brand-applied) | Slide × BrandKit | Sharp/Romaniuk: distinctive assets must be visible *in context* to be judged; PostNitro "templates redraw in your identity" pattern | Recognition over recall (Nielsen #6) — judge the real thing, not a description | ✅ exists; Playwright screenshot proof |
| C2 | Slide filmstrip + reorder | Slide[] | — | Visibility of status (Nielsen #1) | ✅ exists |
| C3 | One dominant element per slide | Slide layout | F-pattern scanning (Nielsen/Pernice eye-tracking): hierarchy *is* the message | Scan-friendly hierarchy | ✅ SlideRenderer; pre-posting checklist #2 |
| C4 | Aspect-ratio selector with allowlist fallback | Slide | — | Error prevention (Nielsen #5) | ✅ Phase 1 hardening |
| C5 | Safe-zone overlay | Slide | Instagram UI occlusion is a real-world constraint | Match with the real world (Nielsen #2) | ✅ exists |
| C6 | Export button | Carousel | — | — | ✅ gated (2026-12-09, `4541bb5`): server-side 409 with `requiredState` until approved; re-export allowed for regeneration |
| C7 | Export confirmation naming "what happens next" (hand-off to content-scheduler n8n workflow) | Export event | Peak-end rule (Kahneman & Fredrickson 1993; Do, Rupert & Wolford 2003): the ending is what the operator remembers of the whole session | Designed ending | ✅ built (2026-12-09, `0d080d7`): dismissible panel naming the scheduler hand-off; export errors surface in the same slot (`97a83bc`) |
| C8 | Pre-posting checklist surface (identity, hierarchy, one choice, voice, ending, CEP) | Carousel checklist | The 6-point checklist in `research-backed-fundamentals.md` §7, each point traceable to Aaker/Keller, Sharp, Hick, V9 docs, Kahneman, Romaniuk | — | ✅ built as operator attestation (2026-12-09): all 6 required server-side before approve (409 otherwise); Radix APG-compliant checkboxes; honest scope — code enforces the attestation, it does not judge design |
| C9 | Freeform canvas layer per slide (text + image nodes edited in Konva, baked to PNG overlay) | Slide × CanvasLayerMeta (keyed by slideId, outside `slide.html`) | Direct manipulation beats recall-and-pray regeneration; Konva + react-konva MIT — the free engine under commercial Polotno; overlay PNG pulled pre-capture (`data-oc-canvas`) and sharp-composited because alpha compositing is associative | Recognition over recall (Nielsen #6) · Fitts/Hick — one toolbar, one canvas | ✅ built (2026-12-14, spec `docs/superpowers/plans/2026-12-13-canvas-layer.md`): Playwright add-text + add-image → save → reload-persistence → clear proof; full export PNG round-trip; `verify:canvas` (8th doctor) |

### 2.2 Plugin Gallery — extensions the operator can see before trusting

| # | Functionality | Domain object | Research basis | UX principle | Status / verification |
|---|---|---|---|---|---|
| P1 | Gallery cards with live brand preview *before* apply | Plugin (design kind) | Recognition over recall; PostNitro pattern — judging a preset applied to *your* brand beats reading a description | Nielsen #6 | ✅ built; Playwright-verified |
| P2 | One enable toggle per card | Plugin | Hick's Law (Hick 1952): decision time ∝ log₂(n) — one toggle per card, one card per plugin | Single choice per decision | ✅ built; verify:plugins + Playwright |
| P3 | Capability gating (marketing fragments vs design presets vs slash commands) | Capability allowlist | Figma "how we built it": narrow host API is the safety mechanism; OpenWOP RFC 0117: in-process third-party UI is a MUST NOT | Error prevention | ✅ built; error paths proven by reviewer |
| P4 | Malformed plugin → skipped with visible warning, never crashes app | Plugin | — | Error recovery (Nielsen #9) | ✅ built; corrupt-JSON test in verify:plugins |
| P5 | Deterministic merge order (sorted by plugin id) | Plugin[] | — | Predictability = trust in automation | ✅ built; two-loads-identical check |
| P6 | Preset apply → merged with live brand, activated in session | StylePreset | Von Restorff (1933)/Romaniuk: new packs must be checked against existing distinctive assets so distinctiveness doesn't erode by accident | — | ✅ apply route proven; ✅ `stylePresetId` sender built (2026-12-08, `1f612c8`+`e6af32f`) — applied preset steers generation, verified end-to-end; distinctiveness guard itself still 🔨 (follow-up candidate) |

### 2.3 Conversation — the chat that drafts the artifact

| # | Functionality | Domain object | Research basis | UX principle | Status / verification |
|---|---|---|---|---|---|
| T1 | Chat panel driving carousel creation | ChatSession → Slide[] | Brown et al. 2020 (GPT-3): the prompt *is* the conditioning context — steering is prompt engineering, not weight updates | — | ✅ exists |
| T2 | Plugin fragments injected into system prompt (enabled marketing packs) | SystemPrompt | Same basis as T1; the behavioral smoke test asserts the model *names an R-strategy* — a behavior check, not string match | — | ✅ injection proven via fake-CLI argv; ✅ model path live since 2026-12-09 (`9b8c589`, gpt-4o-mini) — R-strategy naming itself moves to the Phase 4 eval harness |
| T3 | `buildSystemPrompt()` — pure assembly: base + active prompt version + enabled fragments + knowledge chunks | SystemPrompt | Google Cloud guidance: prompt first, tune only when evals plateau; Wei et al. 2022 CoT for structured reasoning | — | ✅ built (2026-12-08, `623c872`+`b687274`): 5th param, fenced excerpts; determinism proven byte-identical across runs via fake-CLI argv capture |
| T4 | Segment-aware retrieval: dialect for the selected segment, voice rules always on | ChatSession × KnowledgeIndex | Lewis et al. 2020 (RAG): retrieved grounding yields "more specific, diverse and factual" output; Earley: retrieval runs on governed metadata, not vibes | — | ✅ partially built (2026-12-08): whole `segment-dialects.md` always-on + voice rules always on; per-segment selection deferred until a segment field exists in chat context (Phase 3+) |
| T5 | Stateless-chat limitation surfaced (rotation adjacency not enforceable) | ChatSession | Brutal fact, spec-tracked | Visibility of system status (Nielsen #1) | ✅ documented limitation; runs recorded in traces so adjacency can be audited offline |

### 2.4 Knowledge Shelf — the governed store the model reads from

| # | Functionality | Domain object | Research basis | UX principle | Status / verification |
|---|---|---|---|---|---|
| K1 | Index builder over `docs/*.md` + `content/**` → `data/knowledge-index.json` `{path, title, headings[], tags[], mtime}` | KnowledgeIndex | Van Rijsbergen 1979: retrieval runs on *description* (metadata), not location; Earley: governed taxonomy is a prerequisite, build retrieval before AI | — | ✅ built (2026-12-08, `0d9bd7a`+`4958175`): 22 entries; `verify:knowledge` catches stale mtimes AND unindexed additions; `build:knowledge` produces index from clean checkout |
| K2 | Lifecycle states + tags on every asset (segment, rotation, deprecated) | Source | Earley: retrieval cannot exclude what was never marked deprecated | — | ✅ baseline built (2026-12-08): slug + TAG_MAP tags on every entry, checked by verifier; lifecycle states on content assets remain a content/ hygiene task |
| K3 | Deterministic tag-match chunk selection (no embeddings, no services — "API key is our only investment") | Chunk | Lewis et al. 2020 pattern with a retriever simple enough to verify by reading it | — | ✅ built (2026-12-08): `selectKnowledgeChunkPaths` — always-on list, path-sorted, auditable in one screen of code |
| K4 | Knowledge context rail in editor right rail | Source[] | Nielsen #6: show the operator *which* shelf the model read from — inspectability is the anti-hallucination feature | Visibility of status | ✅ built as `KnowledgeContextRail` in chat panel (2026-12-08, `0d6ef0e`+`abaab83`); right-rail consolidation deferred to Phase 3 gateway rail |
| K5 | Customer typologies register (`docs/customer-typologies.md`) as always-on chunk | Source | NPTEL Lecture 22 (customer typologies); message posture per customer type | — | ✅ built (2026-12-13): 6-section register (price×feature mix, case anchors, classification lenses, 4 customer types → communication modes, business personalities, Apple universality boundary condition); always-on via `ALWAYS_ON` + TAG_MAP `["customer", "typology", "personas", "messaging"]`; indexed, `verify:knowledge` green |
| K6 | Customer bonding register (`docs/customer-bonding.md`) as always-on chunk | Source | NPTEL Lecture 24 (customer bonding); conversion filters + retention levers + scorecard | — | ✅ built (2026-12-13): 10-section register (purchase filtration funnel, bond formation, loyalty platforms, engagement value levers, Customer Performance Scorecard, consumer-behaviour modeling, mutual-awareness grid, neuromarketing ethics, individual vs business bonds, loyalty ladder + B2B 2×2); always-on via `ALWAYS_ON` (after customer-typologies) + TAG_MAP `["customer", "bonding", "loyalty", "retention"]`; indexed, `verify:knowledge` green |

### 2.5 Approval Gateway — staged actions as a state machine

| # | Functionality | Domain object | Research basis | UX principle | Status / verification |
|---|---|---|---|---|---|
| G1 | States `draft → staged → approved → exported`, enforced server-side (export API refuses non-approved, HTTP 409 naming the required state) | StagedAction | Ziflow/Planable pattern: approval conversation lives on the artifact; enforcement server-side because UI hiding is not a control | Error prevention | ✅ built (2026-12-09, `4541bb5`): machine in `gateway-shared.ts` (client+server single source), 409 chain proven at every wrong step |
| G2 | One primary action per state | GatewayState | Hick's Law: one obvious next action per state | Single-CTA | ✅ built (2026-12-09, `0d080d7`): rail renders exactly one primary action per state; revocation paths secondary |
| G3 | Status chip always visible in editor top bar | GatewayState | Nielsen #1: visibility of system status is the first heuristic for a reason | — | ✅ built (2026-12-09): Badge with success/info variants in the design-system layer |
| G4 | Notes attached to individual slides | Note | Ziflow/Planable: feedback on the artifact beats feedback in a chat thread | Match with real world | ✅ built (2026-12-09): per-slide + carousel-level notes, slide-validated (404 on bogus slide), newest-first thread |
| G5 | Append-only `gateway-log.jsonl` `{ts, carouselId, slideId?, from, to, actor, note?}` | GatewayEvent | Versioned feedback loops (first-principles #8): a regression must be a fact you can point at | — | ✅ built (2026-12-09): every transition + note event logged; `verify:gateway` replays legality + coherence against gateway.json |

### 2.6 Prompt Lab — versioning and tuning, gated by evals

| # | Functionality | Domain object | Research basis | UX principle | Status / verification |
|---|---|---|---|---|---|
| L1 | Version store `data/prompts/<name>.json` with `production`/`staging` labels | PromptVersion | Langfuse line of LLM-ops: prompts are versioned artifacts; Google Cloud: promote only when evals pass | — | ✅ built 2026-12-09 (`402d9a3`, `415da82`, `ede9780`) |
| L2 | Fixed eval scenario set run against staging | EvalScenario | Wei et al. 2022 + evals-first tuning; first-principles #8: claims are only as good as the last measurement | — | ✅ built 2026-12-09 (`402d9a3`, `415da82`, `ede9780`) |
| L3 | Promotion script — staging → production only on full pass | PromptVersion | Same; brutal-facts clause | Error prevention | ✅ built 2026-12-09 (`402d9a3`, `415da82`, `ede9780`) |
| L4 | Top bar shows active prompt version + last eval status | PromptVersion | Nielsen #1: the operator must know which "brain" is live | Visibility of status | ✅ built 2026-12-09 (`402d9a3`, `415da82`, `ede9780`) |

### 2.7 Observation Deck — the instrumentation that keeps everything honest

| # | Functionality | Domain object | Research basis | UX principle | Status / verification |
|---|---|---|---|---|---|
| O1 | Per-run traces appended to `data/traces/<YYYY-MM-DD>.jsonl` | Trace | Langfuse trace-storage pattern; first-principles #8 | — | ✅ traces built (2026-12-08, `f8b4c66`+`2668287`): 8-field schema, write detached from SSE close, `verify:traces` green; dashboard remains Phase 5 |
| O2 | `npm run doctor` = all verify scripts; green gates every commit | DoctorReport | Impact-backed rule itself: verification before completion, every time | — | ✅ 7/7 doctors incl. `verify:observatory` (2026-12-09, `855d1e5`); POST /api/doctor runs them on demand, no separate truth |
| O3 | Eval-status dashboard in UI | EvalReport + Trace[] | Same loop; Ebbinghaus angle: each eval cycle is spaced repetition *for the system* | — | ✅ built 2026-12-09 (`855d1e5`, `5775176`, `7130fa1`): `/observatory` — doctor runner, trace volume, last eval, TraceInspector + replay |

---

## 3. Cross-cutting UX laws → where each is enforced

| Law / finding (source) | Enforcement point |
|---|---|
| F-pattern scanning (Nielsen/Pernice) | Studio Canvas hierarchy (C3); every gallery card front-loads name + preview |
| Hick's Law (Hick 1952) | One toggle per plugin (P2); one primary action per gateway state (G2) |
| Peak-end rule (Kahneman 1993; Do et al. 2003) | Export confirmation naming next step (C7); designed ending = checklist item #5 |
| Nielsen #1 status visibility | Gateway chip (G3), prompt version (L4), trace context (O1) |
| Nielsen #6 recognition over recall | Brand preview before apply (P1); knowledge rail shows sources (K4) |
| Nielsen #5/#9 error prevention & recovery | Capability gating (P3); malformed-plugin warning (P4); 409 on unapproved export (G1) |
| Von Restorff (1933) / Romaniuk grid | Distinctiveness check before accepting new design packs (P6) |
| Spacing effect (Ebbinghaus 1885; Cepeda 2006) | Rotation strategies as domain objects; stateless-chat limitation documented (T5) |

## 4. Construction sequence (mirrors spec phasing)

1. ✅ **Phase 1 — Plugin registry** (built, reviewed, merged, pushed: `27ea3cd..0fd7fdf` on `shivaram19/open-carrusel`)
2. ✅ **Phase 2 — Knowledge Shelf + Conversation assembly** (built 2026-12-08: knowledge index + `verify:knowledge`, deterministic chunk retrieval into `buildSystemPrompt()`, traces + `verify:traces`, meta SSE event, `KnowledgeContextRail`, `stylePresetId` sender; 10 commits `0d9bd7a..abaab83`; final whole-implementation review: READY, zero Critical/Important issues)
3. ✅ **Phase 3 — Approval Gateway** (built 2026-12-09: state machine `draft→staged→approved→exported` in `gateway-shared.ts` [client+server single source], API routes, server-enforced export 409, `PrePostingChecklist` attestation gating approval, `GatewayStateChip` + `GatewayRail` + notes thread on the shadcn/ui design-system layer, append-only `gateway-log.jsonl` with `verify:gateway` replay; 4 commits `4541bb5..97a83bc`; final review: COMPLETE, zero Critical/Important; UI per user directive: existing Radix/shadcn-pattern component libraries, `@radix-ui/react-checkbox` the only new dep)
4. 🔨 Phase 4 — Prompt Lab (versions, evals, promotion)
5. 🔨 Phase 5 — Observation Deck (dashboard; iteration loop begins)

Each phase = its verify script green before the next starts. Each functionality above carries its research basis and its verification — anything that can't name both gets cut, per the standing rule.

## 5. Open items this plan tracks

**Still open:**
- ~~Model-level behavioral smoke test~~ — **resolved 2026-12-09 by the OpenAI swap** (commit `9b8c589`): the chat path now runs gpt-4o-mini via the OpenAI API with a typed tool loop; verified live (slide created by tool calls, 48 streamed token deltas, multi-turn recall via `data/chats/` session store, error path observed on an upstream 520). R-strategy naming behavior remains unobserved — that belongs to Phase 4's eval harness, no longer blocked by auth.
- Per-segment dialect selection (T4) — deferred until a segment field exists in chat context (Phase 3 gateway work is the natural home).
- `DistinctivenessGuard` (P6 follow-up) — design-pack-vs-assets collision check not yet built.
- Deferred minors carried from Phase 1: apply-route preset dedup (now more visible — every apply appends a style-preset row), toggle-failure feedback, loadError no-retry.
- Pre-existing, untouched: `page.tsx` unused `SafeZoneOverlay` import (eslint warning); `TemplateCard.tsx` unused-import warnings; `CarouselPreview.tsx` react-hooks/refs lint error; dirty `src/lib/export-slides.ts` (intentional vendored patch).
- Existing "E2E January 21-Day Challenge" carousel uses a V9-banned word — awaiting user decision.
- Deployment: none yet; file-based storage needs a serverful host.

**Resolved in Phase 2 (2026-12-08):** `stylePresetId` sender (was a Phase 1 open item) · knowledge index + deterministic retrieval · traces + meta event · KnowledgeContextRail · rotation-adjacency auditability (via traces; enforcement still impossible in stateless chat — documented limitation).

**Resolved in Phase 3 (2026-12-09):** approval state machine + enforced export · pre-posting checklist gate · gateway UI on the design-system layer · `build:knowledge` alias fix · turbopack root fix (nested-repo dev `[id]` routes 404 no more) · export-state race eliminated (`markExported` awaited before response).

**New open items from Phase 3:** `alert()` for transition 409s is the only non-design-system UI feedback (functional, crude — replace with inline rail error when touching that code next) · `page.tsx` unused `SafeZoneOverlay` import (pre-existing warning) · `/tmp` at 99% on this machine — future browser/dev-server work needs `TMPDIR` under `/home`.

**Resolved 2026-12-09 (OpenAI swap, commit `9b8c589`):** chat backend Claude CLI → OpenAI API (`ai-config`, `ai-tools`, `chat-session`) · real-time token streaming · session continuity via server-side store · `verify:chat` doctor (5th gate) · client sessionId/error parsing fix (was dropped in streaming loop) · `reorder_slides` drop-guard · `claude-path.ts` removed.

**Resolved 2026-12-13:** customer typologies knowledge round — `docs/customer-typologies.md` distilled from NPTEL Lecture 22 (price×feature mix, Samsung/Taj case anchors, classification lenses, 4 customer types → communication modes, business personalities, Apple universality boundary condition) and wired as an always-on chunk (`ALWAYS_ON` + TAG_MAP entry in `src/lib/knowledge.ts`, index rebuilt, K5 row above). **Deliberate decision:** typology awareness enters via retrieval, not a prompt-version edit — per Google Cloud "prompt first" guidance, retrieval grounding is the first lever; no prompt version was touched, so no eval re-gate was needed.

**Resolved 2026-12-13 (bonding round):** customer bonding knowledge round — `docs/customer-bonding.md` distilled from NPTEL Lecture 24 (purchase filtration funnel, bond formation, loyalty platforms, engagement value levers, Customer Performance Scorecard, consumer-behaviour modeling, mutual-awareness 4-grid, neuromarketing ethics, individual vs business bonds, loyalty ladder + B2B 2×2) and wired as an always-on chunk after the typologies entry (`ALWAYS_ON` + TAG_MAP `["customer", "bonding", "loyalty", "retention"]`, index rebuilt, K6 row above). **Same deliberate decision:** bonding mechanics enter via retrieval, not a prompt-version edit — no prompt version was touched, so no eval re-gate was needed.

**New open items from Phase 5 (2026-12-09):** replay-determinism doctor check prints ○ until a post-Phase-4 trace exists (all 19 current traces predate the version store) — activates automatically · POST /api/doctor has no in-flight guard (single-operator acceptable; double-click runs twice, last write wins) · verify:observatory count check false-reds on a corrupt jsonl line (fail-safe by design) · POST timeout SIGTERMs npm but not grandchildren (orphan window on hang — local-only impact).

**New open items from Phase 4 (2026-12-09):** eval gate is single-run stochastic on gpt-4o-mini (2/10 full passes) — promotion refused 4×, v2 stays staged; multi-run pass-rate bar is the Phase 5 statistical fix · eval/promote scripts run outside the Next process (no cross-process lock on the store — single-operator acceptable) · `getPromptStatus` exposes full prompt content over /api/prompts (local app, fine; lock down if ever hosted) · v2-staging content lives only in the runtime store (data/ is gitignored) — re-creating it needs the eval-reports evidence + the edits listed in the plan outcome.

**New open items from the OpenAI swap:** no vision (reference images are shown to the operator but not sent to the model) · streamed tool-call `id` is synthesized if OpenAI omits it (unverified against a real omission — structural check only) · concurrent same-session requests are serialized by an in-process mutex (safe for single-operator local use; a multi-process host would need a file lock) · session history (incl. tool results) never inspected by the operator — Phase 5 observation surface.

**Resolved 2026-12-14 (canvas-layer round):** per-slide freeform `CanvasLayer` — Konva + react-konva 19.2.0 (MIT, pinned exact because react-konva 19.3.x requires react ^19.3.0 while the app is on 19.2.4), `PUT/DELETE/GET /api/carousels/[id]/slides/[slideId]/canvas`, baked PNG at exact slide dims (Transformer detached pre-`toDataURL` so handles never bake in), preview overlay in `CarouselPreview` + `FullscreenPreview` (with `updatedAt` cache-buster), export compositing via the existing `data-oc-photo` sharp pattern (`data-oc-canvas` pulled pre-capture). `verify:canvas` added as the 8th doctor suite (scene↔PNG↔metadata + orphan checks). Also cleared pre-existing lint errors on touched files: `page.tsx` unused `SafeZoneOverlay` import and `CarouselPreview` render-phase ref read (now render-time compare-and-reset).

---

## 6. Granular component registry — each with its derived value

Every component below ships with three things: **what it does**, **the value that can be
derived from it** (the impact — behavioral, measured, or research-derived), and **the basis**
(the researcher/principle that predicts the impact). This is the impact-backed rule applied
at component granularity: a component that cannot state its derived value does not get built.

Legend: ✅ exists · 🔨 planned (phase).

### 6.1 Studio Canvas components

**`CarouselPreview`** (`src/components/editor/CarouselPreview.tsx`) ✅
Renders the current slide at real size with brand applied.
*Value:* the operator judges the *actual artifact*, not a description — eliminates the
apply-then-discover-mismatch loop. *Basis:* recognition over recall (Nielsen #6);
Sharp/Romaniuk — distinctive assets can only be judged in context. *Verify:* Playwright
screenshot (`.playwright-mcp/plugins-panel-final.png`).

**`SlideFilmstrip`** ✅
Thumbnails of all slides; click to select, drag to reorder.
*Value:* constant visibility of the whole artifact — no hidden slide goes unreviewed before
posting. *Basis:* Nielsen #1, visibility of system status. *Verify:* manual e2e; reorder
persists.

**`SlideRenderer`** ✅
The per-slide layout contract (one dominant element, brand styling).
*Value:* every slide inherits hierarchy discipline automatically — the F-pattern anchor is
structural, not dependent on operator taste each time. *Basis:* Nielsen/Pernice eye-tracking;
checklist item #2 (hierarchy). *Verify:* export round-trip test (wrapSlideHtml contract).

**`AspectRatioSelector`** ✅
Feed-ratio picker with allowlist fallback.
*Value:* wrong-ratio exports caught at selection time, not after design work. *Basis:*
Nielsen #5, error prevention. *Verify:* Phase 1 hardening test (invalid ratio → fallback).

**`SafeZoneOverlay`** ✅
Shows Instagram UI occlusion zones over the preview.
*Value:* CTA/text never placed where the platform chrome will cover it — removes a class of
silent post damage. *Basis:* Nielsen #2, match with the real world. *Verify:* visual overlay
present in preview.

**`CaptionPanel`** ✅
Caption/hashtag editing per carousel.
*Value:* caption (the searchable, CEP-carrying text) gets dedicated attention, not an
afterthought. *Basis:* Romaniuk — CEPs live in text as much as in visuals. *Verify:* persists
with carousel.

**`ExportButton`** ✅ → gated 🔨 (Phase 3)
*Added value at Phase 3:* refusal of non-approved carousels with HTTP 409 naming the required
state. *Value:* the export is a *claim of approval*, enforced server-side — UI hiding is not
a control. *Basis:* spec §3; verification-beats-trust (first-principles #8). *Verify:*
verify:gateway replays every transition + 409 path.

**`ExportConfirmation`** 🔨 (Phase 3) — *new*
Names what happens next: hand-off to the content-scheduler n8n workflow.
*Value:* the operator's last memory of each session is clarity, not uncertainty — the
ending of the session is what they remember of the whole tool. *Basis:* peak-end rule
(Kahneman & Fredrickson 1993; Do, Rupert & Wolford 2003). *Verify:* Playwright — confirmation
names the next step.

**`FullscreenPreview`** ✅
Immersive review mode.
*Value:* final QA at publish scale — text legibility and hierarchy bugs invisible at
thumbnail size get caught. *Basis:* Von Restorff — the review pass is where the one-off
error is most visible. *Verify:* manual e2e.

**`PrePostingChecklist`** 🔨 (Phase 3) — *new*
Renders the 6-point checklist (identity, hierarchy, one choice, voice, ending, CEP) against
the current carousel.
*Value:* every post passes the same research-derived gate, not operator memory. *Basis:*
Aaker/Keller (identity), F-pattern (hierarchy), Hick (one choice), V9 docs (voice),
peak-end (ending), Romaniuk (CEP). *Verify:* checklist state computed from carousel data;
verify:gateway asserts approved ⇒ checklist complete.

**`CanvasLayer`** (`src/components/editor/canvas/CanvasLayerEditor.tsx` + `CanvasToolbar.tsx`) ✅ (2026-12-14)
Per-slide freeform overlay (text + image nodes), edited with a Konva Stage at exact
slide dimensions, baked to PNG (`public/uploads/canvas/<slideId>.png`), with editable
scene JSON in `data/canvas-layers/<slideId>.json`; rendered above the slide and below
safe zones in previews, and sharp-composited into exports.
*Value:* direct manipulation of the final artifact — "move this line up" / "stick our
logo here" takes seconds instead of a full AI regeneration round-trip, and because the
layer lives outside `slide.html`, regenerating the slide HTML can never silently destroy
hand-placed decorations (prevented-loss channel). *Basis:* recognition over recall
(Nielsen #6); Fitts/Hick (one toolbar, one canvas); Konva + react-konva MIT choice (the
free engine under commercial Polotno). *Verify:* `verify:canvas` (8th doctor) checks
scene↔PNG↔metadata coherence + orphans; Playwright save → reload → clear e2e; export
PNG pixel check (overlay present; non-canvas slides take the unchanged code path).

### 6.2 Plugin Gallery components

**`PluginsPanel`** (`src/components/plugins/PluginsPanel.tsx`) ✅
Left-rail gallery: cards, live preview, enable toggle, apply flow, load-error state.
*Value:* one screen to discover, preview, enable, and apply every extension — no config
files, no restarts. *Basis:* Hick's Law kept at log₂(1) per decision; Nielsen #9 recovery
via load-error state. *Verify:* Playwright toggle/apply/preview proof; verify:plugins.

**`PluginCard`** (inside PluginsPanel) ✅
One card per plugin: name, kind badge, capability badges, preview iframe.
*Value:* scanning a gallery beats reading manifests — capability is visible, not remembered.
*Basis:* F-pattern scanning; Nielsen #6. *Verify:* renders for both sample packs.

**`PluginPreview`** (iframe, inside PluginsPanel) ✅
Renders a design pack against the *live* brand kit before apply.
*Value:* the apply decision is made on the rendered truth — eliminates apply-then-revert.
*Basis:* PostNitro "templates redraw in your identity" pattern; recognition over recall.
*Verify:* reviewer proved preset merges with live brand.

**`PluginToggle`** ✅
Single enable/disable switch per plugin.
*Value:* enabling a marketing pack is a one-bit decision with immediate system-prompt effect.
*Basis:* Hick 1952 — T ≈ b·log₂(n+1); at n=1 the cost is minimal. *Verify:* state persists
via `data/plugins-state.json`; corrupt-state test in verifier.

**`DistinctivenessGuard`** 🔨 (Phase 2) — *new, lib-level + UI badge*
Compares a design pack's palette/type against existing distinctive assets before/during
apply; warns on erosion.
*Value:* brand distinctiveness — the asset that compounds (System1/IPA: inconsistency
measured at £3.5bn across studied brands) — is protected *at the point of change*, not in a
quarterly audit. *Basis:* Von Restorff (1933); Romaniuk Distinctive Asset Grid; System1/IPA.
*Verify:* verify script with fixture packs (unique vs colliding palettes).

### 6.3 Conversation components

**`ChatPanel`** (`src/components/chat/ChatPanel.tsx`) ✅
The chat surface: messages, session, send.
*Value:* the whole drafting interaction is one surface — the operator thinks in outcomes
("a carousel about the 4-7-8 cycle"), not in slide mechanics. *Basis:* match with the real
world (Nielsen #2). *Verify:* full chat flow in manual e2e.

**`ChatInput`** ✅
Message box with send.
*Value:* zero-friction entry — typing is the fastest path from intent to artifact.
*Basis:* —. *Verify:* message reaches `/api/chat`.

**`ChatMessage`** ✅
Renders turns, incl. slide actions.
*Value:* the transcript is an audit trail of what the AI did — reviewable, replayable.
*Basis:* versioned feedback loops (Langfuse line). *Verify:* actions render + apply.

**`ReferenceImages`** ✅
Attach reference images to a chat turn.
*Value:* visual references ground generation in real assets (posture photos, venue shots) —
retrieval through the eye. *Basis:* Lewis et al. 2020 (grounding improves specificity).
*Verify:* upload + attach flow.

**`StylePresetSender`** 🔨 (Phase 2) — *new*
ChatPanel sends `stylePresetId` when a preset is active.
*Value:* closes the tracked gap — an applied preset actually steers generation, not just
preview. *Basis:* prompt *is* the conditioning context (Brown et al. 2020). *Verify:* chat
API receives and applies preset id (behavioral test).

**`KnowledgeContextRail`** 🔨 (Phase 2) — *new, right rail
Shows which knowledge chunks were retrieved for the current run (source path, title).
*Value:* inspectability is the anti-hallucination feature — the operator *sees the shelf the
model read from* and can fix a wrong retrieval at the source. *Basis:* Lewis et al. 2020
(retrieval is inspectable by design); Earley (governed taxonomy). *Verify:* rail lists
exactly the chunks in the assembled prompt (content assertion).

### 6.4 Knowledge Shelf components (Phase 2 — libs + minimal UI)

**`buildKnowledgeIndex()`** (`src/lib/knowledge.ts`) 🔨
Indexes `docs/*.md`, `content/` → `{path, title, headings[], tags[], mtime}`.
*Value:* findability becomes a property of description, not memory of location — new docs
are retrievable the day they're written. *Basis:* van Rijsbergen 1979; Earley pre-RAG
checklist. *Verify:* verify:knowledge — every indexed source exists, no stale mtimes.

**`selectKnowledgeChunks()`** 🔨
Deterministic tag-match selection (segment dialect always; rotation rules by context; voice
rules always).
*Value:* retrieval a human can audit by reading the code — no embedding black box, no paid
service. *Basis:* Lewis et al. 2020 pattern; hard constraint (API key only). *Verify:*
fixture queries → expected chunk sets.

**`buildSystemPrompt()`** (refactor of `src/lib/chat-system-prompt.ts`) 🔨
Pure assembly: base + active prompt version + enabled plugin fragments + selected chunks.
*Value:* the entire conditioning context is one inspectable function — debugging a bad
output means reading one file, not spelunking the request path. *Basis:* Brown et al. 2020
(the prompt is the lever); Google Cloud (prompt first). *Verify:* pure-function tests —
same inputs → byte-identical prompt.

**`TraceWriter`** 🔨
Appends `{ts, promptVersion, plugins[], slideActions, durationMs}` per run.
*Value:* every output becomes attributable to its exact inputs — regressions become facts
you can point at, and prompt tuning decisions are evidence-based. *Basis:* Langfuse
trace-storage pattern; first-principles #8. *Verify:* trace file round-trip; doctor asserts
schema.

### 6.5 Approval Gateway components (Phase 3)

**`GatewayStateChip`** 🔨 (top bar)
Always-visible state badge per carousel: draft / staged / approved / exported.
*Value:* the operator never has to ask "can I export this?" — the state is the answer.
*Basis:* Nielsen #1. *Verify:* chip matches server state after every transition.

**`StageActionButton`** 🔨
The one primary action for the current state (stage → approve → export).
*Value:* removes the "what do I do now?" question entirely — one button, always the right
one. *Basis:* Hick's Law; single-CTA research. *Verify:* only current-state action rendered.

**`SlideNotesThread`** 🔨 (right rail, per slide)
Notes attached to individual slides, threaded with actor + timestamp.
*Value:* feedback lives on the artifact it describes — no "which slide did they mean?"
round-trips. *Basis:* Ziflow/Planable conversation-on-artifact pattern. *Verify:* notes
persist + appear in gateway log.

### 6.6 Prompt Lab components (Phase 4)

**`PromptVersionBadge`** 🔨 (top bar)
Active prompt version + staging/production label + last eval status.
*Value:* the operator always knows which "brain" is live and whether it passed its last
exam. *Basis:* Nielsen #1; Langfuse versioned-artifact pattern. *Verify:* badge matches
`data/prompts/` on load.

**`EvalReportView`** 🔨
Latest eval results per scenario: pass/fail against the brand checklist.
*Value:* tuning decisions stop being taste — "staging fails CTA check on scenario 3" is a
fact, not a debate. *Basis:* Wei et al. 2022 (CoT/evals); first-principles #8. *Verify:*
eval script output renders; promote blocked on any fail.

**`PromotionFlow`** 🔨 (script-backed UI)
Staging → production, gated on full eval pass.
*Value:* production can never silently hold an unexamined prompt. *Basis:* Google Cloud
prompt-vs-tune guidance. *Verify:* promote-prompt script refuses on fail.

### 6.7 Observation Deck components (Phase 5)

**`DoctorDashboard`** 🔨
One screen: every verify script's last run (green/red), trace volume, eval trend.
*Value:* the health of the whole system is scannable in seconds — the iteration loop is
visible, so it actually happens. *Basis:* Ebbinghaus applied to systems — each short
feedback cycle flattens the next decay curve (first-principles #8). *Verify:* dashboard
values match script outputs (no separate truth).

**`TraceInspector`** 🔨
Filter traces by prompt version, plugin set, or date; replay a run's inputs.
*Value:* root-cause analysis without guessing — "what changed before quality dropped?" has
an answer. *Basis:* Langfuse trace-inspection pattern. *Verify:* replay reconstructs the
exact assembled prompt.

---

### Value derivation rule (applies to every component above)

A component's value must be derivable through one of three channels, named at build time:

1. **Behavioral** — a named principle predicts the effect (Hick → faster decisions;
   peak-end → better remembered sessions; Nielsen #1 → fewer state errors). Falsifiable:
   violation of the principle would be visible in the UI.
2. **Measured** — a number the system itself produces (traces per day, eval pass rate,
   export-409 count → how often the gateway caught an unapproved export).
3. **Prevented-loss** — a class of damage that can no longer occur (V9 word in copy →
   checklist; wrong ratio → allowlist; unapproved export → 409; distinctiveness erosion →
   guard). Counted when the guard fires.

A component that names none of these three is scope creep and gets cut.
