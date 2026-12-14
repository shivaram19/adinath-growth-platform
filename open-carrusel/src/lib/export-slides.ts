// Portions Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - see LICENSE for original authors
// SPDX-License-Identifier: MIT
// id: er-00809c4b
//
// ADINATH VENDORED PATCH (2026-11-30): export reliability on system Chromium.
// - protocolTimeout on launch so a wedged CDP call fails in 45s, never hangs forever.
// - A failed export drops the singleton browser; the next export launches fresh.
// - exportAllSlides retries a failed batch once, sequentially.
// Upstream behavior (preview == export via wrapSlideHtml) is unchanged.
import puppeteer, { type Browser } from "puppeteer";
import { readFile, writeFile, rm } from "fs/promises";
import os from "os";
import path from "path";
import sharp from "sharp";
import { wrapSlideHtml, extractFontFamilies } from "./slide-html";
import { getInlinedFontCSS } from "./fonts";
import { overlayImgHtml } from "./canvas-layer";
import type { Slide, AspectRatio } from "@/types/carousel";
import { DIMENSIONS } from "@/types/carousel";

// Singleton browser with lifecycle management
let browser: Browser | null = null;
let exportCount = 0;
const MAX_EXPORTS_BEFORE_RESTART = 50;

async function destroyBrowser(): Promise<void> {
  if (browser) {
    await browser.close().catch(() => {});
    browser = null;
    exportCount = 0;
  }
}

async function getBrowser(): Promise<Browser> {
  if (browser && exportCount >= MAX_EXPORTS_BEFORE_RESTART) {
    await destroyBrowser();
  }
  if (!browser || !browser.isConnected()) {
    browser = await puppeteer.launch({
      headless: true,
      protocolTimeout: 45000,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-gpu"],
    });
    exportCount = 0;
  }
  return browser;
}

/**
 * Inline all image references in slide HTML.
 * Replaces /uploads/xxx.png paths with data: URIs.
 */
async function inlineImages(html: string): Promise<string> {
  const uploadDir = path.resolve(process.cwd(), "public");
  const imgRegex = /(?:src=["']|url\(["']?)(\/uploads\/[^"'\s)]+)/g;
  const matches = [...html.matchAll(imgRegex)];

  let result = html;
  for (const match of matches) {
    const imgPath = match[1];
    try {
      const fullPath = path.join(uploadDir, imgPath);
      const buffer = await readFile(fullPath);
      const ext = path.extname(imgPath).toLowerCase();
      const mime =
        ext === ".png"
          ? "image/png"
          : ext === ".jpg" || ext === ".jpeg"
            ? "image/jpeg"
            : "image/webp";
      const base64 = buffer.toString("base64");
      result = result.replace(imgPath, `data:${mime};base64,${base64}`);
    } catch {
      // Keep original path — Puppeteer can fetch from localhost
    }
  }

  return result;
}

/**
 * ADINATH: reconstruct a transparent PNG from two opaque captures of the same
 * page — one over a black backdrop (A), one over white (B). For each pixel:
 *   alpha = 1 - (B - A) / 255   (max over RGB channels)
 *   fg    = A / alpha
 * Standard un-matting; exact up to 8-bit rounding.
 */
async function unmatteBlackWhite(
  capA: Uint8Array,
  capB: Uint8Array,
  width: number,
  height: number
): Promise<Buffer> {
  const [a, b] = await Promise.all([
    sharp(capA).ensureAlpha().raw().toBuffer(),
    sharp(capB).ensureAlpha().raw().toBuffer(),
  ]);
  const out = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height * 4; i += 4) {
    const dr = b[i] - a[i];
    const dg = b[i + 1] - a[i + 1];
    const db = b[i + 2] - a[i + 2];
    const d = Math.max(dr, dg, db, 0);
    const alpha = 1 - d / 255;
    if (alpha <= 0) {
      out[i] = out[i + 1] = out[i + 2] = out[i + 3] = 0;
    } else {
      out[i] = Math.min(255, Math.round(a[i] / alpha));
      out[i + 1] = Math.min(255, Math.round(a[i + 1] / alpha));
      out[i + 2] = Math.min(255, Math.round(a[i + 2] / alpha));
      out[i + 3] = Math.round(alpha * 255);
    }
  }
  return sharp(out, { raw: { width, height, channels: 4 } })
    .png()
    .toBuffer();
}

/**
 * Export a single slide to PNG buffer.
 * On any failure the shared browser is treated as suspect and dropped, so a
 * wedged Chromium can never poison subsequent exports.
 */
