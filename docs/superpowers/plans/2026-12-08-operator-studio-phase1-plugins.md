# Operator Studio — Phase 1: Plugin Registry Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A manifest-driven plugin system in open-carrusel — plugins live in a checked-in `plugins/` dir (design packs + marketing packs, one format), can be enabled/disabled, marketing fragments flow into the chat system prompt, design presets can be applied as style presets, and everything is verified by `scripts/verify-plugins.mjs`.

**Architecture:** Plain-file plugins (Figma pattern, contract-level sandbox since all plugins are in-house): `plugins/<id>/plugin.json` manifest declares kind + capabilities + entry files. `src/lib/plugins.ts` discovers, validates against an allowlist, and merges deterministically (sorted by id). Enable-state in `data/plugins-state.json` (gitignored with the rest of `data/`). No new dependencies, no new services — API key remains the only external cost.

**Tech Stack:** Next.js 16 (read `node_modules/next/dist/docs/` before framework changes — this is NOT the Next.js you know, per `open-carrusel/AGENTS.md`), React 19, TypeScript, Tailwind v4, plain-node verification scripts (project idiom — `scripts/doctor.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-08-operator-studio-design.md` §1, §6.
**Research basis:** `docs/research-backed-fundamentals.md` — Figma plugin-system pattern, PostNitro brand-kit-as-data, Hick/Nielsen UX laws for the panel.

**Impact-backing rule (applies to every task):** each deliverable below names (1) the research/spec basis for its existence and (2) the verification that proves the impact. Code that cannot state both does not get written. The impact-traceability map is at the end of this plan and is part of the Definition of Done.

**Key repo facts:**
- `data/` is gitignored → sample plugins go in repo-root `plugins/` (tracked); runtime state in `data/plugins-state.json`.
- `buildSystemPrompt(brand, carousel, stylePreset)` lives at `src/lib/chat-system-prompt.ts:9` — we add a 4th param.
- `StylePreset` requires `brand: BrandConfig` — design packs omit it; merged with the *current* brand at apply time.
- Data helpers `readDataSafe`/`writeData` in `src/lib/data.ts` (rooted at `data/`).

---

### Task 1: Plugin manifest types + two sample plugins + verification script

**Impact backing:**
- *Basis:* Spec §1 (one format, two payloads; Figma manifest+allowlist pattern) and §6 (every layer gets a verification script). The marketing pack encodes R1–R6 + the I1–I7 coherence contract + V9 banned register directly from `docs/content-rotation.md` and `docs/audience-vocabulary.md` — the documented rotation system the content repo mechanically enforces (`content/validate-rotation.js`, check V9).
- *Proof:* `npm run verify:plugins` gates the commit. The script failing on any future malformed plugin is the impact: a bad pack can never silently degrade a session's system prompt. Content accuracy is additionally gate-kept by the code reviewers against those source docs.

**Files:**
- Create: `open-carrusel/src/types/plugin.ts`
- Create: `open-carrusel/plugins/sample-design-pack/plugin.json`
- Create: `open-carrusel/plugins/sample-design-pack/style-preset.json`
- Create: `open-carrusel/plugins/sample-marketing-pack/plugin.json`
- Create: `open-carrusel/plugins/sample-marketing-pack/prompt.md`
- Create: `open-carrusel/plugins/sample-marketing-pack/commands.json`
- Create: `open-carrusel/scripts/verify-plugins.mjs`
- Modify: `open-carrusel/package.json` (scripts section)

- [ ] **Step 1: Create the plugin types**

`open-carrusel/src/types/plugin.ts`:

```ts
// SPDX-License-Identifier: MIT
export type PluginKind = "design" | "marketing" | "both";

export type PluginCapability =
  | "system-prompt-fragment"
  | "slash-commands"
  | "style-preset";

export interface PluginManifest {
  id: string;
  version: string;
  name: string;
  kind: PluginKind;
  capabilities: PluginCapability[];
  description?: string;
  entry: {
    promptFragment?: string; // markdown, relative to plugin dir
    commands?: string; // json, relative to plugin dir
    stylePreset?: string; // json, relative to plugin dir
  };
}

export interface PluginCommand {
  name: string;
  description: string;
  prompt: string;
}

export interface PluginSummary {
  id: string;
  version: string;
  name: string;
  kind: PluginKind;
  capabilities: PluginCapability[];
  description?: string;
  enabled: boolean;
}

export interface LoadedPlugin {
  manifest: PluginManifest;
  promptFragment?: string;
  commands?: PluginCommand[];
  // raw design-pack preset json (brand merged at apply time)
  stylePreset?: Record<string, unknown>;
}
```

- [ ] **Step 2: Create the sample design pack**

`open-carrusel/plugins/sample-design-pack/plugin.json`:

```json
{
  "id": "sample-design-pack",
  "version": "1.0.0",
  "name": "Adinath Calm Split",
  "kind": "design",
  "description": "Editorial split layout — serif hook left, warm panel right. Built on the Adinath palette.",
  "capabilities": ["style-preset"],
  "entry": { "stylePreset": "style-preset.json" }
}
```

`open-carrusel/plugins/sample-design-pack/style-preset.json`:

```json
{
  "name": "Adinath Calm Split",
  "description": "Editorial split layout — serif hook left, supporting panel right. Warm paper background.",
  "aspectRatio": "4:5",
  "tags": ["adinath", "editorial", "split"],
  "designRules": "- Split layout: left 55% text column on brand background, right 45% color panel\n- Heading: Playfair Display 72-84px, color #7C2D12, line-height 1.1\n- Body: Inter 24px, color #44403C, line-height 1.5\n- 64px x 6px accent bar (#F59E0B) above every heading\n- 72px padding in the text column\n- One message per slide — two messages means two slides",
  "exampleSlideHtml": "<div style=\"display:flex;width:100%;height:100%;font-family:'Inter',sans-serif;background:#FFFBF5;\"><div style=\"flex:55;padding:72px 48px;display:flex;flex-direction:column;justify-content:center;\"><div style=\"width:64px;height:6px;background:#F59E0B;margin-bottom:32px;\"></div><h1 style=\"font-family:'Playfair Display',serif;font-size:80px;line-height:1.1;color:#7C2D12;margin:0;\">Breathe first.<br>Decide later.</h1><p style=\"font-size:24px;color:#44403C;margin-top:32px;line-height:1.5;\">Slide body copy goes here.</p></div><div style=\"flex:45;background:linear-gradient(135deg,#134E4A,#7C2D12);\"></div></div>"
}
```

- [ ] **Step 3: Create the sample marketing pack**

`open-carrusel/plugins/sample-marketing-pack/plugin.json`:

```json
{
  "id": "sample-marketing-pack",
  "version": "1.0.0",
  "name": "Adinath Rotation & Voice",
  "kind": "marketing",
  "description": "Injects the R1-R7 rotation strategies and V9 voice rules into every chat session.",
  "capabilities": ["system-prompt-fragment", "slash-commands"],
  "entry": { "promptFragment": "prompt.md", "commands": "commands.json" }
}
```

`open-carrusel/plugins/sample-marketing-pack/prompt.md`:

```markdown
## Adinath marketing rules (plugin: sample-marketing-pack)

### Content rotation
Every carousel serves ONE rotation strategy. Pick the closest before creating slides:
- R1 problem–agitation: name the pain, amplify the cost of ignoring it, resolve
- R2 myth-busting: state the common belief, break it with evidence, give the practice
- R3 how-to/system: numbered steps, one step per slide
- R4 story/transformation: before → turning point → after
- R5 social proof: member result, verbatim quote, measurable change
- R6 habit-identity: "people like us do things like this" — identity first, technique second
- R7 objection-handling: state the objection honestly, answer it, invite the trial

### Voice (V9 rules)
- Calm authority. No hype words: "amazing", "mind-blowing", "secret", "hack" are banned.
- Speak like a senior teacher, not a salesperson.
- Use the audience's own words for pains (busy mind, stiff body, no time).
- One idea per slide. Plain words over jargon.
- Every carousel ends with ONE call to action.
```

`open-carrusel/plugins/sample-marketing-pack/commands.json`:

```json
[
  {
    "name": "rotate",
    "description": "Pick the rotation strategy (R1-R7) that fits a topic and plan the arc",
    "prompt": "For this topic, choose the single best-fitting rotation strategy R1-R7 from your Adinath marketing rules. State which one and why in one sentence, then plan the slide arc accordingly."
  },
  {
    "name": "voice-check",
    "description": "Audit the current carousel against V9 voice rules",
    "prompt": "Review every slide's copy against the V9 voice rules in your Adinath marketing rules. List each violation as: slide number — offending phrase — suggested rewrite."
  }
]
```

- [ ] **Step 4: Create the verification script**

`open-carrusel/scripts/verify-plugins.mjs` (plain Node, no deps — mirrors the loader's invariants; this script is the canonical gate):

```js
#!/usr/bin/env node
// SPDX-License-Identifier: MIT
// Verifies the plugin registry: manifest schema, capability allowlist,
// entry-file existence, enabled-state references, merge determinism.
// Exit 0 = pass, 1 = fail.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const PLUGINS_DIR = path.join(ROOT, "plugins");
const STATE_FILE = path.join(ROOT, "data", "plugins-state.json");

const CHECK = "✓";
const FAIL = "✗";
let failures = 0;

function check(ok, label, detail = "") {
  console.log(`  ${ok ? CHECK : FAIL}  ${label}${detail ? " — " + detail : ""}`);
  if (!ok) failures += 1;
}

const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const KINDS = new Set(["design", "marketing", "both"]);
const CAPABILITIES = new Set(["system-prompt-fragment", "slash-commands", "style-preset"]);

function validateManifest(raw, dirName) {
  const errors = [];
  if (!raw || typeof raw !== "object") return ["manifest is not an object"];
  if (typeof raw.id !== "string" || !ID_RE.test(raw.id)) errors.push("id must match " + ID_RE);
  if (raw.id !== dirName) errors.push(`id "${raw.id}" must equal directory name "${dirName}"`);
  if (typeof raw.version !== "string" || !SEMVER_RE.test(raw.version)) errors.push("version must be semver x.y.z");
  if (typeof raw.name !== "string" || !raw.name.trim()) errors.push("name required");
  if (!KINDS.has(raw.kind)) errors.push(`kind must be one of ${[...KINDS].join(", ")}`);
  if (!Array.isArray(raw.capabilities) || raw.capabilities.length === 0) errors.push("capabilities must be a non-empty array");
  else raw.capabilities.forEach((c) => { if (!CAPABILITIES.has(c)) errors.push(`capability "${c}" not in allowlist`); });
  if (!raw.entry || typeof raw.entry !== "object") errors.push("entry object required");
  else {
    if (raw.capabilities?.includes("system-prompt-fragment") && typeof raw.entry.promptFragment !== "string") errors.push("entry.promptFragment required for system-prompt-fragment");
    if (raw.capabilities?.includes("slash-commands") && typeof raw.entry.commands !== "string") errors.push("entry.commands required for slash-commands");
    if (raw.capabilities?.includes("style-preset") && typeof raw.entry.stylePreset !== "string") errors.push("entry.stylePreset required for style-preset");
  }
  return errors;
}

function loadState() {
  if (!existsSync(STATE_FILE)) return { enabled: [] };
  return JSON.parse(readFileSync(STATE_FILE, "utf-8"));
}

function discover() {
  if (!existsSync(PLUGINS_DIR)) return { plugins: [], warnings: ["plugins/ directory missing"] };
  const plugins = [];
  const warnings = [];
  const dirs = readdirSync(PLUGINS_DIR).filter((d) => statSync(path.join(PLUGINS_DIR, d)).isDirectory()).sort();
  for (const dir of dirs) {
    const manifestPath = path.join(PLUGINS_DIR, dir, "plugin.json");
    if (!existsSync(manifestPath)) { warnings.push(`${dir}: no plugin.json`); continue; }
    let raw;
    try { raw = JSON.parse(readFileSync(manifestPath, "utf-8")); }
    catch (e) { warnings.push(`${dir}: plugin.json invalid JSON (${e.message})`); continue; }
    const errors = validateManifest(raw, dir);
    if (errors.length > 0) { warnings.push(`${dir}: ${errors.join("; ")}`); continue; }
    for (const [cap, rel] of Object.entries(raw.entry)) {
      if (typeof rel === "string" && !existsSync(path.join(PLUGINS_DIR, dir, rel)))
        warnings.push(`${dir}: entry.${cap} file missing (${rel})`);
    }
    plugins.push(raw);
  }
  return { plugins, warnings };
}

// Run 1
const a = discover();
const stateA = loadState();
// Run 2 (determinism)
const b = discover();
const stateB = loadState();

console.log("");
check(a.plugins.length > 0, "at least one valid plugin", `${a.plugins.length} found`);
for (const w of a.warnings) check(false, "warning-free", w);
check(JSON.stringify(a.plugins) === JSON.stringify(b.plugins), "merge determinism", "two discoveries deep-equal");
check(JSON.stringify(stateA) === JSON.stringify(stateB), "state read determinism");

const ids = new Set(a.plugins.map((p) => p.id));
const enabled = Array.isArray(stateA.enabled) ? stateA.enabled : [];
const dangling = enabled.filter((id) => !ids.has(id));
check(dangling.length === 0, "enabled state references existing plugins", dangling.length ? `dangling: ${dangling.join(", ")}` : `${enabled.length} enabled`);

console.log("");
if (failures > 0) { console.log(`  ${failures} check(s) failed`); process.exit(1); }
console.log(`  all plugin checks passed (${a.plugins.length} plugins)`);
process.exit(0);
```

- [ ] **Step 5: Wire the npm script**

In `open-carrusel/package.json`, add to `"scripts"` (keep alphabetical-ish placement near `doctor`):

```json
    "verify:plugins": "node scripts/verify-plugins.mjs",
```

- [ ] **Step 6: Run verification — expect pass**

Run: `cd open-carrusel && npm run verify:plugins`
Expected output ends with `all plugin checks passed (2 plugins)` and exit 0.
If it fails, fix the sample files — the script is right.

- [ ] **Step 7: Commit**

```bash
git add open-carrusel/src/types/plugin.ts open-carrusel/plugins/ open-carrusel/scripts/verify-plugins.mjs open-carrusel/package.json
git commit -m "feat(carrusel): plugin manifest format + sample packs + verification script"
```

---

### Task 2: Plugin loader — discovery, validation, enable-state

**Impact backing:**
- *Basis:* Spec §1 (deterministic merge order = testable behavior) and §"Error handling" (malformed plugin skipped with warning, never crashes the app — the operator keeps working).
- *Proof:* `npx tsc --noEmit` (type-level contract) + re-run `verify:plugins`. Determinism is asserted by the script's two-load deep-equal check, which this loader's sort-by-id honors.

**Files:**
- Create: `open-carrusel/src/lib/plugins.ts`

- [ ] **Step 1: Implement the loader**

`open-carrusel/src/lib/plugins.ts`:

```ts
// SPDX-License-Identifier: MIT
import { readdir, readFile, stat } from "fs/promises";
import path from "path";
import { readDataSafe, writeData } from "./data";
import type {
  LoadedPlugin,
  PluginCapability,
  PluginCommand,
  PluginManifest,
  PluginSummary,
} from "@/types/plugin";

const PLUGINS_DIR = path.resolve(process.cwd(), "plugins");
const STATE_FILE = "plugins-state.json";

const ID_RE = /^[a-z0-9][a-z0-9-]*$/;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const KINDS = new Set(["design", "marketing", "both"]);
const CAPABILITIES = new Set<PluginCapability>([
  "system-prompt-fragment",
  "slash-commands",
  "style-preset",
]);

interface PluginState {
  enabled: string[];
}

async function loadState(): Promise<PluginState> {
  const s = await readDataSafe<PluginState>(STATE_FILE, { enabled: [] });
  return { enabled: Array.isArray(s.enabled) ? s.enabled : [] };
}

async function saveState(state: PluginState): Promise<void> {
  await writeData(STATE_FILE, state);
}

function validateManifest(raw: unknown, dirName: string): string[] {
  const errors: string[] = [];
  const m = raw as Partial<PluginManifest>;
  if (!m || typeof m !== "object") return ["manifest is not an object"];
  if (typeof m.id !== "string" || !ID_RE.test(m.id)) errors.push("invalid id");
  if (m.id !== dirName) errors.push(`id must equal directory name (${dirName})`);
  if (typeof m.version !== "string" || !SEMVER_RE.test(m.version)) errors.push("version must be semver");
  if (typeof m.name !== "string" || !m.name.trim()) errors.push("name required");
  if (!KINDS.has(m.kind as string)) errors.push("invalid kind");
  if (!Array.isArray(m.capabilities) || m.capabilities.length === 0) {
    errors.push("capabilities must be non-empty");
  } else {
    for (const c of m.capabilities) if (!CAPABILITIES.has(c as PluginCapability)) errors.push(`capability not allowed: ${c}`);
  }
  if (!m.entry || typeof m.entry !== "object") {
    errors.push("entry required");
  } else {
    if (m.capabilities?.includes("system-prompt-fragment") && typeof m.entry.promptFragment !== "string") errors.push("entry.promptFragment required");
    if (m.capabilities?.includes("slash-commands") && typeof m.entry.commands !== "string") errors.push("entry.commands required");
    if (m.capabilities?.includes("style-preset") && typeof m.entry.stylePreset !== "string") errors.push("entry.stylePreset required");
  }
  return errors;
}

async function fileExists(p: string): Promise<boolean> {
  try { await stat(p); return true; } catch { return false; }
}

interface Discovered {
  manifest: PluginManifest;
  dir: string;
}

async function discover(): Promise<{ plugins: Discovered[]; warnings: string[] }> {
  const plugins: Discovered[] = [];
  const warnings: string[] = [];
  let dirs: string[] = [];
  try { dirs = await readdir(PLUGINS_DIR); } catch { return { plugins, warnings: ["plugins/ directory missing"] }; }
  dirs.sort(); // deterministic merge order
  for (const dir of dirs) {
    const abs = path.join(PLUGINS_DIR, dir);
    if (!(await stat(abs)).isDirectory()) continue;
    const manifestPath = path.join(abs, "plugin.json");
    if (!(await fileExists(manifestPath))) { warnings.push(`${dir}: no plugin.json`); continue; }
    let raw: unknown;
    try { raw = JSON.parse(await readFile(manifestPath, "utf-8")); }
    catch (e) { warnings.push(`${dir}: invalid JSON (${(e as Error).message})`); continue; }
    const errors = validateManifest(raw, dir);
    if (errors.length > 0) { warnings.push(`${dir}: ${errors.join("; ")}`); continue; }
    const manifest = raw as PluginManifest;
    for (const [cap, rel] of Object.entries(manifest.entry)) {
      if (typeof rel === "string" && !(await fileExists(path.join(abs, rel))))
        warnings.push(`${dir}: entry.${cap} missing (${rel})`);
    }
    plugins.push({ manifest, dir: abs });
  }
  return { plugins, warnings };
}

export async function listPluginSummaries(): Promise<{ plugins: PluginSummary[]; warnings: string[] }> {
  const [{ plugins, warnings }, state] = await Promise.all([discover(), loadState()]);
  return {
    plugins: plugins.map(({ manifest }) => ({
      id: manifest.id,
      version: manifest.version,
      name: manifest.name,
      kind: manifest.kind,
      capabilities: manifest.capabilities,
      description: manifest.description,
      enabled: state.enabled.includes(manifest.id),
    })),
    warnings,
  };
}

export async function getEnabledPlugins(): Promise<LoadedPlugin[]> {
  const [{ plugins }, state] = await Promise.all([discover(), loadState()]);
  const loaded: LoadedPlugin[] = [];
  for (const { manifest, dir } of plugins) {
    if (!state.enabled.includes(manifest.id)) continue;
    const lp: LoadedPlugin = { manifest };
    if (manifest.entry.promptFragment) {
      lp.promptFragment = await readFile(path.join(dir, manifest.entry.promptFragment), "utf-8");
    }
    if (manifest.entry.commands) {
      lp.commands = JSON.parse(await readFile(path.join(dir, manifest.entry.commands), "utf-8")) as PluginCommand[];
    }
    if (manifest.entry.stylePreset) {
      lp.stylePreset = JSON.parse(await readFile(path.join(dir, manifest.entry.stylePreset), "utf-8")) as Record<string, unknown>;
    }
    loaded.push(lp);
  }
  return loaded;
}

export async function setPluginEnabled(id: string, enabled: boolean): Promise<boolean> {
  const { plugins } = await discover();
  if (!plugins.some((p) => p.manifest.id === id)) return false;
  const state = await loadState();
  const set = new Set(state.enabled);
  if (enabled) set.add(id); else set.delete(id);
  await saveState({ enabled: [...set].sort() });
  return true;
}
```

- [ ] **Step 2: Typecheck**

Run: `cd open-carrusel && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Re-run verification (data layer unchanged, still green)**

Run: `cd open-carrusel && npm run verify:plugins`
Expected: `all plugin checks passed (2 plugins)`.

- [ ] **Step 4: Commit**

```bash
git add open-carrusel/src/lib/plugins.ts
git commit -m "feat(carrusel): plugin loader with allowlist + deterministic merge + enable state"
```

---

### Task 3: Plugin API routes

**Impact backing:**
- *Basis:* Spec §1 (plugins panel needs list + toggle). Narrow surface: two endpoints, one verb each — the API is the host API from the Figma pattern; nothing more exists to attack or break.
- *Proof:* the curl sequence in Step 4 asserts the exact contract the UI will consume (list shape, 404 on unknown id, boolean-only body). If the contract drifts, the UI task fails immediately — cheap detection.

**Files:**
- Create: `open-carrusel/src/app/api/plugins/route.ts`
- Create: `open-carrusel/src/app/api/plugins/[id]/route.ts`

- [ ] **Step 1: GET /api/plugins**

`open-carrusel/src/app/api/plugins/route.ts` (match the style of existing routes, e.g. `src/app/api/staged-actions/route.ts`):

```ts
// SPDX-License-Identifier: MIT
import { NextResponse } from "next/server";
import { listPluginSummaries } from "@/lib/plugins";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const { plugins, warnings } = await listPluginSummaries();
  return NextResponse.json({ plugins, warnings });
}
```

- [ ] **Step 2: PUT /api/plugins/[id] (enable/disable)**

`open-carrusel/src/app/api/plugins/[id]/route.ts` (params is a Promise in Next 16 — match `src/app/api/carousels/[id]/route.ts` exactly; read that file first and copy its params pattern):

```ts
// SPDX-License-Identifier: MIT
import { NextRequest, NextResponse } from "next/server";
import { setPluginEnabled } from "@/lib/plugins";
import { use } from "react"; // only if the codebase's existing [id] routes use this pattern — copy theirs instead

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  let body: { enabled?: unknown };
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (typeof body.enabled !== "boolean") {
    return NextResponse.json({ error: "enabled must be boolean" }, { status: 400 });
  }
  const ok = await setPluginEnabled(id, body.enabled);
  if (!ok) return NextResponse.json({ error: "Plugin not found" }, { status: 404 });
  return NextResponse.json({ id, enabled: body.enabled });
}
```

(Delete the `use` import line — keep only what the existing `[id]` routes use.)

- [ ] **Step 3: Typecheck**

Run: `cd open-carrusel && npx tsc --noEmit` — expect no errors.

- [ ] **Step 4: Smoke-test the API**

Run (dev server): `cd open-carrusel && npm run dev` in one terminal; then:

```bash
curl -s http://localhost:3000/api/plugins
```
Expected: JSON with both sample plugins, both `enabled: false`, `warnings: []`.

```bash
curl -s -X PUT http://localhost:3000/api/plugins/sample-marketing-pack \
  -H "Content-Type: application/json" -d '{"enabled": true}'
