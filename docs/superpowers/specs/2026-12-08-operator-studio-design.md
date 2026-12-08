# Operator Studio — Design (extend open-carrusel)

Date: 2026-12-08 · Status: approved for implementation
Prior research: `docs/research-backed-fundamentals.md` (incl. prior-art section)

## Context

Adinath's internal team (owner + staff) creates Instagram posts/carousels through a
chat-driven UI. The tool is `open-carrusel` (Next.js 16, React 19, Tailwind v4 — read
`node_modules/next/dist/docs/` before writing framework code, per its AGENTS.md). We are
extending it into an operator studio: plugin system, brand-knowledge injection, approval
gateway, prompt versioning/tuning.

**Hard constraint:** the only external paid input is the LLM API key. No new services, no
new paid dependencies. Everything file-based, self-hosted, coded, and verified.

**Operator profile:** internal team, high trust, small. Speed and brand consistency beat
permission gates. UX principles applied: scan-friendly hierarchy (NN/g F-pattern), one
primary action per view (Hick's law), status always visible (Nielsen #1), recognition over
recall (Nielsen #6), designed endings (peak-end rule).

## Architecture

Single Next.js app extension. Five subsystems, each file-based with a verification script.

### 1. Plugin system — one format, two payloads

Follows the Figma plugin-system pattern (manifest + narrow host API + sandbox-by-contract,
not runtime sandbox — in-house plugins only; runtime isolation is deferred until the day
third-party plugins exist, per Figma's "how we built it" writeup and OpenWOP RFC 0117).

Layout:

```
data/plugins/<id>/plugin.json     # manifest
data/plugins/<id>/...             # payload files per kind
```

Manifest schema (`plugin.json`):

```json
{
  "id": "rotation-strategies",
  "version": "1.0.0",
  "name": "Rotation strategies R1-R7",
  "kind": "marketing",            // "design" | "marketing" | "both"
  "capabilities": ["system-prompt-fragment", "slash-commands"],
  "entry": { "promptFragment": "prompt.md", "commands": "commands.json" }
}
```

- **Design payload** (`kind: design`): HTML/CSS slide partials + a style preset, registered
  into the existing templates/style-presets stores.
- **Marketing payload** (`kind: marketing`): a system-prompt fragment (markdown) +
  slash-command definitions.
- `src/lib/plugins.ts`: discovers plugins, validates manifest against a Zod-style schema
  (manual validation, no new dep), allowlists capabilities, and merges contributions in a
  deterministic order (sorted by plugin id) so behavior is testable.

UI: left-rail **Plugins panel** — gallery cards with live preview rendered in current brand
identity before applying (recognition over recall; PostNitro "templates redraw in your
identity" pattern).

### 2. Knowledge management — RAG-lite, zero services

- `src/lib/knowledge.ts`: indexes `docs/*.md` and selected `content/` sources into
  `data/knowledge-index.json` — entries `{path, title, headings[], tags[], mtime}`.
  Rebuilt on dev-server start and via `npm run verify:knowledge`.
- `buildSystemPrompt()` — one **pure** function in `src/lib/chat-system-prompt.ts`
  (refactor of the existing assembly): base prompt + active prompt version + enabled
  plugin fragments + knowledge chunks selected by deterministic tag match (e.g. segment
  dialect for the selected segment, voice rules always on).
- Brand kit remains `data/brand.json` + `data/style-presets.json` — kit as data.

### 3. Approval gateway — staged-actions as a state machine

Uses and surfaces the existing `data/staged-actions.json`.

- States per carousel and per slide: `draft → staged → approved → exported`.
- Enforced server-side: the export API refuses carousels/slides not in `approved`
  (verification, not just UI hiding).
- One primary action per state (Hick). Status chip always visible in editor top bar
  (Nielsen #1). Notes attach to individual slides (Ziflow/Planable: conversation lives on
  the artifact).
- Every transition appended to `data/gateway-log.jsonl` (`{ts, carouselId, slideId?,
  from, to, actor, note?}`).

### 4. Prompt versioning + tuning — Langfuse-lite, file-based

- `data/prompts/<name>.json`: `{versions: [{id, content, label: "production" | "staging",
  createdAt}]}`.
- Traces: every chat run appends `{ts, promptVersion, plugins[], slideActions, durationMs}`
  to `data/traces/<YYYY-MM-DD>.jsonl`.
- `scripts/eval-prompts.mjs`: fixed scenario set executes against the **staging** label via
  the chat pipeline; outputs scored against the brand checklist (distinctive asset present,
  V9 voice terms, single CTA, ending designed). Promotion to `production` happens only on
  full pass (via `scripts/promote-prompt.mjs`). Fine-tuning is explicitly out of scope
  until evals plateau (per Wei et al. 2022 / Google Cloud guidance in the research doc).

### 5. Operator UX additions

Editor layout unchanged except: left rail (plugins gallery), right rail (gateway status +
knowledge context + notes), top bar (prompt version + last eval status). Export flow ends
with a confirmation that states what happens next (peak-end: hand-off to the
content-scheduler n8n workflow).

## Verification — brutal-facts instrumentation

New scripts in `open-carrusel/scripts/`, wired into an extended `npm run doctor`:

| Script | Verifies |
|---|---|
| `verify-plugins.mjs` | Manifest schema valid; capability allowlist; merge determinism (two loads → identical merge) |
| `verify-knowledge.mjs` | Index exists, every indexed source exists, no stale mtimes |
| `verify-gateway.mjs` | All state transitions legal; export of non-approved rejected; log written |
| `eval-prompts.mjs` | Scenario set passes against staging; writes report to `data/eval-reports/` |

Traces + eval reports + gateway log = the observation layer. Iteration loop: edit
prompt/plugin → run doctor → promote on pass.

## Phasing (each phase = scripts green before next)

1. **Plugin registry** — loader, schema validation, merge, plugins panel UI; ships with
   two sample plugins (one design pack, one marketing pack).
2. **Knowledge + prompt assembly** — index builder, `buildSystemPrompt()` refactor, traces.
3. **Gateway** — state machine, UI rail, export gating, gateway log.
4. **Prompt versioning + eval harness** — version store, eval scenarios, promote script.
5. **Observation** — eval-status dashboard in the UI; iteration begins.

## Error handling

Malformed plugin manifest → plugin skipped with a visible warning in the gallery (never
crashes the app). Missing knowledge source → buildSystemPrompt proceeds without that chunk
and logs the omission; `verify:knowledge` fails loudly. Export of unapproved content →
HTTP 409 with the required state named. Prompt with no production version → falls back to
built-in default and surfaces a top-bar warning.

## Testing

No new test framework — the project convention is verification/doctor scripts, and the
root repo's `mocks/run-tests-*.js` idiom. Each phase ships its script; `npm run doctor`
runs all. Manual e2e: `npm run dev`, create a carousel via chat, stage → approve → export.

## Assumptions

- Plugins are authored in-house only (contract-level safety is sufficient).
- LLM calls stay through the existing Claude path; the eval harness calls the same
  pipeline with fixed seeds/scenarios.
- Segment selection for knowledge injection reuses existing chat context, no new state.
- `data/plugins/`, `data/prompts/`, `data/traces/`, `data/eval-reports/` are gitignored
  caches/state except the two sample plugins, which are checked in.
