# Plan — Customer Bonding enters the Knowledge Shelf (NPTEL Lecture 24 ingestion)

Date: 2026-12-13 · Round: knowledge ingestion 2 (docs + 2-line retrieval wiring) · Status: approved for execution
Sibling round: `2026-12-13-customer-typologies-knowledge.md` (Lecture 22, same pattern, uncommitted at time of writing — same working tree, one combined commit after review).

## Context

User supplied NPTEL "Business Development: From Start to Scale", Week 5, Lecture 24:
**Customer Bonding** (purchase filters, bond formation, loyalty programs/platforms,
engagement value levers, customer performance scorecard, consumer-behaviour modeling,
mutual awareness 4-grid, neuromarketing ethics, individual vs business bonds, loyalty
ladder, B2B loyalty 2×2). This is the *retention and conversion-mechanics* complement to
Lecture 22's *who the customer is*. The platform's chat drafts marketing; bonding
mechanics tell the model how conversion actually happens (filters, trial, switching
costs) and what retention assets look like (tiers, milestones, mementos, scorecard).

## Component Statement

**Component:** `docs/customer-bonding.md` — distilled register of customer-bonding
mechanics, wired into the always-on knowledge context.

**Why present everywhere:** conversion and retention language in generated copy currently
rests on intuition. The lecture supplies the mechanism map: customers pass filters
(need awareness → brand awareness → openness to try → financial analysis → repeat/switch),
and bonds are built by named levers (superior experience, voice-of-customer, forums,
loyalty platforms, recognize/celebrate/memento/document/integrate/customize/diffuse).
Copy that ignores the filter sequence writes calls-to-action for stages the reader isn't
in; copy that ignores the levers writes "join us" when it should write "your first
pull-up gets a name on the wall" (milestone + memento). Same class as segment-dialects
and typologies — always-on audience/mechanics knowledge for a marketing tool.

**Conscious impact (value channels):**
1. *Behavioral* — CTAs matched to the reader's filtration stage; falsifiable: a CTA
   asking for commitment from an awareness-stage reader is a defect.
2. *Prevented-loss* — "never take loyal customers for granted" (switching is possible at
   every filter stage) keeps generated copy from pure-acquisition framing that ignores
   retention.
3. *Measured* — the lecture's Customer Performance Scorecard (% new / % lost / % repeat /
   % would-recommend / awareness / preference / positioning-clarity / quality-vs-
   competitor) is adopted as the studio's own member-health metrics definition in
   `docs/launch-kadubeesanahalli-wellness.md` §7 (operator application, tracked there).

## What gets built

1. **Parent** `docs/customer-bonding.md` — distilled register, sections:
   - Purchase filtration funnel (5 filters) + switching costs + "use experience decides
     patronage"; support the first-time decision process.
   - Bond formation: superior product/service/experience (incl. packaging quality),
     cross-departmental participation, voice of the customer, customer database, forums.
   - Loyalty platforms (Lufthansa Miles & More, Samsung Shop, Taj Inner Circle→Tata Neu,
     eN-Dhan co-brand, Apple User Groups, Amazon Prime; "even leaders run programs —
     loyalty is never self-sustaining").
   - Engagement value levers: socialize / engage / recognize (multi-tier) / celebrate
     (milestones) / batch into mementos / document / integrate / customize / diffuse
     (Britannia Homepreneur as the social-flavored example); Prahalad bottom-of-pyramid
     note (Aravind, Narayana Health).
   - Customer Performance Scorecard (the ~11 measures) + four verticals (customer, unit,
     cash-flow, brand metrics) + metric-integration/conflicting-signals rule.
   - Consumer-behaviour modeling: marketing inputs + macro factors; purchase-process
     stages; search dynamics (total→awareness→consideration→choice set); expectancy
     model; attitudes-of-self + ecosystem factors between intention and purchase;
     use-and-reuse / circular-economy mindset.
   - Mutual Awareness 4-grid (traditional / developmental / blinkered / startup plays;
     avoid blinkered, don't camp in traditional).
   - Neuromarketing: feasible methods (eye/face/physiological tracking), uses (price,
     packaging, ad improvement), and the ethics constraint (privacy, manipulation —
     use limited, hypothesis-forming, experience-improving).
   - Individual vs business bonds (transactional+emotional vs strategic+objective;
     preferred brand vs preferred partner).
   - Loyalty ladder (endorse → feedback → resist inducement → wait/pay premium →
     co-create → advocate; "loyalty is the biggest defense in recessions, biggest driver
     in growth") + B2B 2×2 (commodity buyers / over-invested / valued customers /
     valued partnership; correlation maximal at valued partnership). Air India bond
     rebuilding as the repair-is-harder-but-worth-it case.
2. **Nested** `src/lib/knowledge.ts` — add to ALWAYS_ON (after customer-typologies) +
   TAG_MAP `["customer", "bonding", "loyalty", "retention"]`.
3. **Parent** registry — K6 row in §2.4 + "Resolved 2026-12-13" §5 note (bonding round).
4. Rebuild knowledge index (must also pick up the two launch docs if not yet indexed).

## Explicitly out of scope

- No prompt-version edit (retrieval is the lever, same deliberate decision as round 1).
- No UI surface (KnowledgeContextRail shows it automatically).
- No launch-doc edits this round (operator application lands separately; avoids file
  conflicts with any parallel work).

## Verification

- `npm run verify:knowledge` green · `npm run doctor` 7/7 · `npx tsc --noEmit` clean ·
  eslint on knowledge.ts clean.
- Assembled-prompt capture (reuse round-1's `~/.cache/tmp-x/capture-prompt.mjs`):
  assert `docs/customer-bonding.md` in the 7 selected paths and present in the assembled
  prompt; byte-identical determinism check.
- Playwright screenshot of KnowledgeContextRail listing the new source (with round 1's
  doc also listed) — K4 inspectability proof, one shot for both rounds.

## Assumptions

- Always-on justified: conversion/retention mechanics are core to a marketing-content
  tool's output, same class as the Lecture-22 register.
- Transcript as supplied is authoritative; attribution kept (NPTEL Week 5, Lecture 24).