curl -s http://localhost:3000/api/plugins | grep -o '"enabled":true' | wc -l
```
Expected: `1`.

- [ ] **Step 5: Commit**

```bash
git add open-carrusel/src/app/api/plugins/
git commit -m "feat(carrusel): plugin list + enable/disable API"
```

---

### Task 4: Marketing fragments flow into the chat system prompt

**Impact backing:**
- *Basis:* This is the entire point of a marketing pack — brand/marketing rules present in *every* session (Ehrenberg-Bass consistency research: rules only work when they can't be skipped). Spec §1 marketing payload + §4 (prompt-first, evidence before tuning).
- *Proof:* Step 4's smoke is behavioral, not compile-level: the model must name an R-strategy by number when asked a fitting question. A fragment that loads but doesn't steer output = no impact, and the smoke catches exactly that. Cost: a few cents of the API key — the only paid input, spent only on evidence.

**Files:**
- Modify: `open-carrusel/src/lib/chat-system-prompt.ts` (signature + section)
- Modify: `open-carrusel/src/app/api/chat/route.ts` (lines 51-55 area)

- [ ] **Step 1: Add the pluginFragments parameter**

In `open-carrusel/src/lib/chat-system-prompt.ts`, change the signature (line 9-13):

```ts
export function buildSystemPrompt(
  brand: BrandConfig,
  carousel?: Carousel | null,
  stylePreset?: StylePreset | null,
  pluginFragments: string[] = []
): string {
```

And append the fragments into the returned template. After the `${presetSection}` line, add a new section variable above the return:

```ts
  const pluginSection =
    pluginFragments.length > 0
      ? `## Plugin guidance (enabled marketing packs — follow these rules)\n\n${pluginFragments.join("\n\n---\n\n")}`
      : "";
```

And inside the returned template, after `${presetSection}` add `${pluginSection}` on its own line.

- [ ] **Step 2: Load enabled plugins in the chat route**

In `open-carrusel/src/app/api/chat/route.ts`, add the import alongside the existing ones:

```ts
import { getEnabledPlugins } from "@/lib/plugins";
```

Replace lines 51-55:

```ts
  // Build dynamic system prompt with current brand + carousel + style preset context
  const brand = await getBrand();
  const carousel = carouselId ? await getCarousel(carouselId) : null;
  const stylePreset = stylePresetId ? await getPreset(stylePresetId) : null;
  const systemPrompt = buildSystemPrompt(brand, carousel, stylePreset);
```

with:

```ts
  // Build dynamic system prompt: brand + carousel + preset + enabled plugin fragments
  const brand = await getBrand();
  const carousel = carouselId ? await getCarousel(carouselId) : null;
  const stylePreset = stylePresetId ? await getPreset(stylePresetId) : null;
  const enabledPlugins = await getEnabledPlugins();
  const pluginFragments = enabledPlugins
    .map((p) => p.promptFragment)
    .filter((f): f is string => Boolean(f));
  const systemPrompt = buildSystemPrompt(brand, carousel, stylePreset, pluginFragments);
```

- [ ] **Step 3: Typecheck**

Run: `cd open-carrusel && npx tsc --noEmit` — expect no errors.

- [ ] **Step 4: End-to-end smoke (costs a few cents of API key — the only paid input)**

With dev server running and `sample-marketing-pack` enabled from Task 3:

```bash
curl -s -X POST http://localhost:3000/api/carousels \
  -H "Content-Type: application/json" \
  -d '{"name":"plugin-smoke"}' | tee /tmp/cc.json
CID=$(node -e "console.log(JSON.parse(require('fs').readFileSync('/tmp/cc.json','utf-8')).id)")
curl -N -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d "{\"message\":\"Reply with exactly: PLUGIN-SMOKE-OK\",\"carouselId\":\"$CID\"}" | head -20
```

Expected: SSE stream containing a text event whose content includes `PLUGIN-SMOKE-OK`, then a `done` event. Then ask it one branding question ("Which rotation strategy fits 'members keep saying they can't quiet their mind'?") — the answer should mention an R-strategy by number, proving the fragment is live. Delete the smoke carousel afterward via `DELETE /api/carousels/$CID`.

- [ ] **Step 5: Commit**

```bash
git add open-carrusel/src/lib/chat-system-prompt.ts open-carrusel/src/app/api/chat/route.ts
git commit -m "feat(carrusel): enabled marketing packs inject prompt fragments into chat"
```

---

### Task 5: Plugins panel UI + editor integration

**Impact backing:**
- *Basis:* Spec §1 gallery with live brand preview + §5 operator UX, each element mapped to a research law: one toggle + one primary action per card (Hick's law — decision time vs number of choices); status switch visible without opening anything (Nielsen #1 visibility of system status); preview-before-apply (recognition over recall, Nielsen #6; PostNitro "templates redraw in your identity"); warnings as cards, never crashes (spec error handling).
- *Proof:* Step 5's browser checklist asserts each law observably — toggle count per card = 1, preview only when enabled, broken-manifest warning renders, apply produces a real preset retrievable via `/api/style-presets`. UI that can't demonstrate these is reverted.

**Files:**
- Create: `open-carrusel/src/components/plugins/PluginsPanel.tsx`
- Modify: `open-carrusel/src/app/carousel/[id]/page.tsx`

- [ ] **Step 1: Create the panel**

`open-carrusel/src/components/plugins/PluginsPanel.tsx`:

```tsx
// SPDX-License-Identifier: MIT
"use client";

import { useEffect, useState } from "react";
import { Puzzle, Loader2 } from "lucide-react";
import type { PluginSummary } from "@/types/plugin";

interface DesignPreset {
  name?: string;
  description?: string;
  designRules?: string;
  exampleSlideHtml?: string;
  aspectRatio?: string;
  tags?: string[];
}

export function PluginsPanel() {
  const [plugins, setPlugins] = useState<PluginSummary[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [presets, setPresets] = useState<Record<string, DesignPreset>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = async () => {
    const res = await fetch("/api/plugins");
    const data: { plugins: PluginSummary[]; warnings: string[] } = await res.json();
    setPlugins(data.plugins);
    setWarnings(data.warnings);
    const design = data.plugins.filter((p) => p.kind !== "marketing");
    const next: Record<string, DesignPreset> = {};
    for (const p of design) {
      try {
        const r = await fetch(`/api/plugins/${p.id}/preset`);
        if (r.ok) next[p.id] = await r.json();
      } catch { /* preset preview unavailable */ }
    }
    setPresets(next);
  };

  useEffect(() => { refresh(); }, []);

  const toggle = async (id: string, enabled: boolean) => {
    setBusy(id);
    await fetch(`/api/plugins/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    });
    await refresh();
    setBusy(null);
  };

  const applyPreset = async (id: string) => {
    setBusy(id);
    const res = await fetch(`/api/plugins/${id}/apply`, { method: "POST" });
    if (res.ok) window.location.reload();
    setBusy(null);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="h-11 border-b border-border flex items-center px-3 gap-2 shrink-0">
        <Puzzle className="h-4 w-4 text-accent" />
        <span className="text-sm font-semibold">Plugins</span>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {warnings.map((w) => (
          <div key={w} className="text-xs rounded-md border border-destructive/40 bg-destructive/10 text-destructive px-2 py-1.5">{w}</div>
        ))}
        {plugins.length === 0 && (
          <p className="text-xs text-muted-foreground">No plugins found in plugins/.</p>
        )}
        {plugins.map((p) => (
          <div key={p.id} className="rounded-lg border border-border bg-surface p-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-medium leading-tight">{p.name}</p>
                <p className="text-[11px] text-muted-foreground">{p.kind} · v{p.version}</p>
              </div>
              <button
                role="switch"
                aria-checked={p.enabled}
                disabled={busy === p.id}
                onClick={() => toggle(p.id, !p.enabled)}
                className={`relative h-5 w-9 rounded-full transition-colors disabled:opacity-50 ${p.enabled ? "bg-accent" : "bg-muted"}`}
              >
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${p.enabled ? "left-[18px]" : "left-0.5"}`} />
              </button>
            </div>
            {p.description && <p className="text-xs text-muted-foreground">{p.description}</p>}
            {p.enabled && presets[p.id]?.exampleSlideHtml && (
              <iframe
                title={`${p.name} preview`}
                sandbox=""
                className="w-full aspect-[4/5] rounded border border-border bg-white"
                srcDoc={`<!DOCTYPE html><html><head><link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Inter:wght@400;600&display=swap" rel="stylesheet"></head><body style="margin:0">${presets[p.id].exampleSlideHtml}</body></html>`}
              />
            )}
            {p.enabled && p.kind !== "marketing" && (
              <button
                onClick={() => applyPreset(p.id)}
                disabled={busy === p.id}
                className="w-full text-xs font-medium rounded-md border border-accent text-accent py-1.5 hover:bg-accent hover:text-white transition-colors disabled:opacity-50"
              >
                {busy === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin inline" /> : "Use as style preset"}
              </button>
            )}
            {p.enabled && p.kind === "marketing" && (
              <p className="text-[11px] text-muted-foreground">Rules active in every chat session.</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Add the two helper endpoints the panel calls**

`open-carrusel/src/app/api/plugins/[id]/preset/route.ts` — returns the raw design-pack preset JSON (preview + apply source):

```ts
// SPDX-License-Identifier: MIT
import { NextResponse } from "next/server";
import { getEnabledPlugins } from "@/lib/plugins";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const plugins = await getEnabledPlugins();
  const plugin = plugins.find((p) => p.manifest.id === id);
  if (!plugin?.stylePreset) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(plugin.stylePreset);
}
```

`open-carrusel/src/app/api/plugins/[id]/apply/route.ts` — merges the pack preset with the *current* brand into a real style preset (this is the "template redraws in your identity" behavior):

```ts
// SPDX-License-Identifier: MIT
import { NextResponse } from "next/server";
import { getEnabledPlugins } from "@/lib/plugins";
import { getBrand } from "@/lib/brand";
import { createPreset } from "@/lib/style-presets";
import { generateId, now } from "@/lib/utils";
import type { AspectRatio } from "@/types/carousel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const plugins = await getEnabledPlugins();
  const plugin = plugins.find((p) => p.manifest.id === id);
  if (!plugin?.stylePreset) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const brand = await getBrand();
  const sp = plugin.stylePreset;
  const preset = await createPreset({
    name: (sp.name as string) ?? plugin.manifest.name,
    description: (sp.description as string) ?? "",
    brand,
    designRules: (sp.designRules as string) ?? "",
    exampleSlideHtml: (sp.exampleSlideHtml as string) ?? "",
    aspectRatio: (sp.aspectRatio as AspectRatio) ?? "4:5",
    tags: Array.isArray(sp.tags) ? (sp.tags as string[]) : [],
    createdAt: now(),
  });
  // createPreset sets id/createdAt itself — pass through without duplicates
  return NextResponse.json(preset, { status: 201 });
}
```

**Check before writing:** `createPreset` in `src/lib/style-presets.ts:28` takes `Omit<StylePreset, "id" | "createdAt">` and adds both itself. The call above passes `createdAt: now()` — remove that line (it would be a type error). Final arg object: `{ name, description, brand, designRules, exampleSlideHtml, aspectRatio, tags }` only.

- [ ] **Step 3: Integrate the rail into the editor page**

In `open-carrusel/src/app/carousel/[id]/page.tsx`:

Add the import:

```tsx
import { PluginsPanel } from "@/components/plugins/PluginsPanel";
```

Add state next to `chatOpen` (line 34):

```tsx
const [pluginsOpen, setPluginsOpen] = useState(false);
```

In the toolbar (after the "Hide Chat / Show Chat" button, before `<ExportButton … />`), add:

```tsx
<button
  onClick={() => setPluginsOpen(!pluginsOpen)}
  className={`text-xs px-3 py-1.5 rounded-md border transition-colors ${pluginsOpen ? "border-accent text-accent bg-accent/10" : "border-border text-muted-foreground hover:bg-muted"}`}
>
  {pluginsOpen ? "Hide Plugins" : "Plugins"}
</button>
```

In the main editor flex row (line 241), insert the rail **before** the chat panel div:

```tsx
{pluginsOpen && (
  <div className="oc-fade w-72 border-r border-border shrink-0 bg-surface min-h-0">
    <PluginsPanel />
  </div>
)}
```

- [ ] **Step 4: Typecheck + lint**

Run: `cd open-carrusel && npx tsc --noEmit && npm run lint`
Expected: no errors (fix any that appear; do not add eslint disables).

- [ ] **Step 5: Browser verification**

Run: `cd open-carrusel && npm run dev`, open `http://localhost:3000`, create/open a carousel, click **Plugins** in the toolbar.
Expected (Hick: one primary action per card): both sample plugins listed with toggle switches; enabling "Adinath Calm Split" reveals the live 4:5 brand preview iframe + a "Use as style preset" button; clicking it creates a preset (check via `curl -s http://localhost:3000/api/style-presets`). Enabling "Adinath Rotation & Voice" shows "Rules active in every chat session." Warnings render as red cards if a manifest is broken — test by temporarily adding a bogus `plugins/broken/plugin.json` (`{}`), confirming the warning card appears, then deleting it.

- [ ] **Step 6: Full verification sweep**

Run: `cd open-carrusel && npm run verify:plugins && npx tsc --noEmit`
Expected: all green.

- [ ] **Step 7: Commit**

```bash
git add open-carrusel/src/components/plugins/ open-carrusel/src/app/api/plugins/ open-carrusel/src/app/carousel/\[id\]/page.tsx
git commit -m "feat(carrusel): plugins gallery panel with brand preview, enable toggle, preset apply"
```

---

## Impact traceability (part of Definition of Done)

| Deliverable | Research/spec basis | Impact proof |
|---|---|---|
| Manifest format + allowlist (Task 1) | Figma plugin-system pattern; spec §1 | `verify-plugins` green; broken pack test surfaces warning card |
| Sample marketing pack (Task 1) | `docs/content-rotation.md` (R1–R7), `docs/voice.md` (V9) | Task 4 smoke: model names an R-strategy unprompted |
| Sample design pack (Task 1) | PostNitro brand-kit-as-data; Adinath `data/brand.json` palette | Task 5: apply → real preset merged with current brand |
| Loader + deterministic merge (Task 2) | Spec §1 "deterministic order so tests are stable" | verify script two-load deep-equal |
| Plugin API (Task 3) | Figma "narrow host API"; spec §1 | curl contract checks in Step 4 |
| Prompt fragment injection (Task 4) | Ehrenberg-Bass consistency (rules that can't be skipped); spec §1/§4 | Behavioral smoke, not compile check |
| Plugins panel (Task 5) | Hick (1 action/card), Nielsen #1 (status visible), #6 (preview = recognition), peak-end N/A until export flow | Browser checklist per law in Step 5 |
| Broken-plugin resilience | Spec "Error handling" | warning card renders, app alive |

## Phase 1 Definition of Done

- `npm run verify:plugins` green; `npx tsc --noEmit` clean; `npm run lint` clean.
- Both sample plugins discovered; marketing pack fragments verifiably in the chat system prompt (injection proven end-to-end via argv capture, 2026-12-08 final review).
- Design pack applies as a style preset merged with current brand.
- UI: one toggle per plugin, preview for design packs, warnings surfaced as cards (never crashes).
- Every deliverable in the traceability table names its basis and its proof — code without both is reverted.
- Phases 2–5 (knowledge index, gateway, prompt versioning/evals, dashboard) get their own plans after this lands.

## Phase 1 open items (tracked at final review, 2026-12-08)

1. **Behavioral smoke pending auth** — Task 4's model-level proof (enabled pack steers the model to name an R-strategy) blocked on invalid Claude CLI OAuth token. Injection itself is proven; residual risk is model behavior only. Re-run after `claude login`.
2. **No UI sender for `stylePresetId`** — the apply flow creates a usable preset, but `ChatPanel` never sends `stylePresetId`, so an applied preset can't be activated from the UI (API works). Candidate for Phase 2 (knowledge/prompt phase).
3. **Deferred minors** — apply-route preset dedup/feedback, toggle-failure feedback, loadError card has no retry, disabled-plugin 404 message says "not found" instead of "not enabled".
4. **Content-level note** — the sample marketing pack's rotation-adjacency rule ("adjacent carousels never repeat") can't be enforced by a stateless chat session; the gateway/knowledge phase should carry rotation state.
5. **Pre-existing, not from this phase** — `src/components/editor/CarouselPreview.tsx:30` lint error (react-hooks/refs); `TemplateCard.tsx` unused-import warnings; `tsconfig.json` `exclude` lacks `.next` (tsc can fail after `next dev` until the artifact is cleared); uncommitted vendored patch `src/lib/export-slides.ts` (matches `patches/open-carrusel-export-reliability.diff`).

## Self-Review Notes (already applied)

- `data/` is gitignored → plugins in repo-root `plugins/`, state in `data/plugins-state.json`.
- `createPreset` adds `id`/`createdAt` — the apply route must not pass them (type error otherwise); plan calls this out inline.
- Capability set trimmed to 3 (dropped `slide-partials` — YAGNI until a pack needs it; the allowlist lives in exactly two places: `src/lib/plugins.ts` and `scripts/verify-plugins.mjs`, kept textually identical).
- Type names consistent across tasks: `PluginSummary`, `LoadedPlugin`, `getEnabledPlugins`, `setPluginEnabled`, `listPluginSummaries`.
