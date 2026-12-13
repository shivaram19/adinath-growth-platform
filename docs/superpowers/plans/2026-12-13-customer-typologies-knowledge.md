# Plan — Customer Typologies enter the Knowledge Shelf (NPTEL Lecture 22 ingestion)

Date: 2026-12-13 · Round: knowledge ingestion (docs + 2-line retrieval wiring) · Status: approved for execution

## Context

The user supplied the NPTEL "Business Development: From Start to Scale" Week-5 Lecture 22
transcript on **Customer Typologies** (instructor: IIT-Madras NPTEL series) as research
input, under the standing rule: every piece of knowledge must be research-backed, structured,
and retrievable by the chat pipeline. The platform exists to write branding/marketing
content for defined audience segments; this lecture is the audience-side complement to our
existing voice/rotation/dialect shelf: it classifies *who the customer is* and *how messaging
must differ per customer type*.

## Component Statement (why this component exists, where it must be present)

**Component:** `docs/customer-typologies.md` — distilled, structured register of customer
typologies, wired into the always-on knowledge context.

**Why present everywhere (always-on):** the chat drafts marketing for customers. A draft
that addresses a *loyal* customer the same way as a *questioning* one violates the lecture's
core claim — the four basic customer types (neutral / questioning / new / loyal) each demand
a *different communication mode* (earn genuine influence / answer every question /
encourage trial + build attachment / reward loyalty). This is the audience-side twin of the
segment dialects (which govern *vocabulary*) — typologies govern *message posture*. If the
model reads dialects but not typologies, every draft speaks one posture to all audiences.

**Conscious impact (value derivation channels):**
1. *Behavioral* — messaging matched to customer type: neutral → genuine-need framing;
   questioning → pre-answered objections; new → trial encouragement; loyal → reward/recognition.
   Falsifiable: a draft targeting a named type that ignores the type's mode is a defect.
2. *Prevented-loss* — the lecture's warning against force-fitting customers: the register
   keeps typologies as *lenses for message posture*, never as segmentation mandates
   (the Apple/Steve Jobs counter-case — universality over fragmentation — is preserved in
   the doc as the boundary condition).
3. *Measured* — `verify:knowledge` asserts the doc is indexed and fresh; traces can later
   show typology-aware drafts (Phase 5 audit surface, no new build).

**Why not raw transcript:** retrieval cost is paid on every run; the shelf stores the
*distilled register*, not lecture prose. Source attribution is kept (NPTEL Lecture 22,
Week 5, "Connecting with Customers").

## What gets built (small, deliberate)

1. **Parent repo** `docs/customer-typologies.md` — distilled register:
   - Price×Feature strategic customer mix (4 quadrants) + income-pyramid × feature-pyramid
     correspondence (with the lecture's caveat: combinations are many, not fixed).
   - Named case anchors: Samsung Galaxy S/SE/A/online tiers; Taj Ginger/Gateway/Vivanta/
     Lake Palace (with the "commensurate, not equal" labeling caveat).
   - Classification lenses: demographics (gender/age/education/income), geography
     (state/multi-state/continental/global), behavior (emotional/analytical/thoughtful/
     compulsive), culture (social/religious/nativity/ethnicity), psychographics
     (personality/attitude/interest/values).
   - **The 4 basic customer types → 4 communication modes** (the actionable core).
   - Business-customer personalities (visionary/explorer/adventurer/seeker/analyzer/
     protector) + the convergence matrix note (same-type pairings can be sub-optimal;
     protector×protector = worst; complementarity wins).
   - The universality counter-case (Apple/Jobs) as the boundary condition: typologies are
     lenses, not mandates.
2. **Nested repo** `src/lib/knowledge.ts` — add `"docs/customer-typologies.md"` to
   `ALWAYS_ON` and a TAG_MAP entry `["customer", "typology", "personas", "messaging"]`.
   No other code.
3. **Parent repo** registry `docs/ui-ux-functionality-plan.md` — record the round in §5
   and add the shelf entry row K5.
4. Rebuild `data/knowledge-index.json` via the existing `build:knowledge` script.

## Explicitly out of scope

- No UI surface (the KnowledgeContextRail already displays always-on chunks — no new
  component needed; the doc appears there automatically).
- No prompt-version change (typology awareness enters via retrieval, not via prompt edit —
  per Google Cloud "prompt first" guidance, retrieval grounding is the first lever).
- No segment-field work (per-segment selection remains deferred as tracked).

## Verification (impact-backed gate)

- `npm run verify:knowledge` — new doc indexed, no stale mtimes.
- `npm run doctor` — all 7 doctors green.
- `npx tsc --noEmit` — clean (2-line edit; delete stale `.next/dev/types/validator.ts` first
  if the known false failure appears).
- Behavioral spot check: with dev server + valid key, a chat turn asking to draft for a
  "questioning customer" produces copy that pre-answers objections (human-judged; the
  retrieval presence itself is the machine-checkable fact — assert the chunk path appears
  in the assembled prompt via the existing determinism capture or the rail).
- Playwright screenshot of the KnowledgeContextRail listing the new source (K4 inspectability
  proof).

## Assumptions

- Always-on inclusion is justified despite prompt-size cost: this is audience-core knowledge
  for a marketing tool, same class as segment-dialects.md (already always-on).
- The lecture transcript as supplied by the user is the authoritative source; no external
  re-verification needed beyond attribution (NPTEL/IIT-M course material).
