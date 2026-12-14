// Portions Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - see LICENSE for original authors
// SPDX-License-Identifier: MIT
// id: er-00809c4b
import { readFile, writeFile, rename, mkdir, rm, readdir } from "fs/promises";
import path from "path";
import { now } from "./utils";
import type { CanvasScene } from "@/types/canvas";
import type { CanvasLayerMeta } from "@/types/carousel";

export const CANVAS_UPLOAD_DIR = path.resolve(process.cwd(), "public/uploads/canvas");
export const CANVAS_SCENE_DIR = path.resolve(process.cwd(), "data/canvas-layers");

export const MAX_PNG_BYTES = 8 * 1024 * 1024; // ~8MB cap on the baked PNG data URL

/** On-disk path of the baked overlay PNG for a slide. */
export function canvasPngPath(slideId: string): string {
  return path.join(CANVAS_UPLOAD_DIR, `${slideId}.png`);
}

/** URL convention the rest of the app (preview <img>, export inlining) relies on. */
export function canvasPngUrl(slideId: string): string {
  return `/uploads/canvas/${slideId}.png`;
}

/**
 * The absolute-positioned overlay block injected into export HTML (and whose
 * contract verify:canvas asserts). Pure — unit-testable without a DOM.
 */
export function overlayImgHtml(meta: CanvasLayerMeta): string {
  return `<img data-oc-canvas src="${meta.pngUrl}" alt="" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none">`;
}

// --- Scene JSON store (editable source of truth, mirrors carousels.ts style) ---

export function scenePathFor(slideId: string): string {
  return path.join(CANVAS_SCENE_DIR, `${slideId}.json`);
}

/** Atomic PNG write — tmp + rename so a mid-write crash never truncates the live PNG. */
export async function writePng(slideId: string, png: Buffer): Promise<void> {
  await mkdir(CANVAS_UPLOAD_DIR, { recursive: true });
  const filePath = canvasPngPath(slideId);
  const tmpPath = filePath + ".tmp";
  await writeFile(tmpPath, png);
  await rename(tmpPath, filePath);
}

/**
 * Copy a slide's canvas layer (PNG + scene) to a new slideId for duplication.
 * Returns the new metadata (keyed to newSlideId), or null when the source has
 * no baked PNG or copying fails (partial new artifacts are cleaned up).
 */
export async function copyCanvasFiles(
  oldSlideId: string,
  newSlideId: string,
  sourceMeta?: CanvasLayerMeta | null
): Promise<CanvasLayerMeta | null> {
  if (oldSlideId === newSlideId) return sourceMeta ?? null;
  try {
    const png = await readFile(canvasPngPath(oldSlideId));
    const scene = await readScene(oldSlideId);
    await writePng(newSlideId, png);
    try {
      if (scene) await writeScene(newSlideId, scene);
    } catch (err) {
      await rm(canvasPngPath(newSlideId), { force: true }).catch(() => {});
      throw err;
    }
    return {
      pngUrl: canvasPngUrl(newSlideId),
      updatedAt: now(),
      ...(sourceMeta?.width ? { width: sourceMeta.width } : {}),
      ...(sourceMeta?.height ? { height: sourceMeta.height } : {}),
    };
  } catch {
    return null;
  }
}

export async function writeScene(slideId: string, scene: CanvasScene): Promise<void> {
  await mkdir(CANVAS_SCENE_DIR, { recursive: true });
  const filePath = scenePathFor(slideId);
  const tmpPath = filePath + ".tmp";
  await writeFile(tmpPath, JSON.stringify(scene, null, 2), "utf-8");
  await rename(tmpPath, filePath);
}

export async function readScene(slideId: string): Promise<CanvasScene | null> {
  try {
    const raw = await readFile(scenePathFor(slideId), "utf-8");
    return JSON.parse(raw) as CanvasScene;
  } catch {
    return null;
  }
}

export async function deleteCanvasFiles(slideId: string): Promise<void> {
  await rm(canvasPngPath(slideId), { force: true });
  await rm(scenePathFor(slideId), { force: true });
  await rm(canvasPngPath(slideId) + ".tmp", { force: true });
  await rm(scenePathFor(slideId) + ".tmp", { force: true });
}

/** All slideIds that have a scene JSON on disk (used by verify:canvas orphan checks). */
export async function listSceneIds(): Promise<string[]> {
  try {
    const files = await readdir(CANVAS_SCENE_DIR);
    return files
      .filter((f) => f.endsWith(".json"))
      .map((f) => f.replace(/\.json$/, ""));
  } catch {
    return [];
  }
}

/** All slideIds that have a baked PNG on disk. */
export async function listCanvasPngIds(): Promise<string[]> {
  try {
    const files = await readdir(CANVAS_UPLOAD_DIR);
    return files
      .filter((f) => f.endsWith(".png"))
      .map((f) => f.replace(/\.png$/, ""));
  } catch {
    return [];
  }
}
