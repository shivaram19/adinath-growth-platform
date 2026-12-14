// Portions Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - see LICENSE for original authors
// SPDX-License-Identifier: MIT
// id: er-00809c4b
import { NextResponse } from "next/server";
import { getCarousel, updateSlide } from "@/lib/carousels";
import {
  canvasPngUrl,
  readScene,
  writeScene,
  writePng,
  deleteCanvasFiles,
  MAX_PNG_BYTES,
} from "@/lib/canvas-layer";
import { now } from "@/lib/utils";
import type { CanvasScene } from "@/types/canvas";
import type { CanvasLayerMeta } from "@/types/carousel";

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function isValidScene(scene: unknown): scene is CanvasScene {
  if (!scene || typeof scene !== "object") return false;
  const s = scene as Record<string, unknown>;
  if (s.version !== 1) return false;
  if (!Array.isArray(s.nodes)) return false;
  return s.nodes.every((n) => {
    if (!n || typeof n !== "object") return false;
    const node = n as Record<string, unknown>;
    if (typeof node.id !== "string") return false;
    if (node.type !== "text" && node.type !== "image") return false;
    if (typeof node.x !== "number" || typeof node.y !== "number") return false;
    if (typeof node.rotation !== "number" || typeof node.z !== "number") return false;
    if (node.type === "image") return typeof node.src === "string";
    if (typeof node.text !== "string") return false;
    if (typeof node.fontSize !== "number" || !Number.isFinite(node.fontSize)) return false;
    if (typeof node.fill !== "string") return false;
    return node.align === "left" || node.align === "center" || node.align === "right";
  });
}

/** Read pixel dimensions from the PNG IHDR chunk (offset 16, big-endian). */
function pngDimensions(png: Buffer): { width: number; height: number } | null {
  if (png.length < 24 || png.toString("ascii", 12, 16) !== "IHDR") return null;
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  if (!width || !height) return null;
  return { width, height };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; slideId: string }> }
) {
  const { id, slideId } = await params;
  const carousel = await getCarousel(id);
  const slide = carousel?.slides.find((s) => s.id === slideId);
  if (!carousel || !slide) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const scene = await readScene(slideId);
  return NextResponse.json({ scene, canvasLayer: slide.canvasLayer ?? null });
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string; slideId: string }> }
) {
  const { id, slideId } = await params;
  try {
    const carousel = await getCarousel(id);
    const slide = carousel?.slides.find((s) => s.id === slideId);
    if (!carousel || !slide) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const body = await request.json();
    const { scene, pngDataUrl } = body as {
      scene?: unknown;
      pngDataUrl?: string;
    };

    if (!isValidScene(scene)) {
      return NextResponse.json({ error: "Invalid scene" }, { status: 400 });
    }

    if (
      typeof pngDataUrl !== "string" ||
      !pngDataUrl.startsWith("data:image/png;base64,")
    ) {
      return NextResponse.json(
        { error: "pngDataUrl must be a PNG data URL" },
        { status: 400 }
      );
    }

    const pngBuffer = Buffer.from(pngDataUrl.split(",")[1], "base64");
    if (pngBuffer.length === 0 || pngBuffer.length > MAX_PNG_BYTES) {
      return NextResponse.json(
        { error: `PNG must be 1 byte – ${MAX_PNG_BYTES} bytes` },
        { status: 400 }
      );
    }
    if (!PNG_MAGIC.every((b, i) => pngBuffer[i] === b)) {
      return NextResponse.json(
        { error: "Decoded payload is not a PNG" },
        { status: 400 }
      );
    }
    const dims = pngDimensions(pngBuffer);
    if (!dims) {
      return NextResponse.json({ error: "Invalid PNG IHDR" }, { status: 400 });
    }

    const hadLayer = Boolean(slide.canvasLayer);
    try {
      // Atomic writes: scene first, then PNG via tmp+rename so the live PNG is
      // never truncated mid-write.
      await writeScene(slideId, scene);
      await writePng(slideId, pngBuffer);

      const meta: CanvasLayerMeta = {
        pngUrl: canvasPngUrl(slideId),
        updatedAt: now(),
        width: dims.width,
        height: dims.height,
      };
      const updated = await updateSlide(id, slideId, { canvasLayer: meta });
      if (!updated) {
        if (!hadLayer) await deleteCanvasFiles(slideId);
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }
      return NextResponse.json(updated);
    } catch (err) {
      if (!hadLayer) await deleteCanvasFiles(slideId).catch(() => {});
      throw err;
    }
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; slideId: string }> }
) {
  const { id, slideId } = await params;
  const carousel = await getCarousel(id);
  const slide = carousel?.slides.find((s) => s.id === slideId);
  if (!carousel || !slide) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await updateSlide(id, slideId, { canvasLayer: null });
  await deleteCanvasFiles(slideId);
  return NextResponse.json({ success: true });
}
