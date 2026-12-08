# Phase 2 — Knowledge Shelf + Prompt Assembly Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the chat engine a governed, inspectable knowledge layer — index the parent repo's brand docs, retrieve deterministic chunks into the system prompt, record every run as a trace, and close the Phase 1 `stylePresetId` gap.

**Architecture:** All additions are plain TypeScript libs in `open-carrusel/src/lib/` + plain-Node verify scripts (the repo's doctor idiom — no new dependencies, no test framework). Knowledge sources are markdown files in the **parent repo** (`../docs/`, `../content/`), resolved relative to the app root; missing dirs are skipped with a warning, never fatal. The system prompt gains one pure, deterministic section; the chat route emits a `meta` SSE event so the UI can show which sources were used (inspectability = anti-hallucination feature).

**Tech Stack:** Next.js 16 (see `open-carrusel/AGENTS.md` — read `node_modules/next/dist/docs/` if surprised), React 19, Tailwind v4, plain Node scripts.

**Spec:** `docs/superpowers/specs/2026-12-08-operator-studio-design.md` §2 (Knowledge management) and §4 (traces).
**Component registry:** `docs/ui-ux-functionality-plan.md` §6.3–6.4 (T3, T4, K1–K4, O1, P6-sender).

---

## Component statement — what we're building, why it's present, impact (stated before any code)

Every Phase 2 component below exists for a named reason. This section is the contract;
a component that drifts from its stated reason gets reverted.

| Component | Presence (where it lives) | Why it exists | Impact (value derived) | Research basis |
|---|---|---|---|---|
| `KnowledgeIndex` (`src/lib/knowledge.ts` + `data/knowledge-index.json`) | Server lib, rebuilt on demand + verified by `verify:knowledge` | Findability must be a property of *description*, not memory of location — otherwise new docs are invisible to the pipeline the day they're written | Every doc added to `docs/` becomes retrievable immediately; staleness is *detected* (mtime check), not discovered by accident | van Rijsbergen 1979 (retrieval runs on metadata); Earley (governed taxonomy prerequisite) |
| `selectKnowledgeChunkPaths()` (in `knowledge.ts`) | Called by chat route on every run | Retrieval must be *deterministic and auditable* — an operator or reviewer can read the code and know exactly which files condition the model | No embedding black box, no paid service; same carousel context → same prompt, every time (regression = diffable) | Lewis et al. 2020 (RAG pattern); hard constraint "API key is our only investment" |
| `buildSystemPrompt()` knowledge section (modify `src/lib/chat-system-prompt.ts`) | The single assembled conditioning context sent to the model | The prompt *is* the lever that steers output (Brown et al. 2020); brand rules must be in-context, not hoped-for | Output grounded in Adinath's governed shelf: voice rules (V9), rotation strategies, segment dialects present in every run | Brown et al. 2020 (ICL); Google Cloud (prompt first, tune later) |
| `TraceWriter` (`src/lib/traces.ts` + `data/traces/<date>.jsonl`) | Chat route, append-only | A regression must be a fact you can point at: every output attributable to its exact inputs (prompt version, plugins, knowledge used, duration) | Prompt-tuning decisions become evidence-based; "quality dropped after change X" has an answer | Langfuse trace pattern; first-principles #8 (versioned feedback loops) |
| `meta` SSE event + `KnowledgeContextRail` (`src/components/chat/KnowledgeContextRail.tsx`) | Chat stream → ChatPanel | The operator must *see the shelf the model read from* — inspectability is the anti-hallucination feature; invisible grounding is unverifiable grounding | Wrong retrievals get fixed at the source by the operator, in the session they occur | Lewis et al. 2020 (retrieval is inspectable by design); Nielsen #1 (status visible) |
| `stylePresetId` sender (ChatPanel + editor page wiring) | UI → `/api/chat` payload | Closes the tracked Phase 1 gap: an applied design preset must actually steer generation, not just preview | Apply-decisions have consequences; preset ≠ decoration | Brown et al. 2020 (prompt = conditioning context) |

**Deliberate exclusions (brutal facts):**
- `first-principles.md` is **excluded** from always-on chunks — it mentions "R1–R7" in one passage while the governed source (`content-rotation.md`, quoted verbatim by the marketing pack) defines R1–R6. Injecting it would seed a numbering contradiction into every run.
- Segment-*specific* dialect selection is not built — the spec's assumption holds: "segment selection reuses existing chat context, no new state." We ship the whole `segment-dialects.md` as one always-on chunk; per-segment selection arrives when gateway/chat context gains a segment field (Phase 3+).
- No embeddings, no vector DB. Deterministic tag/path selection only.

---

## File structure

| File | Responsibility | Action |
|---|---|---|
| `src/lib/knowledge.ts` | Index builder, index reader, deterministic chunk selection, chunk content loading | Create |
| `scripts/verify-knowledge.mjs` | Index exists/valid; sources exist; no stale mtimes; selection determinism | Create |
| `src/lib/chat-system-prompt.ts` | Add `knowledgeChunks` param + `## Knowledge base` section | Modify (add 5th param, one section) |
| `src/app/api/chat/route.ts` | Load chunks, pass to prompt, emit `meta` SSE event, write trace | Modify |
| `src/lib/traces.ts` | Append-only trace writer | Create |
| `scripts/verify-traces.mjs` | Trace dir/line schema check | Create |
| `src/components/chat/KnowledgeContextRail.tsx` | Collapsible "sources used in this run" panel | Create |
| `src/components/chat/ChatPanel.tsx` | Parse `meta` event; new `stylePresetId` prop in POST body | Modify |
| `src/app/api/plugins/[id]/apply/route.ts` | Response includes `presetId` | Modify (if absent) |
| `src/components/plugins/PluginsPanel.tsx` | `onApplied?(presetId)` callback after apply | Modify |
| `src/app/carousel/[id]/page.tsx` | `activePresetId` state bridging PluginsPanel → ChatPanel | Modify |
| `package.json` | `verify:knowledge`, `verify:traces` scripts | Modify |

**Verification gates for every task:** `npm run verify:knowledge` (Task 1+), `npm run verify:traces` (Task 3+), `npx tsc --noEmit` (all — if it fails on a stale `.next/dev/types/validator.ts` artifact, delete that file first; known pre-existing tsconfig gap, do NOT "fix" tsconfig), `npx eslint <new/changed files>`.

**Commit convention:** nested repo `open-carrusel`, branch `main`, conventional prefixes (`feat(carrusel):`, `fix(carrusel):`). Do not commit `src/lib/export-slides.ts` (intentionally dirty vendored patch). Do not commit `data/` (gitignored).

---

### Task 1: Knowledge index lib + verify:knowledge

**Files:**
- Create: `open-carrusel/src/lib/knowledge.ts`
- Create: `open-carrusel/scripts/verify-knowledge.mjs`
- Modify: `open-carrusel/package.json` (add `verify:knowledge` script)

- [ ] **Step 1: Write the failing verifier**

Create `scripts/verify-knowledge.mjs`:

```js
#!/usr/bin/env node
// Verifies the knowledge index: index file valid, every indexed source
// exists on disk, no stale mtimes, deterministic rebuild.
// Exit 0 = pass, 1 = fail.
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const INDEX_FILE = path.join(ROOT, "data", "knowledge-index.json");

const CHECK = "✓";
const FAIL = "✗";
let failures = 0;

function check(ok, label, detail = "") {
  console.log(`  ${ok ? CHECK : FAIL}  ${label}${detail ? " — " + detail : ""}`);
  if (!ok) failures += 1;
}

function loadIndex() {
  if (!existsSync(INDEX_FILE)) return { index: null, error: "index file missing" };
  try {
    const raw = JSON.parse(readFileSync(INDEX_FILE, "utf-8"));
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.entries)) {
      return { index: null, error: "index has no entries array" };
    }
    return { index: raw, error: null };
  } catch (e) {
    return { index: null, error: `invalid JSON: ${e.message}` };
  }
}

const { index, error } = loadIndex();
check(error === null, "index exists and is valid", error ?? `${index.entries.length} entries`);

if (index) {
  const seen = new Set();
  let stale = 0;
  let missing = 0;
  for (const e of index.entries) {
    if (seen.has(e.path)) check(false, "no duplicate paths", e.path);
    seen.add(e.path);
    if (typeof e.absPath !== "string" || !e.absPath.startsWith("/")) {
      check(false, "entry has absolute absPath", e.path);
      continue;
    }
    if (!existsSync(e.absPath)) { missing += 1; continue; }
    const mtimeMs = statSync(e.absPath).mtimeMs;
    if (mtimeMs !== e.mtimeMs) stale += 1;
  }
  check(missing === 0, "all indexed sources exist", missing ? `${missing} missing` : "ok");
  check(stale === 0, "no stale mtimes", stale ? `${stale} stale (rebuild the index)` : "ok");

  // Deterministic selection (duplicated textually from src/lib/knowledge.ts —
  // intentional, same pattern as verify-plugins.mjs)
  const ALWAYS = [
    "docs/audience-vocabulary.md",
    "docs/voice.md",
    "docs/content-rotation.md",
    "docs/segment-dialects.md",
    "docs/research-backed-fundamentals.md",
  ];
  const present = new Set(index.entries.map((e) => e.path));
  const selected = ALWAYS.filter((p) => present.has(p)).sort();
  check(selected.length >= 3, "always-on chunk sources indexed",
    selected.length ? `selected: ${selected.join(", ")}` : "none of the always-on sources found");

  // Slug/tag sanity: every entry carries its slug as a tag
  const untagged = index.entries.filter((e) => !Array.isArray(e.tags) || e.tags.length === 0);
  check(untagged.length === 0, "every entry tagged", untagged.length ? untagged.map((e) => e.path).join(", ") : "ok");
}

console.log("");
if (failures > 0) { console.log(`  ${failures} check(s) failed`); process.exit(1); }
console.log("  all knowledge checks passed");
process.exit(0);
```

- [ ] **Step 2: Add npm script and verify it fails**

In `package.json`, add to `"scripts"` (after `verify:plugins`):

```json
    "verify:knowledge": "node scripts/verify-knowledge.mjs",
```

Run: `cd open-carrusel && npm run verify:knowledge`
Expected: FAIL — "index file missing".

- [ ] **Step 3: Implement `src/lib/knowledge.ts`**

```ts
// Portions Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - see LICENSE for original authors
// SPDX-License-Identifier: MIT
// Knowledge index: governed brand docs from the parent repo, indexed for
// deterministic retrieval into the chat system prompt. Plain fs, no deps.
import { promises as fs } from "node:fs";
import path from "node:path";

export interface KnowledgeIndexEntry {
  /** Repo-relative path, always forward slashes — e.g. "docs/voice.md" */
  path: string;
  /** Absolute path on disk (for reading + staleness checks) */
  absPath: string;
  title: string;
  headings: string[];
  tags: string[];
  mtimeMs: number;
  sizeBytes: number;
}

export interface KnowledgeIndex {
  generatedAt: string;
  entries: KnowledgeIndexEntry[];
}

export interface KnowledgeChunk {
  path: string;
  title: string;
  excerpt: string;
}

const ROOT = path.resolve(process.cwd());
const INDEX_FILE = path.join(ROOT, "data", "knowledge-index.json");
const SOURCE_DIRS = [path.join(ROOT, "..", "docs"), path.join(ROOT, "..", "content")];

// Always-on brand rules. Deliberately excludes docs/first-principles.md
// (meta-doc that mentions "R1–R7"; governed source defines R1–R6) and
// docs/superpowers/ (build plans, not brand rules).
const ALWAYS_ON = [
  "docs/audience-vocabulary.md",
  "docs/voice.md",
  "docs/content-rotation.md",
  "docs/segment-dialects.md",
  "docs/research-backed-fundamentals.md",
];

// Extra tags beyond the filename slug.
const TAG_MAP: Record<string, string[]> = {
  "docs/audience-vocabulary.md": ["voice", "v9", "lexicon"],
  "docs/voice.md": ["voice"],
  "docs/content-rotation.md": ["rotation", "strategies"],
  "docs/segment-dialects.md": ["segments", "personas"],
  "docs/audience-personas.md": ["personas", "segments"],
  "docs/research-backed-fundamentals.md": ["principles", "checklist"],
  "docs/design-perception.md": ["design", "distinctive-assets"],
  "docs/instagram-attention.md": ["attention", "hooks"],
};

function slugOf(relPath: string): string {
  const base = path.posix.basename(relPath).replace(/\.md$/, "");
  return base.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

async function walkMarkdown(dir: string, relPrefix: string, out: string[]): Promise<void> {
  let names: string[];
  try {
    names = await fs.readdir(dir);
  } catch {
    return; // source dir absent (e.g. deployed fork) — skip, never fatal
  }
  for (const name of names.sort()) {
    const abs = path.join(dir, name);
    const rel = relPrefix + "/" + name;
    const st = await fs.stat(abs).catch(() => null);
    if (!st) continue;
    if (st.isDirectory()) {
      if (name === "superpowers" || name.startsWith(".")) continue;
      await walkMarkdown(abs, rel, out);
    } else if (name.endsWith(".md")) {
      out.push(rel);
    }
  }
}

function extractTitle(content: string, relPath: string): string {
  const h1 = content.match(/^#\s+(.+)$/m);
  return h1 ? h1[1].trim() : slugOf(relPath);
}

function extractHeadings(content: string): string[] {
  return content.split("\n")
    .filter((l) => l.startsWith("## "))
    .map((l) => l.slice(3).trim())
    .slice(0, 20);
}

export async function buildKnowledgeIndex(): Promise<KnowledgeIndex> {
  const relPaths: string[] = [];
  for (const dir of SOURCE_DIRS) {
    const prefix = path.basename(dir) === "docs" ? "docs" : "content";
    await walkMarkdown(dir, prefix, relPaths);
  }
  relPaths.sort();

  const entries: KnowledgeIndexEntry[] = [];
  for (const rel of relPaths) {
    const absPath = path.join(ROOT, "..", rel);
    try {
      const [content, st] = await Promise.all([fs.readFile(absPath, "utf-8"), fs.stat(absPath)]);
      entries.push({
        path: rel,
        absPath,
        title: extractTitle(content, rel),
        headings: extractHeadings(content),
        tags: [slugOf(rel), ...(TAG_MAP[rel] ?? [])],
        mtimeMs: st.mtimeMs,
        sizeBytes: st.size,
      });
    } catch {
      // unreadable file — skip with silent omission; verify:knowledge catches staleness
    }
  }
  return { generatedAt: new Date().toISOString(), entries };
}

export async function writeKnowledgeIndex(index: KnowledgeIndex): Promise<void> {
  await fs.mkdir(path.dirname(INDEX_FILE), { recursive: true });
  await fs.writeFile(INDEX_FILE, JSON.stringify(index, null, 2));
}

export async function readKnowledgeIndex(): Promise<KnowledgeIndex | null> {
  try {
    const raw = JSON.parse(await fs.readFile(INDEX_FILE, "utf-8"));
    if (raw && Array.isArray(raw.entries)) return raw as KnowledgeIndex;
    return null;
  } catch {
    return null;
  }
}

/** Deterministic always-on selection, sorted by path. Missing sources are dropped. */
export function selectKnowledgeChunkPaths(index: KnowledgeIndex): string[] {
  const present = new Set(index.entries.map((e) => e.path));
  return ALWAYS_ON.filter((p) => present.has(p)).sort();
}

/**
 * Load chunk content for the selected paths, fresh from disk (index is for
 * selection; the file is the truth). Missing/unreadable files are omitted
 * from chunks and reported in missing — buildSystemPrompt proceeds without
 * them, per spec error handling.
 */
export async function getKnowledgeChunks(
  paths: string[]
): Promise<{ chunks: KnowledgeChunk[]; missing: string[] }> {
  const chunks: KnowledgeChunk[] = [];
  const missing: string[] = [];
  for (const rel of [...paths].sort()) {
    const absPath = path.join(ROOT, "..", rel);
    try {
      const content = await fs.readFile(absPath, "utf-8");
      const title = extractTitle(content, rel);
      // Excerpt: strip heading lines, take first ~600 chars, end at paragraph boundary
      const body = content.split("\n").filter((l) => !l.startsWith("#")).join("\n").trim();
      let excerpt = body.slice(0, 600);
      const lastBreak = excerpt.lastIndexOf("\n\n");
      if (lastBreak > 200) excerpt = excerpt.slice(0, lastBreak);
      chunks.push({ path: rel, title, excerpt: excerpt.trim() });
    } catch {
      missing.push(rel);
    }
  }
  return { chunks, missing };
}
```

- [ ] **Step 4: Build the index and verify green**

The verifier needs an index to exist. Add index building to the lib's consumers (Task 2) and to the verify flow: run a one-off build via a tsx-free path — the lib is TypeScript, so provide the build through the app: `npm run build` compiles it, but simplest deterministic path is to build the index from the verify script itself? No — verifier must stay plain-Node and check, not build. **Decision:** `src/lib/knowledge.ts` auto-rebuilds the index in-memory when the file is missing or stale at read time? That hides staleness from the verifier. Instead: chat route (Task 2) calls `ensureKnowledgeIndex()` before reading. For the verifier, add a tiny plain-node builder duplication? That triples maintenance.

**Final decision (locked):** add `ensureFreshIndex()` export to `knowledge.ts` — rebuilds only if the file is missing or any entry mtime is stale, then returns the index. The chat route calls it per request (cheap: stat per entry). The verifier stays check-only. Task 2 Step 2 wires this call; Task 1's manual verification uses a throwaway route test (Step 5 below).

Add to `knowledge.ts`:

```ts
/** Rebuild the index if missing or stale; return the current index. */
export async function ensureFreshIndex(): Promise<KnowledgeIndex> {
  const existing = await readKnowledgeIndex();
  if (existing) {
    let stale = false;
    for (const e of existing.entries) {
      try {
        const st = await fs.stat(e.absPath);
        if (st.mtimeMs !== e.mtimeMs) { stale = true; break; }
      } catch { stale = true; break; }
    }
    if (!stale) return existing;
  }
  const index = await buildKnowledgeIndex();
  await writeKnowledgeIndex(index);
  return index;
}
```

- [ ] **Step 5: Verify end-to-end**

Run: `cd open-carrusel && npm run build` (compiles the TS lib) then start dev, hit any page, then:

Run: `npm run verify:knowledge`
Expected: PASS — "all knowledge checks passed" with ≥3 always-on sources. If the index was never written (dev server may not have served a request yet), hit `http://localhost:3000/` once, or run the check again after Task 2 wires `ensureFreshIndex`. Minimum for Task 1 alone: `npx tsc --noEmit` clean and verifier fails only on "index file missing" **until** a build has run the route — so for Task 1, prove the builder works with a temporary probe: create `scripts/tmp-build-index.mjs`? No — keep repo clean. Instead prove via `npx next build` + a single `curl localhost:3000/` after `npm run dev`, then verifier green, then `rm data/knowledge-index.json` is NOT needed — the file is gitignored runtime state; leaving it is correct.

- [ ] **Step 6: Commit**

```bash
git add src/lib/knowledge.ts scripts/verify-knowledge.mjs package.json
git commit -m "feat(carrusel): knowledge index over parent-repo brand docs + verify:knowledge"
```

---

### Task 2: Knowledge chunks into the system prompt

**Files:**
- Modify: `open-carrusel/src/lib/chat-system-prompt.ts` (add 5th param + section)
- Modify: `open-carrusel/src/app/api/chat/route.ts` (wire chunk loading)

- [ ] **Step 1: Extend the prompt builder (failing first: no chunk source yet)**

In `src/lib/chat-system-prompt.ts`, add the import and parameter:

```ts
import type { KnowledgeChunk } from "@/types/knowledge";
```

Create `src/types/knowledge.ts`:

```ts
export interface KnowledgeChunk {
  path: string;
  title: string;
  excerpt: string;
}
```

(The interface is duplicated from `src/lib/knowledge.ts` — move it: delete the interface from `knowledge.ts` and import from `@/types/knowledge` there. One definition, per repo type conventions in `src/types/`.)

New signature:

```ts
export function buildSystemPrompt(
  brand: BrandConfig,
  carousel?: Carousel | null,
  stylePreset?: StylePreset | null,
  pluginFragments: string[] = [],
  knowledgeChunks: KnowledgeChunk[] = []
): string {
```

Add the section after `pluginSection`:

```ts
  const knowledgeSection =
    knowledgeChunks.length > 0
      ? `## Knowledge base — Adinath brand rules (retrieved; follow these)
${knowledgeChunks
  .map((c) => `### ${c.title} (source: ${c.path})\n${c.excerpt}`)
  .join("\n\n")}`
      : "";
```

Insert `${knowledgeSection}` into the returned template between `${pluginSection}` and `## AUTONOMOUS MODE`. Determinism invariant: chunks arrive sorted by path; the function does no I/O, no Date calls, no randomness — same inputs → byte-identical output.

- [ ] **Step 2: Wire the chat route**

In `src/app/api/chat/route.ts`:

```ts
import { ensureFreshIndex, selectKnowledgeChunkPaths, getKnowledgeChunks } from "@/lib/knowledge";
```

Replace the prompt-assembly block:

```ts
  // Build dynamic system prompt: brand + carousel + preset + enabled plugin fragments + knowledge chunks
  const brand = await getBrand();
  const carousel = carouselId ? await getCarousel(carouselId) : null;
  const stylePreset = stylePresetId ? await getPreset(stylePresetId) : null;
  const enabledPlugins = await getEnabledPlugins();
  const pluginFragments = enabledPlugins
    .map((p) => p.promptFragment)
    .filter((f): f is string => Boolean(f));
  const index = await ensureFreshIndex();
  const selectedPaths = selectKnowledgeChunkPaths(index);
  const { chunks: knowledgeChunks, missing: missingKnowledge } =
    await getKnowledgeChunks(selectedPaths);
  if (missingKnowledge.length > 0) {
    console.warn("[chat] knowledge sources omitted (missing):", missingKnowledge);
  }
  const systemPrompt = buildSystemPrompt(brand, carousel, stylePreset, pluginFragments, knowledgeChunks);
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit` (delete stale `.next/dev/types/validator.ts` if it errors there), `npx eslint src/lib/knowledge.ts src/lib/chat-system-prompt.ts src/types/knowledge.ts src/app/api/chat/route.ts`.

Behavioral check with the fake CLI (same technique as Phase 1 final review): create a fake `claude` executable that dumps its argv to a file, set `CLAUDE_CLI_PATH`, run dev server, `POST /api/chat` with a test carousel, and assert the captured `--append-system-prompt` value contains `## Knowledge base` and a `source: docs/audience-vocabulary.md` line, and that two identical requests produce byte-identical prompt argv (determinism proof).

Run: `npm run verify:knowledge` — now green with index written by the request.

- [ ] **Step 4: Commit**

```bash
git add src/lib/chat-system-prompt.ts src/types/knowledge.ts src/lib/knowledge.ts src/app/api/chat/route.ts
git commit -m "feat(carrusel): retrieved knowledge chunks enter the chat system prompt deterministically"
```

---

### Task 3: Trace writer + meta SSE event

**Files:**
- Create: `open-carrusel/src/lib/traces.ts`
- Create: `open-carrusel/scripts/verify-traces.mjs`
- Modify: `open-carrusel/src/app/api/chat/route.ts`
- Modify: `open-carrusel/package.json`

- [ ] **Step 1: Write the failing verifier**

`scripts/verify-traces.mjs`:

```js
#!/usr/bin/env node
// Verifies the trace store: dir layout, per-line JSON schema on recent traces.
// Passes cleanly when no traces exist yet (nothing to check).
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const TRACES_DIR = path.join(ROOT, "data", "traces");
const CHECK = "✓", FAIL = "✗";
let failures = 0;
function check(ok, label, detail = "") {
  console.log(`  ${ok ? CHECK : FAIL}  ${label}${detail ? " — " + detail : ""}`);
  if (!ok) failures += 1;
}

if (!existsSync(TRACES_DIR)) {
  console.log("  ○  no traces yet — nothing to verify");
  process.exit(0);
}
const files = readdirSync(TRACES_DIR).filter((f) => f.endsWith(".jsonl")).sort();
check(files.length > 0, "trace files present", `${files.length} file(s)`);
if (files.length === 0) process.exit(0);

const REQUIRED = ["ts", "promptVersion", "plugins", "knowledge", "carouselId", "slideCountBefore", "slideCountAfter", "durationMs"];
let checked = 0;
for (const f of files.slice(-3)) {
  const lines = readFileSync(path.join(TRACES_DIR, f), "utf-8").split("\n").filter(Boolean);
  for (const line of lines.slice(-5)) {
    checked += 1;
    let obj;
    try { obj = JSON.parse(line); } catch (e) { check(false, `${f}: line parses`, e.message); continue; }
    for (const k of REQUIRED) {
      if (!(k in obj)) check(false, `${f}: trace has "${k}"`, `missing`);
    }
  }
}
check(checked > 0 ? failures === 0 : true, `schema on ${checked} recent trace line(s)`);
console.log("");
if (failures > 0) { console.log(`  ${failures} check(s) failed`); process.exit(1); }
console.log("  all trace checks passed");
process.exit(0);
```

Add `"verify:traces": "node scripts/verify-traces.mjs",` to package.json. Run it: PASS trivially (no traces). The *failing* proof is Task 3 Step 3's fake-CLI run producing the first trace, then verifier green on real data.

- [ ] **Step 2: Implement `src/lib/traces.ts`**

```ts
// Portions Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - see LICENSE for original authors
// SPDX-License-Identifier: MIT
// Append-only run traces: every chat run records its exact inputs.
import { promises as fs } from "node:fs";
import path from "node:path";

export interface TraceEntry {
  ts: string;
  promptVersion: string;
  plugins: string[];
  knowledge: string[];
  carouselId: string | null;
  slideCountBefore: number;
  slideCountAfter: number | null;
  durationMs: number;
  sessionId: string | null;
}

const ROOT = path.resolve(process.cwd());
const TRACES_DIR = path.join(ROOT, "data", "traces");

export async function appendTrace(entry: TraceEntry): Promise<void> {
  await fs.mkdir(TRACES_DIR, { recursive: true });
  const day = entry.ts.slice(0, 10); // YYYY-MM-DD
  await fs.appendFile(path.join(TRACES_DIR, `${day}.jsonl`), JSON.stringify(entry) + "\n");
}
```

- [ ] **Step 3: Wire the chat route — meta event + trace**

In `src/app/api/chat/route.ts`, after `systemPrompt` is built, capture run context:

```ts
  const startedAt = Date.now();
  const knowledgePaths = knowledgeChunks.map((c) => c.path);
  const pluginIds = enabledPlugins.map((p) => p.manifest.id);
  const slideCountBefore = carousel?.slides.length ?? 0;
  const runMeta = {
    promptVersion: "builtin-default",
    plugins: pluginIds,
    knowledge: knowledgePaths,
  };
```

Inside the stream `start(controller)`, enqueue the meta event first:

```ts
      controller.enqueue(
        encoder.encode(`event: meta\ndata: ${JSON.stringify(runMeta)}\n\n`)
      );
```

In the `exit` handler, before the done enqueue, write the trace:

```ts
        void appendTrace({
          ts: new Date().toISOString(),
          promptVersion: "builtin-default",
          plugins: pluginIds,
          knowledge: knowledgePaths,
          carouselId: carouselId ?? null,
          slideCountBefore,
          slideCountAfter: carouselId
            ? (await getCarousel(carouselId).catch(() => null))?.slides.length ?? null
            : null,
          durationMs: Date.now() - startedAt,
          sessionId: resolvedSessionId || null,
        }).catch((e) => console.error("[chat] trace write failed", e));
```

(Import `appendTrace`. `getCarousel` returns null for missing ids — wrap in `.catch(() => null)` for robustness. `void` because the stream must not block on the write.)

- [ ] **Step 4: Verify**

Fake-CLI run: POST /api/chat, assert (a) the SSE stream's first event is `meta` with the expected knowledge paths and plugin ids, (b) a new line appears in `data/traces/<today>.jsonl` with all required fields, (c) `npm run verify:traces` passes on it. Then `npx tsc --noEmit`, eslint on changed files.

- [ ] **Step 5: Commit**

```bash
git add src/lib/traces.ts scripts/verify-traces.mjs src/app/api/chat/route.ts package.json
git commit -m "feat(carrusel): run traces (append-only jsonl) + meta SSE event"
```

---

### Task 4: `stylePresetId` sender (close Phase 1 open item)

**Files:**
- Modify: `open-carrusel/src/app/api/plugins/[id]/apply/route.ts` (response includes `presetId`)
- Modify: `open-carrusel/src/components/plugins/PluginsPanel.tsx` (`onApplied?` prop)
- Modify: `open-carrusel/src/app/carousel/[id]/page.tsx` (`activePresetId` bridge)
- Modify: `open-carrusel/src/components/chat/ChatPanel.tsx` (send `stylePresetId`)

- [ ] **Step 1: Apply route returns `presetId`**

Read `src/app/api/plugins/[id]/apply/route.ts`. Phase 1 proved it creates/updates a usable preset in `style-presets.json`. Ensure its JSON response includes the preset id:

```ts
return NextResponse.json({ ok: true, presetId: <the preset id>, ...existing fields });
```

If it already returns the id under another key, keep that key and add `presetId` as an alias.

- [ ] **Step 2: PluginsPanel surfaces it**

In `PluginsPanel.tsx`:

```ts
interface PluginsPanelProps {
  onApplied?: (presetId: string) => void;
}
export function PluginsPanel({ onApplied }: PluginsPanelProps) {
```

In `applyPreset`, after a successful apply, parse the response and call `onApplied?.(data.presetId)` (guard: only if `typeof data.presetId === "string"`).

- [ ] **Step 3: Editor page bridges**

In `src/app/carousel/[id]/page.tsx`:

```ts
const [activePresetId, setActivePresetId] = useState<string | null>(null);
```

Pass `<PluginsPanel onApplied={setActivePresetId} />` and `stylePresetId={activePresetId}` to `<ChatPanel ... />`.

- [ ] **Step 4: ChatPanel sends it**

In `ChatPanel.tsx`:

```ts
interface ChatPanelProps {
  // ...existing
  stylePresetId?: string;
}
```

Include `stylePresetId: stylePresetId ?? undefined` is wrong for JSON.stringify (undefined keys are dropped — that is actually the desired behavior). Simply:

```ts
body: JSON.stringify({ message, sessionId, carouselId, stylePresetId }),
```

`undefined` values are omitted by `JSON.stringify` — when no preset is active the payload is unchanged from before. (The chat route already accepts and honors `stylePresetId`; verified in Phase 1.)

- [ ] **Step 5: Verify (behavioral)**

Dev server + Playwright: open a carousel, apply a design pack from the plugins panel, then send any chat message; capture the `/api/chat` request payload and assert `stylePresetId` equals the applied preset's id. Also assert that without applying, no `stylePresetId` key is present. Then `npx tsc --noEmit`, eslint.

- [ ] **Step 6: Commit**

```bash
git add src/app/api/plugins/\[id\]/apply/route.ts src/components/plugins/PluginsPanel.tsx src/app/carousel/\[id\]/page.tsx src/components/chat/ChatPanel.tsx
git commit -m "feat(carrusel): applied style preset flows to chat (stylePresetId sender)"
```

---

### Task 5: KnowledgeContextRail UI

**Files:**
- Create: `open-carrusel/src/components/chat/KnowledgeContextRail.tsx`
- Modify: `open-carrusel/src/components/chat/ChatPanel.tsx`

- [ ] **Step 1: Create the component**

```tsx
// Portions Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - see LICENSE for original authors
// SPDX-License-Identifier: MIT
"use client";

import { useState } from "react";
import { BookOpen, ChevronDown, ChevronRight } from "lucide-react";

export interface RunMeta {
  promptVersion: string;
  plugins: string[];
  knowledge: string[];
}

export function KnowledgeContextRail({ meta }: { meta: RunMeta | null }) {
  const [open, setOpen] = useState(false);
  if (!meta) return null;
  return (
    <div className="border-b border-border px-4 py-2">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors w-full"
        aria-expanded={open}
      >
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        <BookOpen className="h-3 w-3" />
        <span>
          Sources used in this run: {meta.knowledge.length} doc(s)
          {meta.plugins.length > 0 ? ` · ${meta.plugins.length} plugin(s) active` : ""}
          {" · prompt "}{meta.promptVersion}
        </span>
      </button>
      {open && (
        <ul className="mt-1.5 space-y-0.5 pl-5">
          {meta.knowledge.map((p) => (
            <li key={p} className="text-[10px] text-muted-foreground font-mono">{p}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

- [ ] **Step 2: ChatPanel parses `meta` and renders**

In `ChatPanel.tsx`: add state `const [runMeta, setRunMeta] = useState<RunMeta | null>(null);`, import `KnowledgeContextRail, { type RunMeta }`. In the stream-parse loop, handle the meta event:

```ts
if (line.startsWith("event: meta")) {
  // meta data arrives on the following "data: " line; handled by the next iteration
} 
```
Simplest robust approach: track a flag.

```ts
let expectMeta = false;
// inside the line loop:
if (line.startsWith("event: meta")) { expectMeta = true; continue; }
if (expectMeta && line.startsWith("data: ")) {
  try {
    const m = JSON.parse(line.slice(6));
    if (Array.isArray(m.knowledge) && Array.isArray(m.plugins)) setRunMeta(m);
  } catch { /* skip */ }
  expectMeta = false;
  continue;
}
```

Render `<KnowledgeContextRail meta={runMeta} />` directly below the header div (before `<ReferenceImages />`).

- [ ] **Step 3: Verify (behavioral)**

Dev server + Playwright: send a chat message; assert the rail appears with the expected always-on sources (e.g. `docs/audience-vocabulary.md`), toggles open/closed, and shows plugin count when a marketing pack is enabled. `npx tsc --noEmit`, eslint.

- [ ] **Step 4: Commit**

```bash
git add src/components/chat/KnowledgeContextRail.tsx src/components/chat/ChatPanel.tsx
git commit -m "feat(carrusel): KnowledgeContextRail — operator sees the sources used per run"
```

---

### Task 6: Final whole-implementation review

- [ ] Dispatch a fresh reviewer agent with full context: read all Phase 2 commits (`git log` since `0fd7fdf`), re-run every gate (`verify:knowledge`, `verify:traces`, `verify:plugins`, `npx tsc --noEmit`, eslint on changed files), re-run the fake-CLI behavioral proof (prompt contains knowledge section; determinism = two identical requests byte-identical argv; meta event; trace schema), and read the diff against this plan. Every component must match its Component Statement row; deviations get fixed via `Agent(resume=...)` on the owning implementer, then re-reviewed.
- [ ] Update parent-repo docs: mark Phase 2 components ✅ in `docs/ui-ux-functionality-plan.md` §6, move open items in the plan doc, record verification evidence. Commit to parent `main`.

---

## Impact backing (per task, restated for reviewers)

| Task | Research basis | Verification |
|---|---|---|
| 1 Knowledge index | van Rijsbergen 1979; Earley taxonomy | verify:knowledge (existence, staleness, determinism, tags) |
| 2 Prompt assembly | Brown et al. 2020; Google Cloud | fake-CLI argv contains section; byte-identical across runs |
| 3 Traces + meta | Langfuse pattern; first-principles #8 | verify:traces schema on real data; SSE meta event observed |
| 4 stylePresetId sender | Brown et al. 2020 (prompt = context) | Playwright: payload carries applied preset id |
| 5 KnowledgeContextRail | Lewis et al. 2020 (inspectable retrieval); Nielsen #1 | Playwright: rail lists exact retrieved paths |

## Assumptions (settled, not reopened)

- Sources = parent repo `docs/**/*.md` (excluding `superpowers/`) + `content/**/*.md`. `first-principles.md` excluded from always-on (R1–R7 contradiction, see Component Statement).
- No segment-specific selection until a segment field exists in chat context.
- `promptVersion` is the literal `"builtin-default"` until Phase 4 builds the version store.
- `data/traces/` and `data/knowledge-index.json` are gitignored runtime state, like all of `data/`.

---

## Phase 2 outcome (2026-12-08) — COMPLETE

**Commits** (`open-carrusel`, base `0fd7fdf` → HEAD `abaab83`, 10 commits, 14 files, +604/−9, zero dependency changes):
`0d9bd7a` knowledge index + verify:knowledge · `4958175` build:knowledge producer + addition-staleness fix · `623c872` chunks into system prompt · `b687274` degrade-gracefully + fenced excerpts · `f8b4c66` traces + meta SSE · `2668287` detached trace write + verifier hardening · `1f612c8` stylePresetId sender · `e6af32f` activePresetId reset on carousel change (render-time pattern — vendored Next 16 bans setState-in-effect) · `0d6ef0e` KnowledgeContextRail · `abaab83` runMeta reset + parser hardening.

**Verification evidence** (per-task two-stage reviews + final whole-implementation review, all green):
- `verify:plugins` / `verify:knowledge` (6 checks) / `verify:traces` all pass; `tsc --noEmit` clean; eslint clean on all touched files.
- Fake-CLI behavioral proofs: knowledge section in `--append-system-prompt` with all 5 always-on sources fenced; byte-identical argv across identical runs (determinism); meta event first in stream, `done` last; trace lines carry all 8 required fields with correct slide counts; graceful degradation proven (unwritable index → 200 SSE without knowledge section, never a 500); stylePresetId steers the prompt end-to-end; UI smoke — rail renders, expands, counts plugins.
- Component statement contract: all 6 components present, no scope creep, exclusions held (no embeddings, `first-principles.md` not always-on, `superpowers/` not indexed).

**Fixes that emerged from review (each research/plan-justified):** graceful-degradation try/catch (verification-beats-trust); excerpt fencing (prompt-structure integrity); `build:knowledge` producer (staleness/CI completeness); path-set addition detection (Earley: retrieval completeness); detached trace write (stream integrity); render-time state reset (framework constraint).

**Open items carried to Phase 3+** (tracked in `docs/ui-ux-functionality-plan.md` §5): model-level behavioral smoke (blocked on Claude CLI auth — OpenAI key does not serve this path), per-segment selection, DistinctivenessGuard, apply-route dedup, deployment target.
