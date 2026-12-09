# Phase 5 — Observation Deck: dashboard + trace inspector Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The iteration loop becomes visible: one screen (`/observatory`) showing every verify script's last run (green/red), trace volume, and eval trend (DoctorDashboard); plus trace filtering by prompt version / plugin / date with run-input replay (TraceInspector). Spec §"Phasing" item 5: "Observation — eval-status dashboard in the UI; iteration begins."

**Architecture:** All data sources already exist and are file-based: `data/traces/<date>.jsonl` (8-field + iterations/failed), `data/eval-reports/*.json`, and the six `verify:*` scripts. The dashboard's law is "dashboard values match script outputs (no separate truth)" — so the doctor runner literally executes the scripts as a child process on operator demand and caches the result to `data/doctor-report.json` (gitignored runtime state); GET returns the cache. No new dependencies; design-system UI layer only (Badge, Button, cn); one new page at `/observatory` linked from the editor top bar.

**Tech Stack:** Next.js 16, React 19, Tailwind v4, plain Node scripts, zero new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-08-operator-studio-design.md` (phasing item 5; "Traces + eval reports + gateway log = the observation layer").
**Component registry:** `docs/ui-ux-functionality-plan.md` §6.7 (DoctorDashboard, TraceInspector), O2/O3 rows.

---

## Component statement — what we're building, why it's present, impact (stated before any code)

| Component | Presence (where it lives) | Why it exists | Impact (value derived) | Research basis |
|---|---|---|---|---|
| `src/lib/observatory.ts` — trace reading, eval-summary, doctor-report read/write | Server lib | One typed seam between the file-based stores and the API layer; no API route parses jsonl itself | Filters/facets are unit-testable via `verify:observatory` | Langfuse trace-inspection pattern |
| `POST /api/doctor` — runs all six verify scripts sequentially as child processes, writes `data/doctor-report.json`; `GET` returns cache | On-demand only (button, not auto-poll) | "No separate truth": green/red on screen IS the scripts' exit codes, not a parallel implementation | A red dashboard is actionable — the failing script's tail output is included | Impact-backed rule itself (verification before completion); O2 |
| `GET /api/traces` — filters (`promptVersion`, `plugin`, `date`), facets, capped rows (500 most recent) | Observatory page | "What changed before quality dropped?" must be answerable without grep | Root-cause analysis in seconds; per-version pass-rate becomes computable (Phase 4 open item) | Langfuse; first-principles #8 |
| `GET /api/traces/replay` — for one trace row: the exact production prompt version content + enabled plugin fragments + knowledge chunks it consumed | Observatory page | A trace that names its inputs but can't show them is half a trace; replay closes the loop | Regression attribution: diff replay outputs across versions | O3 registry basis |
| `/observatory` page — DoctorDashboard (doctor report + trace volume + eval trend) + TraceInspector (filters + rows + replay panel) | New route, linked from editor top bar | The iteration loop only happens if it's *visible*; a dashboard behind a CLI command is invisible at decision time | Scannable system health in seconds — Ebbinghaus applied to systems: short feedback cycles flatten decay curves | Ebbinghaus/first-principles #8 (registry §6.7) |
| `scripts/verify-observatory.mjs` — 7th doctor | Doctor suite | The observation layer itself is impact-backed: API shape, replay determinism (same trace → byte-identical replay twice), doctor-cache integrity | Observatory bugs caught before the operator trusts a lying dashboard | Doctor idiom Phases 1–4 |
| `npm run doctor` — runs all six verifies in sequence | package.json | Spec §Testing: "Manual e2e… `npm run doctor` runs all" — the alias the spec already names | One word answers "is the system healthy?" | Spec |

**Deliberate exclusions (brutal facts):**
- **No auto-polling / no websockets.** On-demand button only; the operator's decision point is deliberate. (Cost/complexity for zero decision value.)
- **Replay is static reconstruction.** The trace names version/plugins/knowledge but not the carousel's slide state at run time; replay reconstructs the deterministic conditioning inputs (version content, plugin fragments, knowledge excerpts), not the transient carousel section. Stated on the replay panel so the badge never overclaims.
- **verify:chat's live API call runs inside POST /api/doctor** (it's one of the six — no separate truth means no exemptions). Offline → that row is red with the output tail; honest.
- TraceInspector caps at 500 most recent rows; deeper archaeology is `grep` (documented on the page).

## Round A — backend

- [ ] **A1.** `src/lib/observatory.ts`: `readTraces(filter, cap)` (scan `data/traces/*.jsonl`, newest files first, parse lines defensively, filter by promptVersion exact / plugin membership / date prefix, return `{rows, facets: {promptVersions, plugins, dates, total}}`); `readEvalTrend()` (parse `data/eval-reports/*.json`, return newest-first `{ts, promptVersion, passed, scenarioPasses, reportFile}`, cap 20); `readDoctorReport()` / `writeDoctorReport()` (typed cache at `data/doctor-report.json`); `replayTrace(row)` (resolve version content by id via prompts lib — including unlabeled versions — + plugin fragments by id via plugins lib + knowledge chunks by path via knowledge lib; return `{systemPrompt, inputs: {promptVersion, plugins, knowledge}}` using the SAME `buildSystemPrompt` the route uses, with brand from `getBrand()`, carousel null, preset null — and a `note` field stating the carousel-section limitation).
- [ ] **A2.** `src/app/api/doctor/route.ts`: `GET` → cached report (404-shaped JSON `{ran:false}` when absent); `POST` → runs the six scripts sequentially via child_process `execFile("npm", ["run", script])`, 120s timeout each, captures exit code + last ~20 lines of combined output, writes cache `{ts, runs: [{script, ok, durationMs, tail}], allOk}`, returns it. `runtime = "nodejs"`, `dynamic = "force-dynamic"`, `maxDuration = 300`.
- [ ] **A3.** `src/app/api/traces/route.ts`: `GET` with searchParams `promptVersion`, `plugin`, `date` → `readTraces`. force-dynamic.
- [ ] **A4.** `src/app/api/traces/replay/route.ts`: `GET` with `file` + `ts` (locate the row, then `replayTrace`). 404 if row not found. force-dynamic.
- [ ] **A5.** `scripts/verify-observatory.mjs` + package.json `verify:observatory` and `doctor` (`npm run verify:plugins && npm run verify:knowledge && npm run verify:traces && npm run verify:gateway && npm run verify:chat && npm run verify:prompts`). Doctor checks: observatory lib compiles; `readTraces({})` on real data returns rows matching a direct grep count (no separate truth); replay determinism — same row replayed twice → byte-identical `systemPrompt`; eval-trend entries parse; doctor-cache write/read roundtrip in a temp file. Doctor idiom (✓/✗, exit 0/1).
- [ ] **A gate:** all 7 doctors + tsc + eslint green.

## Round B — UI

- [ ] **B1.** `src/app/observatory/page.tsx` ("use client"): header ("Observatory — system health"), link back to the carousel editor. DoctorDashboard card: "Run doctor" Button (existing ui/button) → POST /api/doctor, spinner state, then per-script rows (Badge success/destructive + name + duration + collapsible `<details>` tail). Cache state on load via GET. Trace volume (total rows, rows today) + eval trend list (Badge per report pass/fail + version + ts). TraceInspector card: filter selects (facet values from /api/traces) + table of rows (ts, version Badge, plugins count, slides before→after, duration, iterations, failed) + "Replay" per row → panel showing inputs list + the reconstructed system prompt in a `<pre>` (max-h + scroll) with the static-reconstruction note.
- [ ] **B2.** Editor top bar: small `Activity` icon button (lucide `Activity`, same button style as the Approval toggle) linking to `/observatory` (Next `<Link>`).
- [ ] **B gate:** 7 doctors + tsc + eslint green; dev-server smoke: `/observatory` renders with real data; POST /api/doctor returns a full report (may take ~10s).

## Final review

Fresh reviewer over the whole phase diff (spec + quality), fixes via resume, re-review, then: registry §6.7 + O3 → ✅, §5 open items, plan outcome, parent commit+push, nested commit+push.

## Assumptions

- POST /api/doctor is operator-on-demand; its ~10s latency (incl. one live API call from verify:chat) is acceptable per "API key is our only investment" (one models-list call).
- `/observatory` is local-app UI: no auth, like the rest of the app.
- Trace rows before the OpenAI swap (Claude era) lack `iterations`/`failed` — render as "—" (defensive optional fields, already typed optional in traces.ts).

## Outcome (2026-12-09, commits `855d1e5` Round A · `5775176` Round B · `7130fa1` fixes)

All components built as stated; 7/7 doctors + tsc + eslint green through every round; three review stages (Round A spec+quality, Round B spec+quality, final whole-phase → SHIP) with all findings fixed — including two majors (verify-observatory destroying a live cached doctor report; plugin-discovery duplication removed via shared `discoverAllPlugins` export) and post-final-review minors (doctor error state now keeps the last green report in view; today-count label honest about the 500-row cap).

Live facts collected: `/observatory` renders against real data (19 traces, 12 eval reports); replay 200-path proven with a synthetic resolvable row (all real traces predate the version store → 404 by design, disclosed); doctor POST path verified structurally (operator runs it on demand — it makes one live API call via verify:chat). The no-separate-truth law holds: dashboard green/red IS the seven scripts' exit codes.

Spec phasing item 5 ("Observation — iteration begins") is now the live state of the system: plugin → knowledge → gateway → prompt-lab → observation all built, all gated, all pushed.
