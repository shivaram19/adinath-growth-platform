// Portions Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - see LICENSE for original authors
// SPDX-License-Identifier: MIT
// id: er-00809c4b
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Stage, Layer, Text, Image as KonvaImage, Transformer } from "react-konva";
import type Konva from "konva";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CanvasToolbar } from "./CanvasToolbar";
import type { AspectRatio } from "@/types/carousel";
import { DIMENSIONS } from "@/types/carousel";
import type { CanvasNode, CanvasScene, CanvasImageNode } from "@/types/canvas";
import { generateId } from "@/lib/utils";

interface CanvasLayerEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  carouselId: string;
  slideId: string | null;
  slideNumber: number;
  aspectRatio: AspectRatio;
  onSaved?: () => void;
  onDeleted?: () => void;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function useHtmlImage(src: string | undefined): HTMLImageElement | null {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [prevSrc, setPrevSrc] = useState(src);
  if (prevSrc !== src) {
    setPrevSrc(src);
    setImg(null);
  }
  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    loadHtmlImage(src)
      .then((el) => {
        if (!cancelled) setImg(el);
      })
      .catch(() => {
        if (!cancelled) setImg(null);
      });
    return () => {
      cancelled = true;
    };
  }, [src]);
  return img;
}

function normalizeNode(raw: unknown): CanvasNode | null {
  if (!raw || typeof raw !== "object") return null;
  const n = raw as Record<string, unknown>;
  if (typeof n.id !== "string") return null;
  if (n.type !== "text" && n.type !== "image") return null;
  if (typeof n.x !== "number" || typeof n.y !== "number") return null;
  const base = {
    id: n.id,
    x: n.x,
    y: n.y,
    rotation: typeof n.rotation === "number" ? n.rotation : 0,
    z: typeof n.z === "number" ? n.z : 0,
    width: typeof n.width === "number" ? n.width : undefined,
    height: typeof n.height === "number" ? n.height : undefined,
    opacity: typeof n.opacity === "number" ? n.opacity : undefined,
  };
  if (n.type === "image") {
    if (typeof n.src !== "string") return null;
    return { ...base, type: "image", src: n.src };
  }
  if (typeof n.text !== "string") return null;
  return {
    ...base,
    type: "text",
    text: n.text,
    fontSize: typeof n.fontSize === "number" ? n.fontSize : 48,
    fill: typeof n.fill === "string" ? n.fill : "#111111",
    align: n.align === "left" || n.align === "right" ? n.align : "center",
    width: base.width ?? 320,
  };
}

function CanvasImageShape({
  node,
  onSelect,
  onDragEnd,
  onTransformEnd,
  shapeRef,
}: {
  node: CanvasImageNode;
  onSelect: () => void;
  onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onTransformEnd: (e: Konva.KonvaEventObject<Event>) => void;
  shapeRef: (node: Konva.Node | null) => void;
}) {
  const img = useHtmlImage(node.src);
  return (
    <KonvaImage
      ref={shapeRef as never}
      image={img ?? undefined}
      x={node.x}
      y={node.y}
      width={node.width ?? 400}
      height={node.height ?? 300}
      rotation={node.rotation}
      opacity={node.opacity ?? 1}
      draggable
      onClick={onSelect}
      onTap={onSelect}
      onDragEnd={onDragEnd}
      onTransformEnd={onTransformEnd}
    />
  );
}