export async function exportSlide(
  slide: Slide,
  aspectRatio: AspectRatio
): Promise<Buffer> {
  const { width, height } = DIMENSIONS[aspectRatio];

  // Get inlined font CSS
  const fontFamilies = extractFontFamilies(slide.html);
  const inlinedFontCss = await getInlinedFontCSS(fontFamilies);

  // Inline images
  // ADINATH (canvas layer): when the slide has a canvas layer, the baked
  // overlay <img> is appended to the slide body BEFORE wrapping/inlining, so
  // its /uploads/* src flows through the existing inlineImages step like any
  // other image. Slides without a layer keep the exact previous code path.
  const slideHtmlWithOverlay = slide.canvasLayer
    ? slide.html + overlayImgHtml(slide.canvasLayer)
    : slide.html;
  const inlinedHtml = await inlineImages(slideHtmlWithOverlay);

  // Build self-contained HTML
  const fullHtml = wrapSlideHtml(inlinedHtml, aspectRatio, {
    inlineFontCss: inlinedFontCss,
  });

  // ADINATH: photo slides — this Chromium build (Debian 145, swiftshader)
  // kills the renderer whenever captureScreenshot composites a raster image
  // ("Internal error" / "Target closed", every GPU flag combo tried). So a
  // slide marks its background photo with <img data-oc-photo src="data:...">:
  // the photo is pulled out of the HTML *before* Chromium ever sees it, the
  // veil+text layers are captured over a transparent background, and sharp
  // re-composites photo → veil → text (alpha compositing is associative, so
  // the result matches the live page). Stored slide HTML keeps the photo,
  // so studio previews are unaffected.
  let exportHtml = fullHtml;
  let photoDataUri: string | null = null;
  let photoBlur = 0;
  const photoImg = exportHtml.match(/<img\b[^>]*\bdata-oc-photo\b[^>]*>/);
  if (photoImg) {
    const srcMatch = photoImg[0].match(/\bsrc="(data:image\/[^"]+)"/);
    if (srcMatch) {
      photoDataUri = srcMatch[1];
      const blurMatch = photoImg[0].match(/\bdata-oc-blur="(\d+)"/);
      photoBlur = blurMatch ? parseInt(blurMatch[1], 10) : 0;
      exportHtml = exportHtml.replace(photoImg[0], "");
    }
  }

  // ADINATH (canvas layer): same raster-landmine workaround as data-oc-photo
  // above — this Chromium build crashes compositing raster images inside
  // captureScreenshot, so the baked overlay PNG is pulled out pre-capture and
  // sharp-composited over the result (alpha compositing is associative).
  let canvasDataUri: string | null = null;
  const canvasImg = exportHtml.match(/<img\b[^>]*\bdata-oc-canvas\b[^>]*>/);
  if (canvasImg) {
    const srcMatch = canvasImg[0].match(/\bsrc="(data:image\/[^"]+)"/);
    if (srcMatch) {
      canvasDataUri = srcMatch[1];
      exportHtml = exportHtml.replace(canvasImg[0], "");
    }
  }

  // ADINATH: navigate a temp file:// document instead of page.setContent().
  // Data-URI webfonts never load in setContent() documents (Chromium quirk),
  // so slides silently rendered with fallback fonts and the fonts wait always
  // burned its full timeout. file:// navigation loads data: fonts correctly.
  const tmpFile = path.join(
    os.tmpdir(),
    `oc-export-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.html`
  );
  await writeFile(tmpFile, exportHtml, "utf-8");

  const br = await getBrowser();
  const page = await br.newPage();

  try {
    await page.setViewport({ width, height, deviceScaleFactor: 1 });
    await page.goto(`file://${tmpFile}`, {
      waitUntil: "domcontentloaded",
      timeout: 15000,
    });

    // Wait for fonts that are actually in use; unused faces stay "unloaded"
    // by design, so document.fonts.ready (not a every-face check) is the gate.
    await page
      .waitForFunction(() => document.fonts.status === "loaded", {
        timeout: 8000,
      })
      .catch(() => {
        // Font loading timeout — proceed with whatever loaded
      });
    await new Promise((r) => setTimeout(r, 250)); // rasterization settle

    let screenshotBuffer: Buffer;
    if (photoDataUri) {
      // ADINATH: alpha via two opaque captures. omitBackground
      // (Emulation.setDefaultBackgroundColorOverride) wedges this Chromium
      // build, so: capture over a black backdrop, then over white, and solve
      // per pixel — a = 1 - (B - A)/255, fg = A / a. The photo layer was
      // already stripped pre-navigation, so both captures are cheap text
      // captures that this build handles reliably.
      await page.evaluate(() => {
        const d = document.createElement("div");
        d.id = "oc-backdrop";
        d.style.cssText = "position:fixed;inset:0;z-index:-1;background:#000";
        document.body.appendChild(d);
      });
      const capA = await page.screenshot({
        type: "png",
        clip: { x: 0, y: 0, width, height },
        captureBeyondViewport: false,
      });
      await page.evaluate(() => {
        const d = document.getElementById("oc-backdrop");
        if (d) d.style.background = "#fff";
      });
      const capB = await page.screenshot({
        type: "png",
        clip: { x: 0, y: 0, width, height },
        captureBeyondViewport: false,
      });
      screenshotBuffer = await unmatteBlackWhite(capA, capB, width, height);
    } else {
      screenshotBuffer = Buffer.from(
        await page.screenshot({
          type: "png",
          clip: { x: 0, y: 0, width, height },
          captureBeyondViewport: false,
        })
      );
    }

    exportCount++;

    // Post-process with Sharp: enforce sRGB; re-composite photo base if any,
    // then the canvas overlay on top (both pulled pre-capture above).
    // ADINATH: no-canvas slides keep the exact pre-canvas composite branch.
    const rawCanvasBuffer = canvasDataUri
      ? Buffer.from(canvasDataUri.split(",")[1], "base64")
      : null;
    // ADINATH (canvas layer): a slide's aspect ratio can change after the
    // overlay was baked (e.g. 1080x1920 layer on a 1080x1080 slide). Sharp
    // composite requires equal-or-smaller dimensions — resize to slide dims
    // (matching preview's stretch-to-fill) only when they differ, so
    // matching-dimension composites stay pixel-exact.
    let canvasLayerBuffer: Buffer | null = rawCanvasBuffer;
    if (rawCanvasBuffer) {
      try {
        const overlayMeta = await sharp(rawCanvasBuffer).metadata();
        if (overlayMeta.width !== width || overlayMeta.height !== height) {
          canvasLayerBuffer = await sharp(rawCanvasBuffer)
            .resize(width, height, { fit: "fill" })
            .png()
            .toBuffer();
        }
      } catch {
        // Degrade to the raw overlay if metadata inspection fails.
      }
    }
    const base = photoDataUri
      ? await (photoBlur > 0
          ? sharp(Buffer.from(photoDataUri.split(",")[1], "base64"))
              .resize(width, height, { fit: "cover" })
              .blur(photoBlur)
          : sharp(Buffer.from(photoDataUri.split(",")[1], "base64")).resize(width, height, { fit: "cover" })
        )
          .png()
          .toBuffer()
      : null;
    const processed = await (base
      ? sharp(base).composite(
          canvasLayerBuffer
            ? [
                { input: screenshotBuffer },
                { input: canvasLayerBuffer },
              ]
            : [{ input: screenshotBuffer }]
        )
      : canvasLayerBuffer
        ? sharp(screenshotBuffer).composite([{ input: canvasLayerBuffer }])
        : sharp(screenshotBuffer)
    )
      .toColorspace("srgb")
      .png()
      .toBuffer();

    return processed;
  } catch (err) {
    await destroyBrowser();
    throw err;
  } finally {
    await page.close().catch(() => {});
    await rm(tmpFile, { force: true }).catch(() => {});
  }
}

