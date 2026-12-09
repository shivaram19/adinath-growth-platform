# Phase 4 — Prompt Lab: versioning + eval harness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the system prompt a versioned, evald artifact: `data/prompts/base.json` holds prompt versions with `production`/`staging` labels; every chat run records the real version id; an eval harness scores a fixed scenario set against staging on the brand checklist (distinctive asset, V9 voice, single CTA, designed ending); promotion to production happens only on a full pass.

**Architecture:** All additions are plain TypeScript libs in `open-carrusel/src/lib/` + plain-Node scripts (the doctor idiom — no new dependencies). The versioned artifact is the *base* prompt content (fixed instructions: autonomous mode, design intelligence, tool usage, behavioral rules) with a `{{DYNAMIC_SECTIONS}}` marker where brand/carousel/preset/plugin/knowledge sections are injected — so the whole conditioning text is diffable per version and the dynamic assembly stays deterministic. Chat runs resolve the `production` label; evals resolve the `staging` label. With the OpenAI swap (`9b8c589`) the eval harness runs against the live model at cents per run.

**Tech Stack:** Next.js 16 (see `open-carrusel/AGENTS.md`), React 19, Tailwind v4, plain Node scripts, `async-mutex` (already a dep), zero new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-08-operator-studio-design.md` §4 (Prompt versioning + tuning — Langfuse-lite, file-based) and §5 (top bar: prompt version + last eval status).
**Component registry:** `docs/ui-ux-functionality-plan.md` §6.6 (L1–L4).
**Plan for the swap this builds on:** `docs/superpowers/plans/2026-12-09-openai-chat-swap.md` (live model path, tool loop).

---

## Component statement — what we're building, why it's present, impact (stated before any code)

Every Phase 4 component below exists for a named reason. This section is the contract;
a component that drifts from its stated reason gets reverted.

| Component | Presence (where it lives) | Why it exists | Impact (value derived) | Research basis |
|---|---|---|---|---|
| `PromptStore` (`src/lib/prompts.ts` + `data/prompts/base.json`) | Server lib, lazily seeded | A prompt change must be a *versioned diff*, not an overwrite — "quality dropped after the edit" must have an answer (which version, what changed) | Rollback = point production back at a prior version id; two prompts comparable side by side | Langfuse versioned-artifact pattern; first-principles #8 |
| `prompt-base-v1.ts` (seed content) | Seeding source for v1 | The base prompt is a living artifact with its own history; it deserves a file, not a string buried in a function | Diffs of prompt changes are real diffs | Google Cloud: prompt first, tune only when evals plateau |
| `{{DYNAMIC_SECTIONS}}` marker contract (`chat-system-prompt.ts` refactor) | Between versioned base and dynamic assembly | Keeps the versioned artifact *whole* (fixed text) while brand/carousel/preset/plugins/knowledge stay per-run dynamic | A version change never needs to know about carousel state; dynamic parts stay unit-deterministic | Brown et al. 2020 (prompt = conditioning context); determinism proven in Phase 2 |
| Real `promptVersion` in traces + meta event (chat route) | `data/traces/*.jsonl`, SSE meta | Phase 2 hoisted `PROMPT_VERSION = "builtin-default"` as a seam — Phase 4 replaces it with the resolved production version id | Every trace attributable to an exact prompt artifact; eval deltas measurable | Langfuse trace pattern |
| `eval-prompts.mjs` + `data/eval-reports/` | Plain-Node script, run on demand | Prompt tuning without evals is vibes; the brand checklist (distinctive asset, V9 terms, single CTA, designed ending) is the scoreboard | A staging prompt is *proven worse/better* before it touches production; failures are named per check, not "looks off" | Spec §4 checklist; Wei et al. 2022 / Google Cloud (eval before tune); A/B via labeled versions |
| `promote-prompt.mjs` | Plain-Node script | Promotion is the only write path from staging to production and it *runs the eval first* | Impossible to ship an unevaluated prompt to production | Spec §4: "Promotion to production happens only on full pass" |
| `verify:prompts.mjs` | 6th doctor gate | Store corruption (two productions, no marker, duplicate ids) is detected at verify time, not at chat time | Bad state caught before a run consumes it | Doctor idiom established Phases 1–3 |
| `PromptVersionBadge` + `GET /api/prompts` | Editor top bar | The operator sees which prompt conditioned the chat *and* the last eval status — invisible conditioning is unverifiable conditioning | Prompt regressions are noticed in the UI, in the session they occur | Nielsen #1 (status visible); spec §5 top bar |

**Deliberate exclusions (brutal facts):**
- **No fine-tuning.** Explicitly out of scope per spec (Wei et al. 2022 / Google Cloud: tune only when evals plateau). The eval harness is the instrument that will tell us when/if that day comes.
- **Eval loop duplication.** `callOpenAI` lives in the route module, which pulls `next/server` and isn't importable from plain Node. The eval script therefore reuses every domain lib (`prompts`, `ai-tools`, `chat-system-prompt`, `brand`, `plugins`, `knowledge`, `ai-config` — compiled via the repo's scratch-tsconfig pattern from `scripts/build-knowledge.mjs`) and duplicates only the ~40-line streaming fetch loop. Divergence risk is guarded: both paths call the same compiled libs, and `verify:prompts` asserts the store contract both consume.
- **V9 banned-word list is embedded in the eval config with a citation** to `docs/audience-vocabulary.md` (line-checked at eval time: the cited anchor must exist in the doc). Not parsed free-text from the doc — parsing governed vocabularies free-text is how numbering contradictions sneak in (Phase 2 lesson).
- **`label: null` deviation:** the spec types `label: "production" | "staging"`; we add `null` = unlabeled history (a promoted-over production version keeps its content but loses its label). Stated here so it stays deliberate.

---

## Round A — store, refactor, seed, eval, promote, verify, route wiring

### A1. `src/lib/prompt-base-v1.ts` — the seed content

The current `buildSystemPrompt` fixed text (everything before the `## AUTONOMOUS MODE` heading is dynamic; everything from `## AUTONOMOUS MODE` to the end is fixed) with these **exact edits** (removing the stale Claude-agent instructions the OpenAI swap made dead — this is the fix vehicle):

1. DELETE the entire `## API — Use curl for all operations` section (all curl blocks and the "Other endpoints" list) — tools replaced it (`9b8c589`).
2. DELETE the `### When the user gives you a URL:` item's "Use WebFetch" instruction and the whole `### When reference images are listed above:` item — no WebFetch/Read tools exist on this path (vision deferred, tracked open item).
3. KEEP autonomous-mode arc, typography, color/contrast, layout, Instagram-specific, hook optimization, caption/hashtag generation, behavioral rules — verbatim.
4. ADD at the top of the fixed text (before `## AUTONOMOUS MODE`), the tool-usage block currently in `TOOL_USAGE_SUFFIX` in `src/app/api/chat/route.ts` — it moves into the versioned artifact where it belongs.
5. INSERT the literal line `{{DYNAMIC_SECTIONS}}` where the dynamic sections (brand/carousel/preset/plugins/knowledge) used to be injected — i.e. the assembled prompt is `fixed-head` + dynamic + `fixed-tail`; v1 content = fixed-head + `{{DYNAMIC_SECTIONS}}` + fixed-tail. Concretely v1 = the tool-usage block, then `{{DYNAMIC_SECTIONS}}`, then `## AUTONOMOUS MODE` … end.
6. Replace `Plan a ${Math.min(8, MAX_SLIDES)}-slide narrative arc` with the literal `Plan an up-to-8-slide narrative arc` (template interpolation of fixed text dies with the refactor; MAX_SLIDES is still enforced by the `add_slide` tool cap).

Export: `export const PROMPT_BASE_V1 = \`…\`;` — with a header comment: "Versioned prompt artifact v1 (production seed). Base instructions for the design engine; dynamic sections injected at {{DYNAMIC_SECTIONS}}. Seeded by src/lib/prompts.ts."

### A2. `src/types/prompts.ts`

```ts
export type PromptLabel = "production" | "staging" | null;

export interface PromptVersion {
  id: string;            // short semantic id, e.g. "v1", "v2-staging"
  content: string;
  label: PromptLabel;
  createdAt: string;     // ISO
}

export interface PromptStore {
  name: string;
  versions: PromptVersion[];
}

export interface PromptStatus {
  active: PromptVersion | null;   // label === "production"
  staging: PromptVersion | null;  // label === "staging"
  lastEval: EvalReportSummary | null;
}

export interface EvalReportSummary {
  ts: string;
  passed: boolean;
  reportFile: string;    // basename in data/eval-reports/
  scenarioPasses: Record<string, boolean>;
}
```

### A3. `src/lib/prompts.ts` — store CRUD + seeding + status

Uses `writeData`/`readDataSafe` from `./data` (mutex + atomic rename already proven). File: `data/prompts/base.json`.

```ts
import { readDataSafe, writeData } from "./data";
import { readdirSync, existsSync } from "fs"; // lastEval scan
import path from "path";
import { PROMPT_BASE_V1 } from "./prompt-base-v1";
import type { PromptStore, PromptVersion, PromptLabel, PromptStatus, EvalReportSummary } from "@/types/prompts";

const FILE = "prompts/base.json";
const EVAL_DIR = path.resolve(process.cwd(), "data", "eval-reports");

export async function ensurePromptStore(): Promise<PromptStore> {
  const existing = await readDataSafe<PromptStore>(FILE, { name: "base", versions: [] });
  if (existing.versions.length > 0) return existing;
  const seeded: PromptStore = {
    name: "base",
    versions: [{ id: "v1", content: PROMPT_BASE_V1, label: "production", createdAt: new Date().toISOString() }],
  };
  await writeData(FILE, seeded);
  return seeded;
}

export async function getPromptStore(): Promise<PromptStore> {
  return ensurePromptStore();
}

export async function getVersionByLabel(label: Exclude<PromptLabel, null>): Promise<PromptVersion | null> {
  const store = await ensurePromptStore();
  return store.versions.find((v) => v.label === label) ?? null;
}

export async function addVersion(id: string, content: string, label: Exclude<PromptLabel, null>): Promise<PromptStore> {
  const store = await ensurePromptStore();
  if (store.versions.some((v) => v.id === id)) throw new Error(`Version id already exists: ${id}`);
  if (store.versions.some((v) => v.label === label)) throw new Error(`A version already holds label "${label}" — promote or unlabel it first`);
  store.versions.push({ id, content, label, createdAt: new Date().toISOString() });
  await writeData(FILE, store);
  return store;
}

export async function promoteStagingToProduction(): Promise<{ from: string; to: string }> {
  const store = await ensurePromptStore();
  const staging = store.versions.find((v) => v.label === "staging");
  if (!staging) throw new Error("No staging version to promote");
  const previous = store.versions.find((v) => v.label === "production");
  if (previous) previous.label = null;           // deviation: unlabeled history, stated in plan
  staging.label = "production";
  await writeData(FILE, store);
  return { from: staging.id, to: "production", previous: previous?.id ?? null } as never; // see note
}
```

(The return type is `{ from: string; previous: string | null }` — keep the code clean rather than the sketch above; reviewer will flag mismatches.)

`getPromptStatus()`: resolves active (production) + staging + `lastEval` by scanning `data/eval-reports/*.json`, parsing each, taking the newest by `ts`, returning the summary fields (ts, passed, reportFile, scenarioPasses).

### A4. `src/lib/chat-system-prompt.ts` — marker-contract refactor

New signature (single caller is the chat route — verified by grep):

```ts
export function buildSystemPrompt(
  baseContent: string,
  brand: BrandConfig,
  carousel?: Carousel | null,
  stylePreset?: StylePreset | null,
  pluginFragments: string[] = [],
  knowledgeChunks: KnowledgeChunk[] = []
): string {
  const dynamicSections = [
    brandSection,      // unchanged logic, minus the fixed-text wrapper
    carouselSection,   // unchanged; DELETE the "use Read to view these" line
    presetSection,     // unchanged
    pluginSection,     // unchanged
    knowledgeSection,  // unchanged
  ].filter(Boolean).join("\n\n");
  if (!baseContent.includes("{{DYNAMIC_SECTIONS}}")) {
    throw new Error("Prompt base content missing {{DYNAMIC_SECTIONS}} marker");
  }
  return baseContent.replace("{{DYNAMIC_SECTIONS}}", dynamicSections);
}
```

The fixed head (`You are the autonomous AI design engine…`) moves into `PROMPT_BASE_V1` (it is the first line of the fixed content). The reference-images line inside `carouselSection` changes from `(use Read to view these)` to nothing — deferred-vision honesty: the section lists reference image names only.

### A5. Chat route wiring (`src/app/api/chat/route.ts`)

- DELETE `const PROMPT_VERSION = "builtin-default";` and the `TOOL_USAGE_SUFFIX` const (moved into v1).
- Before building the prompt: `const promptStore = await ensurePromptStore(); const activeVersion = promptStore.versions.find(v => v.label === "production");` (non-null because ensurePromptStore seeds v1).
- `const systemPrompt = buildSystemPrompt(activeVersion.content, brand, carousel, stylePreset, pluginFragments, knowledgeChunks);`
- `runMeta.promptVersion = activeVersion.id;` and the trace's `promptVersion: activeVersion.id`. Type: string still — no trace schema change.
- Add `name: "carrusel-chat"` equivalent? Not needed — that was CLI args.

### A6. `scripts/eval-prompts.mjs` — the harness

Compile-first pattern (copy from `scripts/build-knowledge.mjs`): scratch `tsconfig` with `baseUrl: <root>/src`, `paths: {"@/*": ["*"]}`, outDir `node_modules/.cache/eval-prompts`, then dynamic-import the compiled libs.

Structure:

```js
const SCENARIOS = [
  { name: "hook-arc", message: "Create a 3-slide carousel for freelancers about why morning routines beat late-night hustle. Dark teal brand, bold hooks." },
  { name: "caption-cta", message: "Write an Instagram caption and exactly 5 hashtags for this carousel, then save them." },
  { name: "v9-voice", message: "Add one slide about building consistent habits without hype words." },
];

const BANNED = [
  // docs/audience-vocabulary.md — V9 banned list; each entry cites the doc line at runtime
  { term: "<term1>" }, // filled from the doc at implementation time; anchor check: doc contains the term under the V9 heading
];

const CHECKS = {
  "distinctive-asset": (ctx) => ctx.slides.some(s => s.html.includes(BRAND_PRIMARY) || s.html.includes(LOGO_PATH)),
  "v9-terms": (ctx) => !BANNED.some(b => ctx.allText.toLowerCase().includes(b.term.toLowerCase())),
  "single-cta": (ctx) => ctx.lastSlide ? countCtas(ctx.lastSlide.html) === 1 : false,
  "designed-ending": (ctx) => ctx.lastSlide ? ctx.lastSlide.html.length > 200 : false,
};
```

(`countCtas` matches /follow|save|share|comment|dm me|link in bio/gi on the last slide; BRAND_PRIMARY/LOGO_PATH loaded from compiled `getBrand()`.)

Run per scenario:
1. Create scratch carousel: `createCarousel("EVAL-SCRATCH-<scenario>", "4:5")` — name prefix makes accidents visible.
2. Minimal streaming tool loop (max 4 iterations, `max_tokens: 2000`, model from `ai-config`), system prompt = `buildSystemPrompt(staging.content, brand, scratchCarousel, null, enabledPluginFragments, knowledgeChunks)` — same assembly as the route, staging label.
3. Collect slides via `getCarousel(scratch.id)` after each iteration; gather `allText` = all slide HTML + caption.
4. Score the 4 checks; record `{scenario, checks: {name: bool}, passed}`.
5. `finally`: `deleteCarousel(scratch.id)` + `deleteSession(evalSessionId)`.

Report: `data/eval-reports/<YYYYMMDD-HHmmss>.json`:
```json
{ "ts", "model", "promptVersion": "<staging id>", "scenarios": [{name, passed, checks}], "passed": <all true> }
```

Exit codes: `0` when a staging version exists and all scenarios pass; `0` with "no staging version — nothing to evaluate" when none (promote script treats this as refusal, not success — it checks for a staging label first); `1` on any check failure (listing failed scenario + check names). `--scenario <name>` runs one scenario (debugging aid).

### A7. `scripts/promote-prompt.mjs`

1. Load store; if no staging version → exit 1 "nothing to promote".
2. Spawn `node scripts/eval-prompts.mjs`; non-zero exit → exit 1 with "eval failed — promotion blocked".
3. On eval pass: call compiled `promoteStagingToProduction()`; print `promoted <stagingId> → production (previous: <oldId>|none)`.
4. Exit 0.

### A8. `scripts/verify-prompts.mjs` — the 6th doctor + package.json wiring

Checks (doctor idiom: CHECK/FAIL, exit 0/1, no early exit unless nothing to check):
- store file exists and parses (auto-seed if missing, like knowledge: call ensurePromptStore via compiled lib — reuse the compile pattern).
- `versions.length >= 1`; exactly one `label === "production"`; at most one `staging`; ids unique.
- production content contains `{{DYNAMIC_SECTIONS}}` and all 6 tool names (`get_carousel` … `set_carousel_meta`).
- production content contains NO stale-agent markers: `"curl -s -X POST"`, `WebFetch`, `Use Read to view` — regression guard for the v1 edits.
- if a staging label exists: its content also carries the marker and differs from production (a staging copy of production is legal but reported).
- banned-term anchor check: each term in the eval config's BANNED list appears in `docs/audience-vocabulary.md` (path relative to parent repo) — citation integrity.

package.json scripts: `"verify:prompts": "node scripts/verify-prompts.mjs"`, `"eval:prompts": "node scripts/eval-prompts.mjs"`, `"promote:prompt": "node scripts/promote-prompt.mjs"`.

### Round A verification gate

`verify:plugins`, `verify:knowledge`, `verify:traces`, `verify:gateway`, `verify:chat`, `verify:prompts` all green; `npx tsc --noEmit`; `npx eslint` on touched files. Then a REAL eval run: add a staging version (script or one-off node call: duplicate v1 content as `v1-staging`), run `npm run eval:prompts` — expect all scenarios pass against the live model; then `npm run promote:prompt` and confirm the label swap; leave the store with v1 production (promote what the eval proved). Remove the scratch staging afterward if it duplicates production — state it in the completion report.

## Round B — operator visibility (top bar badge)

### B1. `GET /api/prompts` (`src/app/api/prompts/route.ts`)

Returns `getPromptStatus()`: `{active: {id, label}, staging: {id} | null, lastEval: {ts, passed, reportFile, scenarioPasses} | null}`.

### B2. `src/components/prompts/PromptVersionBadge.tsx`

Design-system layer only: existing `Badge` component; `success` variant when last eval passed, `destructive` when failed, default when no eval yet. Content: `prompt {active.id}` + eval dot; title attr carries last-eval detail (ts + per-scenario passes). Fetches `/api/prompts` on mount and after chat stream ends (the existing `onStreamEnd` on the editor page is the re-fetch trigger — wire via a prop or a custom event; simplest: the page passes an `evalCheckNonce` that increments on stream end; badge re-fetches on nonce change — uses the render-time compare pattern, never setState-in-effect).

### B3. Page wiring

Editor page top bar (where the gateway chip lives): `<PromptVersionBadge nonce={streamEndCount} />`. Keep it a badge — no new panels (Pareto).

### Round B verification gate

Same six doctors + tsc + eslint; visual check via dev server: badge shows `prompt v1`, eval status reflects the Round A real eval; after `eval:prompts` failure (temporarily corrupt a staging check? No — instead run eval with no staging and confirm badge shows "no eval" state) — keep it honest: verify all three badge states by manipulating the eval-reports dir in dev only, then restore.

## Final review

Fresh reviewer subagent over the whole Phase 4 diff against this plan (spec compliance + quality), fixes via resume, re-review. Then: registry §6.6 L1–L4 → ✅, §5 open items updated, plan outcome section, parent commit + push, nested commit + push.

## Assumptions

- `label: null` for promoted-over versions (deviation from spec union, stated above).
- Eval runs cost: 3 scenarios × ≤4 iterations × ≤2000 tokens on gpt-4o-mini ≈ well under $0.01/run — acceptable under "API key is our only investment".
- The eval harness writes and deletes scratch carousels in `data/carousels.json`; the `EVAL-SCRATCH-` name prefix plus finally-cleanup makes accidents visible and recoverable.
- v1-staging used for the Round A live eval is removed after promotion (or kept unlabeled); the completion report states which.

## Outcome (2026-12-09, commits `402d9a3` Round A · `415da82` Round B · `ede9780` fixes)

All components built as stated; 6/6 doctors + tsc + eslint green throughout; three review stages (Round A spec+quality, Round B spec+quality, final whole-phase) with all findings fixed, including two post-commit catches (uncommitted version-match hunk; dead caption-route instruction in v1 seed, now a doctor-guarded stale marker).

Live-model evidence collected (the phase's real deliverable — the loop, run for real):
- v9-terms failures traced to v1's own arc language seeding banned words ("Summary or transformation") → fixed in v2; explicit banned register embedded in the caption rule after reference-based reminders proved too weak for mini; embedded list tied to the governed doc by a verify:prompts drift guard (caught the orchestrator's own hand-typed list drift: 5 invented terms, 4 missing).
- single-cta failures across scenario shapes → two check-level corrections with stated applicability rationale (arc scenarios only; CTA_RE extended — "Join us" was a real CTA the regex missed) and an 8-iteration cap raise (harness had diverged from production's 8).
- Production temperature 0.7 → 0.4 in route AND eval (mirrored, reviewed): brand gates fail on sampling variance; instruction compliance beats novelty variance for a governed design engine.
- **Brutal fact (documented)**: gpt-4o-mini passes the full brand gate ~2/10 single-shot runs at any tested temperature. The gate correctly REFUSED promotion 4 consecutive times; v2 remains STAGED, v1 remains production. Promotion law ("only on full pass") held under live pressure.
- Open items handed to Phase 5: single-run eval is a stochastic gate (multi-run pass-rate threshold, e.g. ≥80% over 5 runs, is the statistically sound promotion bar); promotion-gate flakiness is itself a tracked fact; eval reports + traces now version-attributed so pass-rate per prompt version is computable.