export function CanvasLayerEditor({
  open,
  onOpenChange,
  carouselId,
  slideId,
  slideNumber,
  aspectRatio,
  onSaved,
  onDeleted,
}: CanvasLayerEditorProps) {
  const { width: slideW, height: slideH } = DIMENSIONS[aspectRatio];
  const [nodes, setNodes] = useState<CanvasNode[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);

  // Render-time compare-and-reset when the edited slide changes.
  const [prevKey, setPrevKey] = useState<string | null>(null);
  const sceneKey = open ? `${carouselId}/${slideId}` : null;
  if (prevKey !== sceneKey) {
    setPrevKey(sceneKey);
    setNodes([]);
    setSelectedId(null);
  }

  const stageRef = useRef<Konva.Stage | null>(null);
  const trRef = useRef<Konva.Transformer | null>(null);
  const shapeMapRef = useRef<Map<string, Konva.Node>>(new Map());
  const shapeRefFns = useRef<Map<string, (n: Konva.Node | null) => void>>(new Map());
  const containerRef = useRef<HTMLDivElement | null>(null);
  const resizeObsRef = useRef<ResizeObserver | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);

  // Fit-to-container measurement lives in a callback ref (commit phase): the
  // Radix portal + StrictMode combo can leave containerRef un-attached when a
  // [open]-keyed effect would first run, so effects are not reliable here.
  const setContainerRef = useCallback(
    (el: HTMLDivElement | null) => {
      containerRef.current = el;
      resizeObsRef.current?.disconnect();
      resizeObsRef.current = null;
      if (!el || !open) return;
      const measure = () => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setDims({ w: rect.width, h: rect.height });
        }
      };
      const obs = new ResizeObserver(measure);
      obs.observe(el);
      resizeObsRef.current = obs;
      measure();
    },
    [open]
  );

  const setShapeRef = useCallback((id: string) => {
    let fn = shapeRefFns.current.get(id);
    if (!fn) {
      fn = (node: Konva.Node | null) => {
        if (node) shapeMapRef.current.set(id, node);
        else shapeMapRef.current.delete(id);
      };
      shapeRefFns.current.set(id, fn);
    }
    return fn;
  }, []);

  // Load the persisted scene when the editor opens.
  useEffect(() => {
    if (!open || !slideId) return;
    let cancelled = false;
    setLoading(true);
    fetch(`/api/carousels/${carouselId}/slides/${slideId}/canvas`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { scene?: CanvasScene } | null) => {
        if (cancelled || !data?.scene) return;
        const loaded = (data.scene.nodes ?? [])
          .map(normalizeNode)
          .filter((n): n is CanvasNode => n !== null);
        setNodes(loaded);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, slideId, carouselId]);

  // Transformer attach: callback ref + effect (vendored-eslint compliant).
  useEffect(() => {
    const tr = trRef.current;
    if (!tr) return;
    const selected = selectedId ? shapeMapRef.current.get(selectedId) : undefined;
    const current = tr.nodes();
    if (selected) {
      if (current.length !== 1 || current[0] !== selected) tr.nodes([selected]);
    } else if (current.length !== 0) {
      tr.nodes([]);
    }
    tr.getLayer()?.batchDraw();
  });

  const updateNode = useCallback((id: string, updates: Partial<CanvasNode>) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === id ? ({ ...n, ...updates } as CanvasNode) : n))
    );
  }, []);

  const deleteNode = useCallback((id: string) => {
    setNodes((prev) => prev.filter((n) => n.id !== id));
    setSelectedId((prev) => (prev === id ? null : prev));
  }, []);

  // Delete key removes the selected node (window listener, active only while open).
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        deleteNode(selectedId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, selectedId, deleteNode]);

  const nextZ = useCallback(
    () => nodes.reduce((max, n) => Math.max(max, n.z), 0) + 1,
    [nodes]
  );

  const handleAddText = useCallback(() => {
    const id = generateId();
    setNodes((prev) => [
      ...prev,
      {
        id,
        type: "text",
        text: "Your text",
        x: Math.round(slideW / 2 - 160),
        y: Math.round(slideH / 2 - 40),
        width: 320,
        fontSize: 48,
        fill: "#111111",
        align: "center",
        rotation: 0,
        z: nextZ(),
      },
    ]);
    setSelectedId(id);
  }, [slideW, slideH, nextZ]);

  const handleAddImage = useCallback(
    async (file: File) => {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: form });
      if (!res.ok) return;
      const data = (await res.json()) as { url?: string };
      if (!data.url) return;
      const width = 400;
      let height = 300;
      try {
        const img = await loadHtmlImage(data.url);
        if (img.naturalWidth > 0) {
          height = Math.max(10, Math.round((img.naturalHeight / img.naturalWidth) * width));
        }
      } catch {
        // keep defaults
      }
      const id = generateId();
      setNodes((prev) => [
        ...prev,
        {
          id,
          type: "image",
          src: data.url as string,
          x: Math.round(slideW / 2 - width / 2),
          y: Math.round(slideH / 2 - height / 2),
          width,
          height,
          rotation: 0,
          z: nextZ(),
        },
      ]);
      setSelectedId(id);
    },
    [slideW, slideH, nextZ]
  );

  const moveZ = useCallback(
    (id: string, delta: 1 | -1) => {
      setNodes((prev) => {
        const sorted = [...prev].sort((a, b) => a.z - b.z);
        const idx = sorted.findIndex((n) => n.id === id);
        const swapIdx = idx + delta;
        if (idx === -1 || swapIdx < 0 || swapIdx >= sorted.length) return prev;
        const a = sorted[idx];
        const b = sorted[swapIdx];
        return prev.map((n) =>
          n.id === a.id ? { ...n, z: b.z } : n.id === b.id ? { ...n, z: a.z } : n
        );
      });
    },
    []
  );

  const handleDragEnd = useCallback(
    (node: CanvasNode) => (e: Konva.KonvaEventObject<DragEvent>) => {
      updateNode(node.id, { x: e.target.x(), y: e.target.y() });
    },
    [updateNode]
  );

  const handleTransformEnd = useCallback(
    (node: CanvasNode) => (e: Konva.KonvaEventObject<Event>) => {
      const shape = e.target;
      const sx = shape.scaleX();
      const sy = shape.scaleY();
      const updates: Partial<CanvasNode> = {
        x: shape.x(),
        y: shape.y(),
        rotation: shape.rotation(),
      };
      if (node.type === "text") {
        updates.width = Math.max(30, Math.round((node.width ?? 320) * sx));
        (updates as { fontSize?: number }).fontSize = Math.max(
          8,
          Math.round(node.fontSize * sy)
        );
      } else {
        updates.width = Math.max(10, Math.round((node.width ?? 400) * sx));
        updates.height = Math.max(10, Math.round((node.height ?? 300) * sy));
      }
      shape.scale({ x: 1, y: 1 });
      updateNode(node.id, updates);
    },
    [updateNode]
  );

  const selectedNode = nodes.find((n) => n.id === selectedId) ?? null;

  const handleSave = useCallback(async () => {
    const stage = stageRef.current;
    if (!stage || !slideId || saving) return;
    setSaving(true);
    try {
      // Detach the Transformer so its handles are not baked into the PNG.
      const tr = trRef.current;
      const prevNodes = tr ? tr.nodes() : [];
      if (tr) {
        tr.nodes([]);
        tr.getLayer()?.batchDraw();
      }
      let pngDataUrl: string;
      try {
        pngDataUrl = stage.toDataURL({ pixelRatio: 1, mimeType: "image/png" });
      } finally {
        if (tr) {
          tr.nodes(prevNodes);
          tr.getLayer()?.batchDraw();
        }
      }
      const scene: CanvasScene = { version: 1, nodes };
      const res = await fetch(
        `/api/carousels/${carouselId}/slides/${slideId}/canvas`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scene, pngDataUrl }),
        }
      );
      if (!res.ok) throw new Error("save failed");
      onSaved?.();
      onOpenChange(false);
    } catch {
      // surface failure by keeping the editor open; Save stays enabled
    } finally {
      setSaving(false);
    }
  }, [carouselId, slideId, nodes, saving, onSaved, onOpenChange]);

  const handleClear = useCallback(async () => {
    if (!slideId) return;
    await fetch(`/api/carousels/${carouselId}/slides/${slideId}/canvas`, {
      method: "DELETE",
    }).catch(() => {});
    setNodes([]);
    setSelectedId(null);
    onDeleted?.();
    onOpenChange(false);
  }, [carouselId, slideId, onDeleted, onOpenChange]);

  const scale =
    dims && dims.w > 0 && dims.h > 0
      ? Math.min(dims.w / slideW, dims.h / slideH)
      : 0;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay data-oc-overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content
          data-oc-canvas-editor
          className="fixed inset-0 z-50 flex flex-col bg-background"
        >
          <Dialog.Title className="sr-only">
            Canvas layer — slide {slideNumber}
          </Dialog.Title>
          <Dialog.Description className="sr-only">
            Freeform text and image overlay for slide {slideNumber}
          </Dialog.Description>

          {/* Header */}
          <div className="h-12 border-b border-border flex items-center px-4 gap-3 shrink-0">
            <span className="text-sm font-semibold">
              Canvas layer — Slide {slideNumber}
            </span>
            {loading && (
              <span className="text-xs text-muted-foreground">Loading…</span>
            )}
            <div className="flex-1" />
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onOpenChange(false)}
              aria-label="Close canvas editor"
              title="Close"
              data-oc-canvas-close
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <CanvasToolbar
            hasSelection={selectedNode !== null}
            selectedNode={selectedNode}
            onAddText={handleAddText}
            onAddImage={handleAddImage}
            onDeleteNode={() => selectedId && deleteNode(selectedId)}
            onMoveUp={() => selectedId && moveZ(selectedId, 1)}
            onMoveDown={() => selectedId && moveZ(selectedId, -1)}
            onUpdateNode={(updates) => selectedId && updateNode(selectedId, updates)}
          />

          {/* Stage area */}
          <div
            ref={setContainerRef}
            className="flex-1 min-h-0 flex items-center justify-center overflow-hidden bg-muted/40"
            style={{
              backgroundImage:
                "repeating-conic-gradient(#e5e7eb 0% 25%, #ffffff 0% 50%)",
              backgroundSize: "24px 24px",
            }}
          >
            {scale > 0 && (
              <div
                style={{
                  width: Math.floor(slideW * scale),
                  height: Math.floor(slideH * scale),
                  overflow: "hidden",
                  boxShadow: "0 4px 24px rgba(0,0,0,0.2)",
                }}
              >
                <Stage
                  ref={stageRef}
                  width={slideW}
                  height={slideH}
                  scaleX={scale}
                  scaleY={scale}
                  onMouseDown={(e) => {
                    if (e.target === e.target.getStage()) setSelectedId(null);
                  }}
                  onTouchStart={(e) => {
                    if (e.target === e.target.getStage()) setSelectedId(null);
                  }}
                >
                  <Layer>
                    {[...nodes]
                      .sort((a, b) => a.z - b.z)
                      .map((node) =>
                        node.type === "text" ? (
                          <Text
                            key={node.id}
                            ref={setShapeRef(node.id) as never}
                            x={node.x}
                            y={node.y}
                            text={node.text}
                            fontSize={node.fontSize}
                            fontStyle="bold"
                            fill={node.fill}
                            align={node.align}
                            width={node.width ?? 320}
                            rotation={node.rotation}
                            opacity={node.opacity ?? 1}
                            draggable
                            onClick={() => setSelectedId(node.id)}
                            onTap={() => setSelectedId(node.id)}
                            onDragEnd={handleDragEnd(node)}
                            onTransformEnd={handleTransformEnd(node)}
                          />
                        ) : (
                          <CanvasImageShape
                            key={node.id}
                            node={node}
                            shapeRef={setShapeRef(node.id)}
                            onSelect={() => setSelectedId(node.id)}
                            onDragEnd={handleDragEnd(node)}
                            onTransformEnd={handleTransformEnd(node)}
                          />
                        )
                      )}
                    <Transformer
                      ref={trRef}
                      rotateEnabled
                      flipEnabled={false}
                      ignoreStroke
                    />
                  </Layer>
                </Stage>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="h-14 border-t border-border flex items-center justify-end px-4 gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={handleClear}
              disabled={!slideId}
              data-oc-canvas-clear
            >
              Clear layer
            </Button>
            <Button
              variant="accent"
              size="sm"
              onClick={handleSave}
              disabled={saving || !slideId}
              data-oc-canvas-save
            >
              {saving ? "Saving…" : "Save canvas"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
