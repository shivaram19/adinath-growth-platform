#!/usr/bin/env node
// Doctor for the canvas-layer seam: compiles src/lib/canvas-layer.ts, asserts
// the overlayImgHtml contract, and cross-checks carousels.json metadata against
// on-disk artifacts (baked PNGs in public/uploads/canvas, scene JSONs in
// data/canvas-layers) in both directions — every referenced artifact must
// exist, every artifact must have an owning slide (fail-safe on orphans).
// Exit 0 = pass, 1 = fail. Check-only: never writes.
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const SRC = path.join(ROOT, "src");
const SCRATCH = path.join(ROOT, "node_modules", ".cache", "verify-canvas");
const TSCONFIG = path.join(SCRATCH, "tsconfig.verify.json");
const CAROUSELS_FILE = path.join(ROOT, "data", "carousels.json");
const PNG_DIR = path.join(ROOT, "public", "uploads", "canvas");
const SCENE_DIR = path.join(ROOT, "data", "canvas-layers");

const CHECK = "✓", FAIL = "✗", SKIP = "○";
let failures = 0;
function check(ok, label, detail = "") {
  console.log(`  ${ok ? CHECK : FAIL}  ${label}${detail ? " — " + detail : ""}`);
  if (!ok) failures += 1;
}

// --- compile the lib (same pattern as verify-observatory) ---
rmSync(SCRATCH, { recursive: true, force: true });
mkdirSync(SCRATCH, { recursive: true });
writeFileSync(TSCONFIG, JSON.stringify({
  compilerOptions: {
    module: "commonjs",
    target: "es2022",
    esModuleInterop: true,
    skipLibCheck: true,
    strict: true,
    baseUrl: SRC,
    paths: { "@/*": ["*"] },
    rootDir: SRC,
    outDir: SCRATCH,
  },
  files: [path.join(SRC, "lib", "canvas-layer.ts")],
}));
try {
  execFileSync("npx", ["tsc", "-p", TSCONFIG], { cwd: ROOT, stdio: "pipe" });
  check(true, "canvas-layer lib compiles");
} catch (e) {
  check(false, "canvas-layer lib compiles");
  console.error(e.stdout?.toString() ?? "");
  console.error(e.stderr?.toString() ?? "");
  process.exit(1);
}

const require = createRequire(import.meta.url);
{
  const Module = require("node:module");
  const origResolve = Module._resolveFilename;
  Module._resolveFilename = function (request, ...rest) {
    if (request.startsWith("@/")) request = path.join(SCRATCH, request.slice(2));
    return origResolve.call(this, request, ...rest);
  };
}
const { overlayImgHtml, canvasPngUrl, scenePathFor } = require(
  path.join(SCRATCH, "lib", "canvas-layer.js")
);

// --- overlayImgHtml pure-function contract ---
const meta = { pngUrl: "/uploads/canvas/test-slide.png", updatedAt: "2026-12-13T00:00:00.000Z" };
const html = overlayImgHtml(meta);
check(html.startsWith("<img"), "overlayImgHtml emits an <img>", html.slice(0, 40));
check(html.includes("data-oc-canvas"), "overlayImgHtml carries the data-oc-canvas marker");
check(
  /style="[^"]*position:absolute;inset:0;width:100%;height:100%;pointer-events:none[^"]*"/.test(html),
  "overlayImgHtml is absolute inset, full-size, pointer-events:none"
);
check(html.includes(meta.pngUrl), "overlayImgHtml embeds the slide's pngUrl");
check(overlayImgHtml(meta) === html, "overlayImgHtml is pure (same input → same output)");

// --- carousels.json ↔ on-disk artifacts ---
let carousels;
try {
  carousels = JSON.parse(readFileSync(CAROUSELS_FILE, "utf-8"));
  check(true, "carousels.json parses", `${carousels.carousels?.length ?? 0} carousels`);
} catch (e) {
  check(false, "carousels.json parses", e.message);
  process.exit(1);
}

