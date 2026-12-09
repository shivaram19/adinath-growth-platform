# Phase 3 — Approval Gateway Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A server-enforced approval state machine for carousels — `draft → staged → approved → exported` — with a per-slide notes thread, a research-derived pre-posting checklist gating approval, an append-only audit log, and UI that makes the state and the one right action always visible.

**Architecture:** Plain TypeScript lib (`src/lib/gateway.ts`) + JSON state (`data/gateway.json`) + append-only JSONL audit (`data/gateway-log.jsonl`), same file-based doctrine as Phases 1–2 (no new services, no new deps). Server enforcement lives in the export API (409, not UI hiding). The existing `data/staged-actions.json` PNG-staging system is surfaced read-only in the gateway rail; it is NOT the state store (its model is per-file payloads, ours is per-carousel lifecycle — conflating them would corrupt both).

**Tech Stack:** Next.js 16 (see `open-carrusel/AGENTS.md`), React 19, Tailwind v4, plain Node verify scripts.

**Spec:** `docs/superpowers/specs/2026-12-08-operator-studio-design.md` §3.
**Component registry:** `docs/ui-ux-functionality-plan.md` §6.1 (C6–C8), §6.5 (G1–G5).

---

## Component statement — what we're building, why it's present, impact (stated before any code)

| Component | Presence | Why it exists | Impact (value derived) | Research basis |
|---|---|---|---|---|
| `GatewayStateMachine` (`src/lib/gateway.ts`) | Server lib; sole authority on legal transitions | Without a single legal-transition definition, "approval" means whatever the last edit said — enforcement becomes archaeology | Every transition replayable and checkable; illegal transitions impossible by construction | Ziflow/Planable pattern (approval as artifact lifecycle); first-principles #8 (regressions must be facts) |
| Server-side export gate (409 in `export/route.ts`) | The export API itself refuses | UI hiding is not a control — any client (curl, future automation) must hit the same wall | The export IS a claim of approval, enforced everywhere | Verification-beats-trust; spec §3 |
| `GatewayLog` (`data/gateway-log.jsonl`) | Append-only, one line per event | Auditing after the fact requires that the record cannot be rewritten | "Who approved this, when, with what checklist state?" has a durable answer | Langfuse/gateway-log pattern; Nielsen #1 |
| `PrePostingChecklist` (6 items, gates staged→approved) | Gateway rail UI + stored in gateway.json | The 6 pre-posting fundamentals (identity, hierarchy, one choice, voice, ending, CEP) are research-derived but not machine-verifiable — so we make the operator attest, and enforce the attestation | Every published carousel passed the same research-backed gate, not operator memory | `research-backed-fundamentals.md` §7 (Aaker/Keller, F-pattern, Hick, V9, Kahneman, Romaniuk) |
| `GatewayStateChip` (top bar) | Editor top bar, always rendered | State must be visible without asking (Nielsen #1); ambiguity about "can I export?" costs a decision every time | Zero "what state is this in?" moments | Nielsen #1 visibility of system status |
| `StageActionButton` pattern (one primary action per state) | Gateway rail | Decision time ∝ log₂(choices) — one obvious next action per state removes the "what now?" question entirely | Faster, error-free progression through the lifecycle | Hick's Law (Hick 1952) |
| `SlideNotesThread` | Gateway rail, per-slide notes | Feedback belongs on the artifact it describes (Ziflow/Planable) — "which slide did they mean?" round-trips disappear | Review conversations resolve faster and stay attached to the work | Ziflow/Planable conversation-on-artifact |
| Export confirmation naming the next step | ExportButton success state | The ending of the session is what the operator remembers of the whole tool | The last memory of every export is clarity about what happens next | Peak-end rule (Kahneman & Fredrickson 1993) |

**Deliberate exclusions (brutal facts):**
- **Carousel-level states only.** Per-slide states (`draft→staged→approved→exported` per slide) are in the spec's vision but add a second state dimension before the first is proven. Notes are per-slide; states are per-carousel. Per-slide states are a Phase 5+ candidate once the carousel-level machine has real usage data.
- **No `actor` identity.** Internal team, high trust (spec assumption): actor is the literal `"operator"`. The day a second actor exists, this becomes a real field — the log schema already carries it.
- **The checklist is attestation, not AI verification.** We do not pretend code can judge hierarchy or ending design. What code CAN do is refuse approval without all six attestations — that is what we build.
- **`staged-actions.json` is surfaced, not repurposed.** Pending PNG actions appear read-only in the rail (spec: "surfaces the existing staged-actions"); the gateway state lives in its own `gateway.json`.

---

## File structure

| File | Responsibility | Action |
|---|---|---|
| `src/types/gateway.ts` | `GatewayState`, `GatewayNote`, `GatewayEntry`, log-line types | Create |
| `src/lib/gateway.ts` | State machine (sole authority), load/save, `transition()`, `addNote()`, log append | Create |
| `scripts/verify-gateway.mjs` | Log replay vs machine; state coherence; checklist gate; note integrity | Create |
| `src/app/api/carousels/[id]/gateway/route.ts` | GET current gateway entry | Create |
| `src/app/api/carousels/[id]/gateway/transition/route.ts` | POST legal transition (+log) | Create |
| `src/app/api/carousels/[id]/gateway/notes/route.ts` | POST per-slide note (+log) | Create |
| `src/app/api/carousels/[id]/export/route.ts` | 409 unless approved/exported; marks exported | Modify |
| `src/components/editor/GatewayStateChip.tsx` | Top-bar state badge | Create |
| `src/components/editor/GatewayRail.tsx` | Rail: status, primary action, checklist, notes | Create |
| `src/components/editor/ExportButton.tsx` | Gate disable, 409 messaging, peak-end confirmation | Modify |
| `src/app/carousel/[id]/page.tsx` | Chip + rail wiring | Modify |
| `package.json` | `verify:gateway` script | Modify |

**Verification gates for every task:** `npm run verify:gateway` + all prior verifiers (`verify:plugins`, `verify:knowledge`, `verify:traces`) green, `npx tsc --noEmit` clean (delete stale `.next/dev/types/validator.ts` first if it errors there — known pre-existing issue, never touch tsconfig), `npx eslint` clean on touched files.

**Commit convention:** nested repo `open-carrusel`, `main`, conventional prefixes. Never commit `data/` or the intentionally-dirty `src/lib/export-slides.ts`.

**Execution order (user-directed, 2026-12-09 — Pareto):** Round A combines Tasks 1+2 (state-machine lib + API routes + export gate — tightly coupled, one implementer) because the user's first preference is a WORKING UI; the fastest path to that is the backend foundation in a single pass. Round B is Task 3 (UI build + attach). Task 4 (final review + docs) unchanged. Scope is already the 20% that yields 80%: enforced lifecycle, visible state, one-action-per-state, checklist gate, export enforcement — per-slide states, actor identity, and AI verification of the checklist remain excluded as planned.

**House constraint (learned in Phase 2):** the vendored Next 16 enforces `react-hooks/set-state-in-effect` — never setState synchronously in an effect; fetch-then-setState in event handlers/async callbacks is fine.

---

## Round B component-library directive (user-directed, 2026-12-09)

Round B builds the gateway UI on the project's existing shadcn/ui-pattern layer — NOT new hand-rolled markup. Basis: shadcn/ui (Radix primitives + Tailwind, copy-own-code) is the most widely adopted React component architecture in production use, Radix implements WAI-ARIA Authoring Practices Guide patterns (the W3C accessibility standard — the "reliability/authenticity" requirement), and the own-the-code model adds zero runtime supply-chain risk. Consistency with the existing `ui/` layer is Nielsen #4 (consistency and standards).

Concrete rules for Round B:
1. **Use what exists**: `Button` (all rail actions), `Badge` (state chip), `Input` (note text), `ConfirmDialog` where a confirm is genuinely needed.
2. **Extend the system, don't bypass it**: `GatewayStateChip` is a `Badge` with two NEW cva variants added to `src/components/ui/badge.tsx` — `success` (approved) and `info` (exported) — using the same token idiom as existing variants. No one-off styled spans.
3. **Add the canonical checkbox**: install `@radix-ui/react-checkbox` (free OSS, same family as the already-installed `react-dialog`) and add `src/components/ui/checkbox.tsx` in the repo's component idiom (house header comment, `cn()`, forwardRef), adapted from the shadcn/ui checkbox source. The checklist uses this — Radix checkbox brings APG-compliant keyboard/focus behavior the native input would need hand-wiring for.
4. **Native `<select>` stays** for the note-target picker (internal tool, single small control; a Radix Select is heavier than the value it adds — Hick's law favors the simpler control here).

Reference implementation for `src/components/ui/checkbox.tsx`:

```tsx
// Portions Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - see LICENSE for original authors
// SPDX-License-Identifier: MIT
"use client";

import * as React from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={cn(
      "peer h-4 w-4 shrink-0 rounded-sm border border-border bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-accent data-[state=checked]:text-accent-foreground",
      className
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator className="flex items-center justify-center text-current">
      <Check className="h-3 w-3" />
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
));
Checkbox.displayName = CheckboxPrimitive.Root.displayName;

export { Checkbox };
```

(Adjust focus-ring/border tokens to match `globals.css` if the exact token names differ — verify against the existing `input.tsx`/`button.tsx`.)

In the GatewayRail checklist, replace the native `<input type="checkbox">` with the `Checkbox` component (controlled `checked`/`onCheckedChange`); keep everything else per the Task 3 spec. `GatewayStateChip` becomes a thin wrapper over `Badge` using the new variants.

---

### Task 1: Gateway state machine lib + verify-gateway

**Files:** Create `src/types/gateway.ts`, Create `src/lib/gateway.ts`, Create `scripts/verify-gateway.mjs`, Modify `package.json`.

- [ ] **Step 1: Write the failing verifier**

`scripts/verify-gateway.mjs`:

```js
#!/usr/bin/env node
// Verifies the approval gateway: state machine legality by log replay,
// gateway.json ↔ log coherence, checklist gate on approved/exported,
// note integrity against carousels.json.
// Exit 0 = pass, 1 = fail. Check-only: never writes.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const GATEWAY_FILE = path.join(ROOT, "data", "gateway.json");
const LOG_FILE = path.join(ROOT, "data", "gateway-log.jsonl");
const CAROUSELS_FILE = path.join(ROOT, "data", "carousels.json");

const CHECK = "✓", FAIL = "✗";
let failures = 0;
function check(ok, label, detail = "") {
  console.log(`  ${ok ? CHECK : FAIL}  ${label}${detail ? " — " + detail : ""}`);
  if (!ok) failures += 1;
}

// Duplicated textually from src/lib/gateway.ts — intentional (verify-plugins idiom)
const LEGAL = {
  draft: ["staged"],
  staged: ["approved", "draft"],
  approved: ["exported", "staged"],
  exported: [],
};
const STATES = Object.keys(LEGAL);
const CHECK_COUNT = 6;

function loadJson(file) {
  try { return JSON.parse(readFileSync(file, "utf-8")); }
  catch (e) { return { __error: e.message }; }
}

// --- gateway.json ---
const gw = existsSync(GATEWAY_FILE) ? loadJson(GATEWAY_FILE) : { carousels: {} };
check(!gw.__error, "gateway.json parses", gw.__error ?? "ok");
const carousels = loadJson(CAROUSELS_FILE);
check(!carousels.__error && Array.isArray(carousels.carousels), "carousels.json loads",
  carousels.__error ?? `${carousels.carousels?.length ?? 0} carousels`);
const carouselIds = new Set((carousels.carousels ?? []).map((c) => c.id));
const slideIds = new Set();
for (const c of carousels.carousels ?? []) for (const s of c.slides ?? []) slideIds.add(s.id);

const entries = gw.carousels && typeof gw.carousels === "object" ? gw.carousels : {};
let badState = 0, badChecks = 0, badNote = 0;
for (const [cid, e] of Object.entries(entries)) {
  if (!STATES.includes(e.state)) { badState++; continue; }
  if ((e.state === "approved" || e.state === "exported")) {
    if (!Array.isArray(e.checks) || e.checks.length !== CHECK_COUNT || !e.checks.every(Boolean)) badChecks++;
  }
  for (const n of e.notes ?? []) {
    if (n.slideId !== null && !slideIds.has(n.slideId)) badNote++;
  }
}
check(badState === 0, "all gateway states valid", badState ? `${badState} invalid` : "ok");
check(badChecks === 0, "approved/exported entries have complete checklist", badChecks ? `${badChecks} incomplete` : "ok");
check(badNote === 0, "all notes reference existing slides (or carousel-level)", badNote ? `${badNote} dangling` : "ok");

// --- log replay ---
if (!existsSync(LOG_FILE)) {
  console.log("  ○  no gateway log yet — skipping replay");
} else {
  const lines = readFileSync(LOG_FILE, "utf-8").split("\n").filter(Boolean);
  const replayed = {}; // carouselId -> state
  let illegal = 0, incoherent = 0, unparsed = 0;
  for (const line of lines) {
    let ev;
    try { ev = JSON.parse(line); } catch { unparsed++; continue; }
    if (ev.to === "note") continue; // notes don't change state
    const from = replayed[ev.carouselId] ?? "draft";
    if (!(LEGAL[from] ?? []).includes(ev.to)) { illegal++; continue; }
    if (ev.from !== from) { incoherent++; }
    replayed[ev.carouselId] = ev.to;
  }
  check(unparsed === 0, "all log lines parse", unparsed ? `${unparsed} bad` : `${lines.length} events`);
  check(illegal === 0, "all logged transitions legal per machine", illegal ? `${illegal} illegal` : "ok");
  check(incoherent === 0, "log from-states chain coherently", incoherent ? `${incoherent} gaps` : "ok");
  let mismatch = 0;
  for (const [cid, e] of Object.entries(entries)) {
    if ((replayed[cid] ?? "draft") !== e.state) mismatch++;
  }
  check(mismatch === 0, "gateway.json states match log replay", mismatch ? `${mismatch} mismatched` : "ok");
}

console.log("");
if (failures > 0) { console.log(`  ${failures} check(s) failed`); process.exit(1); }
console.log("  all gateway checks passed");
process.exit(0);
```

Add `"verify:gateway": "node scripts/verify-gateway.mjs",` to package.json (after `verify:traces`). Run it — expect PASS trivially (empty/absent gateway state: no gateway.json → `{carousels:{}}`, no log → skips). The failing-first proof for the machine comes from Step 3's fixtures.

- [ ] **Step 2: Create `src/types/gateway.ts`**

```ts
// Portions Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - see LICENSE for original authors
// SPDX-License-Identifier: MIT
export type GatewayState = "draft" | "staged" | "approved" | "exported";

export interface GatewayNote {
  id: string;
  /** null = carousel-level note */
  slideId: string | null;
  actor: string;
  text: string;
  ts: string;
}

export interface GatewayEntry {
  state: GatewayState;
  /** 6 pre-posting attestations (see research-backed-fundamentals.md §7); all true required to approve */
  checks: boolean[];
  notes: GatewayNote[];
  updatedAt: string;
}

export interface GatewayData {
  carousels: Record<string, GatewayEntry>;
}

export interface GatewayLogEvent {
  ts: string;
  carouselId: string;
  slideId: string | null;
  from: string;
  to: string;
  actor: string;
  note?: string;
}
```

- [ ] **Step 3: Create `src/lib/gateway.ts`**

```ts
// Portions Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - see LICENSE for original authors
// SPDX-License-Identifier: MIT
// Approval gateway: the sole authority on carousel lifecycle states.
// draft → staged → approved → exported (revocable one step back until exported).
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { readDataSafe, writeData } from "./data";
import type {
  GatewayData,
  GatewayEntry,
  GatewayLogEvent,
  GatewayNote,
  GatewayState,
} from "@/types/gateway";

const FILE = "gateway.json";
const LOG_FILE = "gateway-log.jsonl";
const ROOT = path.resolve(process.cwd());
const LOG_PATH = path.join(ROOT, "data", LOG_FILE);
const ACTOR = "operator"; // internal team, high trust (spec assumption)
export const CHECK_LABELS = [
  "Identity — distinctive asset (color/layout/voice) present and unaltered",
  "Hierarchy — one dominant element a scanner hits first (F-pattern)",
  "One choice — a single, obvious next action (Hick)",
  "Voice — copy passes V9 voice rules",
  "Ending — the last moment is designed (peak-end)",
  "CEP — links a category entry point Adinath owns",
] as const;

// Duplicated textually in scripts/verify-gateway.mjs — intentional.
const LEGAL: Record<GatewayState, GatewayState[]> = {
  draft: ["staged"],
  staged: ["approved", "draft"],
  approved: ["exported", "staged"],
  exported: [],
};
const EXPORTABLE: GatewayState[] = ["approved", "exported"];

export function canTransition(from: GatewayState, to: GatewayState): boolean {
  return (LEGAL[from] ?? []).includes(to);
}

export function canExport(state: GatewayState): boolean {
  return EXPORTABLE.includes(state);
}

async function load(): Promise<GatewayData> {
  return readDataSafe<GatewayData>(FILE, { carousels: {} });
}

async function save(data: GatewayData): Promise<void> {
  await writeData(FILE, data);
}

async function appendLog(event: GatewayLogEvent): Promise<void> {
  await fs.mkdir(path.dirname(LOG_PATH), { recursive: true });
  await fs.appendFile(LOG_PATH, JSON.stringify(event) + "\n");
}

export async function getGatewayEntry(carouselId: string): Promise<GatewayEntry> {
  const data = await load();
  return (
    data.carousels[carouselId] ?? {
      state: "draft",
      checks: [false, false, false, false, false, false],
      notes: [],
      updatedAt: new Date().toISOString(),
    }
  );
}

export interface TransitionResult {
  ok: boolean;
  entry?: GatewayEntry;
  error?: string;
  requiredState?: GatewayState;
}

export async function transition(
  carouselId: string,
  to: GatewayState,
  note?: string
): Promise<TransitionResult> {
  const data = await load();
  const entry = data.carousels[carouselId] ?? (await getGatewayEntry(carouselId));
  if (!canTransition(entry.state, to)) {
    return {
      ok: false,
      error: `Illegal transition: ${entry.state} → ${to}`,
      requiredState: to === "exported" ? "approved" : undefined,
    };
  }
  if (to === "approved" && !entry.checks.every(Boolean)) {
    return { ok: false, error: "Pre-posting checklist incomplete — all 6 attestations required" };
  }
  const from = entry.state;
  entry.state = to;
  entry.updatedAt = new Date().toISOString();
  data.carousels[carouselId] = entry;
  await save(data);
  await appendLog({
    ts: new Date().toISOString(),
    carouselId,
    slideId: null,
    from,
    to,
    actor: ACTOR,
    ...(note ? { note } : {}),
  });
  return { ok: true, entry };
}

/** Mark exported after a successful export call. No-op (ok) if already exported. */
export async function markExported(carouselId: string): Promise<void> {
  const data = await load();
  const entry = data.carousels[carouselId];
  if (!entry || entry.state === "exported") return;
  const from = entry.state;
  entry.state = "exported";
  entry.updatedAt = new Date().toISOString();
  await save(data);
  await appendLog({
    ts: new Date().toISOString(),
    carouselId,
    slideId: null,
    from,
    to: "exported",
    actor: ACTOR,
  });
}

export async function setChecks(
  carouselId: string,
  checks: boolean[]
): Promise<GatewayEntry> {
  const data = await load();
  const entry = data.carousels[carouselId] ?? (await getGatewayEntry(carouselId));
  entry.checks = CHECK_LABELS.map((_, i) => Boolean(checks[i]));
  entry.updatedAt = new Date().toISOString();
  data.carousels[carouselId] = entry;
  await save(data);
  return entry;
}

export async function addNote(
  carouselId: string,
  slideId: string | null,
  text: string
): Promise<GatewayNote | null> {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const data = await load();
  const entry = data.carousels[carouselId] ?? (await getGatewayEntry(carouselId));
  const note: GatewayNote = {
    id: randomUUID(),
    slideId,
    actor: ACTOR,
    text: trimmed.slice(0, 500),
    ts: new Date().toISOString(),
  };
  entry.notes.push(note);
  entry.updatedAt = new Date().toISOString();
  data.carousels[carouselId] = entry;
  await save(data);
  await appendLog({
    ts: new Date().toISOString(),
    carouselId,
    slideId,
    from: "-",
    to: "note",
    actor: ACTOR,
    note: note.text,
  });
  return note;
}
```

NOTE: verify `src/lib/data.ts` exports `readDataSafe` and `writeData` (used by `src/lib/staged-actions.ts`); if the signature differs, adapt to the house data layer and note the deviation.

- [ ] **Step 4: Fixture-based machine proof (the failing-first gate)**

Write a throwaway probe (compile via the same technique as `scripts/build-knowledge.mjs`: repo `npx tsc` to `node_modules/.cache/gateway-probe/`, run, delete) that: (a) transitions a fake id through draft→staged→approved→exported and asserts each returns ok; (b) asserts draft→approved is rejected; (c) asserts approved with incomplete checks is rejected; (d) asserts exported→staged is rejected; (e) asserts a `data/gateway-log.jsonl` was written and every line parses with the 7 log fields. THEN delete `data/gateway.json` and truncate `data/gateway-log.jsonl` to zero lines (leave the empty file? no — delete both probe artifacts: the fixtures used fake ids; but deleting the log file also removes nothing real since it didn't exist before — remove it so `verify:gateway` runs its "no gateway log yet" path). Run `npm run verify:gateway` → green (clean state).

- [ ] **Step 5: Gates + commit**

`npx tsc --noEmit` clean (delete stale `.next/dev/types/validator.ts` first if needed); `npx eslint` on the 3 new files; all four verify scripts green. Commit:

```
git add src/types/gateway.ts src/lib/gateway.ts scripts/verify-gateway.mjs package.json
git commit -m "feat(carrusel): approval gateway state machine + verify-gateway log replay"
```

---

### Task 2: Gateway API routes + export enforcement

**Files:** Create `src/app/api/carousels/[id]/gateway/route.ts`, Create `src/app/api/carousels/[id]/gateway/transition/route.ts`, Create `src/app/api/carousels/[id]/gateway/notes/route.ts`, Modify `src/app/api/carousels/[id]/export/route.ts`.

- [ ] **Step 1: GET gateway** — `src/app/api/carousels/[id]/gateway/route.ts`:

```ts
// Portions Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - see LICENSE for original authors
// SPDX-License-Identifier: MIT
import { NextResponse } from "next/server";
import { getGatewayEntry } from "@/lib/gateway";
import { canExport } from "@/lib/gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const entry = await getGatewayEntry(id);
  return NextResponse.json({ ...entry, canExport: canExport(entry.state) });
}
```

- [ ] **Step 2: POST transition** — `src/app/api/carousels/[id]/gateway/transition/route.ts`:

```ts
// Portions Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - see LICENSE for original authors
// SPDX-License-Identifier: MIT
import { NextResponse } from "next/server";
import { getGatewayEntry, setChecks, transition } from "@/lib/gateway";
import type { GatewayState } from "@/types/gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let body: { to?: GatewayState; note?: string; checks?: boolean[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const { to, note, checks } = body;
  if (!to || !["draft", "staged", "approved", "exported"].includes(to)) {
    return NextResponse.json({ error: "Invalid target state" }, { status: 400 });
  }
  // An operator ticking boxes then clicking Approve is ONE user action —
  // persist the attestation before evaluating the approval.
  if (Array.isArray(checks)) {
    await setChecks(id, checks);
  }
  const result = await transition(id, to, typeof note === "string" ? note : undefined);
  if (!result.ok) {
    const entry = await getGatewayEntry(id);
    return NextResponse.json(
      { error: result.error, currentState: entry.state },
      { status: 409 }
    );
  }
  return NextResponse.json({ entry: result.entry });
}
```

- [ ] **Step 3: POST notes** — `src/app/api/carousels/[id]/gateway/notes/route.ts`:

```ts
// Portions Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - see LICENSE for original authors
// SPDX-License-Identifier: MIT
import { NextResponse } from "next/server";
import { addNote, getGatewayEntry } from "@/lib/gateway";
import { getCarousel } from "@/lib/carousels";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let body: { slideId?: string | null; text?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const slideId = body.slideId ?? null;
  if (slideId) {
    const carousel = await getCarousel(id);
    if (!carousel || !carousel.slides.some((s) => s.id === slideId)) {
      return NextResponse.json({ error: "Slide not found in carousel" }, { status: 404 });
    }
  }
  const note = await addNote(id, slideId, typeof body.text === "string" ? body.text : "");
  if (!note) {
    return NextResponse.json({ error: "Empty note" }, { status: 400 });
  }
  const entry = await getGatewayEntry(id);
  return NextResponse.json({ note, entry }, { status: 201 });
}
```

- [ ] **Step 4: Export gating** — modify `src/app/api/carousels/[id]/export/route.ts`. After the existing "no slides" check, add:

```ts
import { canExport, markExported, getGatewayEntry } from "@/lib/gateway";
```
```ts
  const gateway = await getGatewayEntry(id);
  if (!canExport(gateway.state)) {
    return NextResponse.json(
      {
        error: `Carousel is "${gateway.state}" — export requires "approved"`,
        currentState: gateway.state,
        requiredState: "approved",
      },
      { status: 409 }
    );
  }
```

And inside the existing success path, after the ZIP `Response` is constructed (build the response object, then `void markExported(id).catch(...)` before returning — do NOT await; export must not fail because the log write stalls):

```ts
    void markExported(id).catch((e) => console.error("[export] markExported failed", e));
    return new Response(new Uint8Array(zipBuffer), { ... });
```

- [ ] **Step 5: Verify (behavioral, executed)**

Dev server + fake work: create a throwaway carousel with one slide. Assert with curl: (a) GET gateway → `state:"draft"`, `canExport:false`, 6 false checks; (b) POST export → **409** with `requiredState:"approved"` (proves the gate); (c) POST transition staged → ok; POST export → still 409; (d) set checks: there is no set-checks route in this task — checks are set client-side in Task 3. For the server proof, set checks by writing gateway.json directly? NO — verification must exercise real paths. **Decision:** add checks-setting to the transition route? Cleaner: the transition route accepts optional `checks` array and persists it via `setChecks` before evaluating the approval (an operator ticking boxes then clicking Approve is ONE user action). Amend Step 2: accept `checks?: boolean[]` in the body; if present and `Array.isArray`, call `setChecks(id, checks)` before `transition()`. Then: (d) POST transition {to:"approved", checks:[true×6]} → ok; (e) POST export → **200** ZIP; (f) GET gateway → state "exported", canExport true; (g) `data/gateway-log.jsonl` contains the full chain and every line passes the machine on replay; (h) POST transition {to:"staged"} on the exported carousel → 409 (terminal). Cleanup: delete throwaway carousel AND remove its gateway.json entry + its log lines? No — the log is append-only truth; but fixture data pollutes it. **Decision:** the test uses a real carousel created and deleted via the API (as prior tasks did); its gateway entry remains as history of a deleted carousel (harmless; verifier only checks note-slide integrity for entries present). Leave it; note in report. Run `npm run verify:gateway` → green.

- [ ] **Step 6: Gates + commit**

`npx tsc --noEmit` (stale validator.ts first), eslint on touched files, ALL FOUR verify scripts green. Commit:

```
git add src/app/api/carousels/\[id\]/gateway src/app/api/carousels/\[id\]/export/route.ts
git commit -m "feat(carrusel): gateway API routes + server-enforced export gate (409)"
```

---

### Task 3: Gateway UI — chip, rail, checklist, notes, export flow

**Files:** Create `src/components/editor/GatewayStateChip.tsx`, Create `src/components/editor/GatewayRail.tsx`, Modify `src/components/editor/ExportButton.tsx`, Modify `src/app/carousel/[id]/page.tsx`.

- [ ] **Step 1: `GatewayStateChip.tsx`** (complete file):

```tsx
// Portions Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - see LICENSE for original authors
// SPDX-License-Identifier: MIT
import type { GatewayState } from "@/types/gateway";

const STYLES: Record<GatewayState, string> = {
  draft: "bg-muted text-muted-foreground",
  staged: "bg-accent/15 text-accent",
  approved: "bg-green-500/15 text-green-600",
  exported: "bg-blue-500/15 text-blue-600",
};

export function GatewayStateChip({ state }: { state: GatewayState }) {
  return (
    <span
      className={`text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full ${STYLES[state]}`}
      title={`Gateway state: ${state}`}
    >
      {state}
    </span>
  );
}
```

- [ ] **Step 2: `GatewayRail.tsx`** (complete file). Also surfaces pending PNG staged-actions for this carousel (spec: "surfaces the existing staged-actions"), read-only:

```tsx
// Portions Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - see LICENSE for original authors
// SPDX-License-Identifier: MIT
"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CHECK_LABELS } from "@/lib/gateway";
import { GatewayStateChip } from "./GatewayStateChip";
import type { GatewayState } from "@/types/gateway";

export interface GatewayView {
  state: GatewayState;
  checks: boolean[];
  notes: {
    id: string;
    slideId: string | null;
    actor: string;
    text: string;
    ts: string;
  }[];
  canExport: boolean;
}

interface GatewayRailProps {
  carouselId: string;
  slides: { id: string; order: number }[];
  entry: GatewayView;
  pendingStagedActions: number;
  onTransition: (to: GatewayState, checks?: boolean[]) => Promise<void>;
  onAddNote: (slideId: string | null, text: string) => Promise<void>;
}

export function GatewayRail({
  slides,
  entry,
  pendingStagedActions,
  onTransition,
  onAddNote,
}: GatewayRailProps) {
  const [checks, setChecks] = useState<boolean[]>(entry.checks);
  const [noteSlide, setNoteSlide] = useState<string>("");
  const [noteText, setNoteText] = useState("");
  const [busy, setBusy] = useState(false);

  const allChecked = checks.every(Boolean);

  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  // One primary action per state (Hick). Revocation paths are secondary.
  const primaryAction = () => {
    switch (entry.state) {
      case "draft":
        return (
          <Button size="sm" className="w-full" disabled={busy}
            onClick={() => act(() => onTransition("staged"))}>
            Stage for review
          </Button>
        );
      case "staged":
        return (
          <Button size="sm" className="w-full" disabled={busy || !allChecked}
            title={allChecked ? undefined : "Complete the pre-posting checklist first"}
            onClick={() => act(() => onTransition("approved", checks))}>
            Approve
          </Button>
        );
      case "approved":
        return (
          <p className="text-xs text-muted-foreground">
            Ready to export — use the Export button in the toolbar.
          </p>
        );
      case "exported":
        return (
          <p className="text-xs text-muted-foreground">
            Exported ✓ Re-export is allowed (file regeneration).
          </p>
        );
    }
  };

  const secondaryAction = () => {
    if (entry.state === "staged") {
      return (
        <Button size="sm" variant="ghost" className="w-full" disabled={busy}
          onClick={() => act(() => onTransition("draft"))}>
          Back to draft
        </Button>
      );
    }
    if (entry.state === "approved") {
      return (
        <Button size="sm" variant="ghost" className="w-full" disabled={busy}
          onClick={() => act(() => onTransition("staged"))}>
          Revoke to staged
        </Button>
      );
    }
    return null;
  };

  return (
    <div className="w-72 border-l border-border bg-surface min-h-0 overflow-y-auto flex flex-col">
      <div className="px-4 py-3 border-b border-border flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-muted-foreground" />
        <h2 className="text-sm font-semibold">Approval</h2>
        <div className="flex-1" />
        <GatewayStateChip state={entry.state} />
      </div>

      <div className="px-4 py-3 space-y-2 border-b border-border">
        {primaryAction()}
        {secondaryAction()}
        {pendingStagedActions > 0 && (
          <p className="text-[10px] text-muted-foreground">
            {pendingStagedActions} staged PNG action(s) awaiting execution
          </p>
        )}
      </div>

      <div className="px-4 py-3 border-b border-border">
        <h3 className="text-xs font-semibold mb-2">Pre-posting checklist</h3>
        <ul className="space-y-1.5">
          {CHECK_LABELS.map((label, i) => (
            <li key={label} className="flex items-start gap-2">
              <input
                type="checkbox"
                id={`gw-check-${i}`}
                className="mt-0.5 accent-accent"
                checked={Boolean(checks[i])}
                onChange={(e) =>
                  setChecks((prev) =>
                    prev.map((v, j) => (j === i ? e.target.checked : v))
                  )
                }
              />
              <label htmlFor={`gw-check-${i}`} className="text-[11px] text-muted-foreground leading-snug">
                {label}
              </label>
            </li>
          ))}
        </ul>
      </div>

      <div className="px-4 py-3 flex-1">
        <h3 className="text-xs font-semibold mb-2">Notes</h3>
        <div className="flex gap-1.5 mb-2">
          <select
            value={noteSlide}
            onChange={(e) => setNoteSlide(e.target.value)}
            className="text-[11px] bg-background border border-border rounded px-1.5 py-1"
            aria-label="Note target"
          >
            <option value="">General</option>
            {slides.map((s) => (
              <option key={s.id} value={s.id}>
                Slide {s.order + 1}
              </option>
            ))}
          </select>
          <input
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Add a note…"
            className="flex-1 text-[11px] bg-background border border-border rounded px-2 py-1"
            onKeyDown={(e) => {
              if (e.key === "Enter" && noteText.trim()) {
                act(async () => {
                  await onAddNote(noteSlide || null, noteText);
                  setNoteText("");
                });
              }
            }}
          />
          <Button
            size="sm"
            variant="outline"
            disabled={busy || !noteText.trim()}
            onClick={() =>
              act(async () => {
                await onAddNote(noteSlide || null, noteText);
                setNoteText("");
              })
            }
          >
            Add
          </Button>
        </div>
        <ul className="space-y-2">
          {[...entry.notes].reverse().map((n) => (
            <li key={n.id} className="text-[11px] border border-border rounded p-2">
              <div className="flex justify-between text-muted-foreground text-[10px] mb-0.5">
                <span>
                  {n.slideId
                    ? `Slide ${(slides.find((s) => s.id === n.slideId)?.order ?? 0) + 1}`
                    : "General"}{" "}
                  · {n.actor}
                </span>
                <span>{new Date(n.ts).toLocaleString()}</span>
              </div>
              <p className="leading-snug">{n.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: ExportButton gating + peak-end confirmation.** Modify `src/components/editor/ExportButton.tsx`:
- New optional prop `gatewayState?: GatewayState`.
- Compute `exportAllowed = gatewayState === undefined ? true : canExport(gatewayState)` — undefined = gate not loaded yet / feature off, preserve old behavior in stories/tests where the prop isn't passed. Import `canExport` from `@/lib/gateway` (server-safe pure function — verify it has no fs import chain; it doesn't).
- Disabled condition adds `|| !exportAllowed`; `title` tooltip when blocked: `Export requires "approved" state (currently "${gatewayState}")`.
- On 409 response: parse JSON body, set an error message from `error` field (replace the current generic "Export failed" throw path for 409s specifically).
- Success path (where `setDone(true)` happens / direct-download branch): after download triggers, set a `confirmation` state and render it: a small inline panel — "Export complete ✓ — Next: hand-off to the content-scheduler workflow (Instagram publishing)." This is the designed ending (peak-end); it names what happens next, per spec §5.

- [ ] **Step 4: page wiring.** In `src/app/carousel/[id]/page.tsx`:
- Fetch gateway entry: `const [gateway, setGateway] = useState<GatewayView | null>(null);` (import the interface from `@/components/editor/GatewayRail`) loaded via `fetch(`/api/carousels/${id}/gateway`)` in an async function called from a `useEffect` on `[id]` (setState inside .then — allowed; no sync setState in effect body). Reload after every transition/note by re-calling the same loader.
- Fetch pending staged-actions count: `const [pendingStaged, setPendingStaged] = useState(0);` from `fetch("/api/staged-actions")` → filter `actions.filter(a => a.carouselId === id && a.status === "pending").length`, same load pattern. (This surfaces the existing staged-actions system read-only, per spec.)
- Render `<GatewayStateChip state={gateway?.state ?? "draft"} />` in the toolbar (near AspectRatioSelector).
- Render `<GatewayRail ... />` as the right rail: place inside the right-side column, above the toolbar/preview split — concretely: wrap the existing `{/* Right side: toolbar + preview */}` div's parent so the rail is a column shown/hidden by a new `gatewayOpen` toggle button in the toolbar (icon `ShieldCheck` from lucide), mirroring the pluginsOpen pattern.
- Pass `gatewayState={gateway?.state}` to `<ExportButton />`.

- [ ] **Step 5: Verify (behavioral, executed — Playwright-driven UI)**

With dev server + fake CLI not needed here (no chat involved; export uses the real PNG pipeline — if Playwright/Chromium export is heavy, verify the 409 path with curl and the success path with a single real export of a 1-slide carousel). Script: (1) open editor → chip shows "draft", ExportButton disabled with tooltip; (2) rail: Stage for review → chip "staged", Export still disabled; (3) tick all 6 checklist → Approve → chip "approved", Export enabled; (4) add a note on Slide 1 → appears in thread; (5) Export → ZIP downloads, chip becomes "exported", confirmation panel names the scheduler hand-off; (6) GET gateway → exported; verify:gateway green. Screenshot the rail (save to /tmp, report path, don't commit). `npx tsc --noEmit` (stale validator.ts first), eslint on touched files, ALL FOUR verify scripts green.

- [ ] **Step 6: Commit**

```
git add src/components/editor/GatewayStateChip.tsx src/components/editor/GatewayRail.tsx src/components/editor/ExportButton.tsx src/app/carousel/\[id\]/page.tsx
git commit -m "feat(carrusel): gateway UI — state chip, rail with checklist+notes, enforced export flow"
```

---

### Task 4: Final whole-implementation review + docs

- [ ] Fresh reviewer agent: read the plan + all Phase 3 commits; re-run every gate and the behavioral chain (draft→…→exported with 409 proofs at each wrong step); verify the component statement (no scope creep, exclusions held — especially: staged-actions.json untouched; no actor identity built; checklist is attestation); confirm zero dependency changes; confirm `export-slides.ts` dirty state untouched. Fix loops via `Agent(resume=...)` as in Phases 1–2.
- [ ] Parent docs update: mark C6/C7/C8/G1–G5 ✅ with evidence in `docs/ui-ux-functionality-plan.md`; add Phase 3 outcome section to this plan file; commit to parent `main`.

---

## Impact backing (per task, restated for reviewers)

| Task | Research basis | Verification |
|---|---|---|
| 1 State machine + log | Ziflow/Planable lifecycle; first-principles #8 | verify-gateway log replay: legality, coherence, checklist gate, note integrity |
| 2 API + export gate | Verification-beats-trust; Nielsen #5 error prevention | Executed curl chain: 409 at draft/staged, 200 at approved, terminal exported; log replay green |
| 3 Gateway UI | Nielsen #1 (chip), Hick (one primary action), checklist §7 (six named sources), peak-end (confirmation) | Playwright e2e chain + screenshot; all four verify scripts green |

## Assumptions (settled, not reopened)

- Carousel-level states; per-slide states explicitly deferred.
- `actor = "operator"` constant until a second human actor exists.
- Checklist = operator attestation stored server-side; approval refused without it.
- `staged-actions.json` (PNG staging) surfaced read-only in the rail; gateway state in its own `gateway.json`.
- Re-export of an exported carousel is allowed (file regeneration is legitimate); `markExported` no-ops when already exported.

---

## Phase 3 outcome (2026-12-09) — COMPLETE

**Commits** (`open-carrusel`, base `abaab83` → HEAD `97a83bc`, 4 commits, zero stray files, one new dependency `@radix-ui/react-checkbox`):
`4541bb5` state machine + API routes + enforced export gate · `ddf8215` build:knowledge alias resolution + turbopack root fix · `0d080d7` gateway UI on the design-system component layer · `97a83bc` awaited markExported + UI error surfacing + checklist value-compare sync.

**Execution shape (user-directed Pareto):** Round A combined lib+API+gate (one implementer — fastest path to working UI); Round B built the UI on the project's existing shadcn/ui-pattern layer per directive (Radix primitives = WAI-ARIA APG accessibility; own-the-code reliability; Nielsen #4 consistency). Component statement stated before code; final review confirmed zero scope creep, all 8 statement rows delivering, exclusions held.

**Verification evidence** (per-round two-stage reviews + final whole-implementation review, zero Critical/Important outstanding):
- All four verify scripts green; `tsc --noEmit` clean; eslint clean (1 pre-existing warning).
- Executed lifecycle chain: 409 at draft and staged (with `requiredState`), 409 at approve-without-checklist (the research-backed gate, server-side), 200 ZIP at approved, terminal exported, notes 201/404/400 paths, log replay legality + coherence, graceful degradation with gateway.json deleted.
- UI e2e (21/21): chip, rail toggle, one-primary-action-per-state, Radix checklist gating Approve, note thread, export confirmation naming the scheduler hand-off, forced-409 error panel with server message.
- Production `npm run build` completes; `build:knowledge` works from clean index; dev `[id]` routes respond (turbopack root pin).

**Sound deviations from plan text:** `gateway-shared.ts` extraction (Turbopack can't bundle fs into client components; single machine source preserved via re-export) · `markExported` awaited rather than fire-and-forget (eliminates UI race; failure still can't eat the export) · confirmation panel persistent rather than 3s auto-dismiss (serves peak-end better).

**Open items carried forward** (tracked in `docs/ui-ux-functionality-plan.md` §5): Phase 4 (prompt versioning + eval harness) is next · model-level behavioral smoke still blocked on Claude CLI auth · per-slide states · DistinctivenessGuard · apply-route dedup · `alert()` → inline rail error · `/tmp` full — use TMPDIR under /home for browser work.