/**
 * Export all slides of a carousel to PNG buffers.
 * ADINATH: sequential (CONCURRENCY=1) — concurrent batches wedge the CDP
 * connection in this environment; sequential pages are ~200ms each.
 * A failed slide still retries once with a freshly launched browser.
 */
export async function exportAllSlides(
  slides: Slide[],
  aspectRatio: AspectRatio,
  onProgress?: (current: number, total: number) => void
): Promise<{ name: string; buffer: Buffer }[]> {
  const results: { name: string; buffer: Buffer }[] = [];
  const CONCURRENCY = 1;

  for (let i = 0; i < slides.length; i += CONCURRENCY) {
    const batch = slides.slice(i, i + CONCURRENCY);
    let batchResults: { name: string; buffer: Buffer }[];
    try {
      batchResults = await Promise.all(
        batch.map(async (slide, batchIdx) => {
          const idx = i + batchIdx;
          const buffer = await exportSlide(slide, aspectRatio);
          onProgress?.(idx + 1, slides.length);
          return { name: `slide-${idx + 1}.png`, buffer };
        })
      );
    } catch {
      // Retry once, sequentially — fresh browser, one page at a time.
      batchResults = [];
      for (let batchIdx = 0; batchIdx < batch.length; batchIdx++) {
        const idx = i + batchIdx;
        const buffer = await exportSlide(batch[batchIdx], aspectRatio);
        onProgress?.(idx + 1, slides.length);
        batchResults.push({ name: `slide-${idx + 1}.png`, buffer });
      }
    }
    results.push(...batchResults);
  }

  return results;
}