const slideIds = new Set();
const layers = [];
for (const c of carousels.carousels ?? []) {
  for (const s of c.slides ?? []) {
    slideIds.add(s.id);
    if (s.canvasLayer) layers.push({ slideId: s.id, meta: s.canvasLayer });
  }
}

let badUrl = 0, missingPng = 0, missingScene = 0, badScene = 0, badMeta = 0;
for (const { slideId, meta } of layers) {
  if (
    typeof meta.pngUrl !== "string" ||
    typeof meta.updatedAt !== "string" ||
    (meta.width !== undefined && !(Number.isFinite(meta.width) && meta.width > 0)) ||
    (meta.height !== undefined && !(Number.isFinite(meta.height) && meta.height > 0))
  ) {
    badMeta++;
    continue;
  }
  if (meta.pngUrl !== canvasPngUrl(slideId)) badUrl++;
  if (!existsSync(path.join(PNG_DIR, `${slideId}.png`))) missingPng++;
  const sceneFile = scenePathFor(slideId);
  if (!existsSync(sceneFile)) {
    missingScene++;
    continue;
  }
  let scene;
  try {
    scene = JSON.parse(readFileSync(sceneFile, "utf-8"));
  } catch {
    badScene++;
    continue;
  }
  if (
    !scene ||
    scene.version !== 1 ||
    !Array.isArray(scene.nodes) ||
    !scene.nodes.every((n) =>
      n &&
      typeof n.id === "string" &&
      (n.type === "text" || n.type === "image") &&
      typeof n.x === "number" &&
      typeof n.y === "number" &&
      typeof n.rotation === "number" &&
      typeof n.z === "number" &&
      (n.type !== "image" || typeof n.src === "string") &&
      (n.type !== "text" ||
        (typeof n.text === "string" &&
          typeof n.fontSize === "number" &&
          Number.isFinite(n.fontSize) &&
          typeof n.fill === "string" &&
          ["left", "center", "right"].includes(n.align)))
    )
  ) {
    badScene++;
  }
}

if (layers.length === 0) {
  console.log(`  ${SKIP}  no slides with canvasLayer yet — metadata↔artifact checks idle`);
} else {
  check(badMeta === 0, "canvasLayer meta is well-formed", badMeta ? `${badMeta} malformed` : `${layers.length} layer(s)`);
  check(badUrl === 0, "pngUrl matches /uploads/canvas/<slideId>.png convention", badUrl ? `${badUrl} mismatched` : "ok");
  check(missingPng === 0, "baked PNG exists for every canvasLayer slide", missingPng ? `${missingPng} missing` : "ok");
  check(missingScene === 0, "scene JSON exists for every canvasLayer slide", missingScene ? `${missingScene} missing` : "ok");
  check(badScene === 0, "scene JSONs parse and match the CanvasScene schema", badScene ? `${badScene} invalid` : "ok");
}

// --- orphans: on-disk artifacts with no owning slide (fail-safe) ---
let sceneFiles = [];
let pngFiles = [];
try { sceneFiles = readdirSync(SCENE_DIR).filter((f) => f.endsWith(".json")); } catch { /* absent */ }
try { pngFiles = readdirSync(PNG_DIR).filter((f) => f.endsWith(".png")); } catch { /* absent */ }
const orphanScenes = sceneFiles.filter((f) => !slideIds.has(f.replace(/\.json$/, "")));
const orphanPngs = pngFiles.filter((f) => !slideIds.has(f.replace(/\.png$/, "")));
check(
  orphanScenes.length === 0,
  "no orphan scene JSONs (every file owned by a slide)",
  orphanScenes.length ? orphanScenes.join(", ") : `${sceneFiles.length} file(s) ok`
);
check(
  orphanPngs.length === 0,
  "no orphan baked PNGs (every file owned by a slide)",
  orphanPngs.length ? orphanPngs.join(", ") : `${pngFiles.length} file(s) ok`
);

console.log("");
if (failures > 0) { console.log(`  ${failures} check(s) failed`); process.exit(1); }
console.log("  all canvas checks passed");
process.exit(0);
