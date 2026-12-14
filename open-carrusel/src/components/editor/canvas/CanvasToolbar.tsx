// Portions Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - see LICENSE for original authors
// SPDX-License-Identifier: MIT
// id: er-00809c4b
"use client";

import type { CanvasNode } from "@/types/canvas";
import { Button } from "@/components/ui/button";
import {
  Type,
  ImagePlus,
  Trash2,
  ArrowUp,
  ArrowDown,
} from "lucide-react";

interface CanvasToolbarProps {
  hasSelection: boolean;
  selectedNode: CanvasNode | null;
  onAddText: () => void;
  onAddImage: (file: File) => void;
  onDeleteNode: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onUpdateNode: (updates: Partial<CanvasNode>) => void;
}

export function CanvasToolbar({
  hasSelection,
  selectedNode,
  onAddText,
  onAddImage,
  onDeleteNode,
  onMoveUp,
  onMoveDown,
  onUpdateNode,
}: CanvasToolbarProps) {
  const textNode = selectedNode?.type === "text" ? selectedNode : null;

  return (
    <div
      data-oc-canvas-toolbar
      className="flex items-center gap-2 px-4 py-2 border-b border-border bg-surface flex-wrap"
    >
      <Button
        variant="outline"
        size="sm"
        onClick={onAddText}
        data-oc-canvas-add-text
      >
        <Type className="h-3.5 w-3.5" />
        Add text
      </Button>
      <label data-oc-canvas-add-image>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          data-oc-canvas-image-input
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onAddImage(file);
            e.target.value = "";
          }}
        />
        <span className="oc-press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-border bg-transparent hover:bg-muted text-foreground h-8 rounded-md px-3 text-xs font-medium cursor-pointer">
          <ImagePlus className="h-3.5 w-3.5" />
          Add image
        </span>
      </label>

      <div className="w-px h-5 bg-border mx-1" />

      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        disabled={!hasSelection}
        onClick={onMoveUp}
        aria-label="Bring forward"
        title="Bring forward"
      >
        <ArrowUp className="h-3.5 w-3.5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        disabled={!hasSelection}
        onClick={onMoveDown}
        aria-label="Send backward"
        title="Send backward"
      >
        <ArrowDown className="h-3.5 w-3.5" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        disabled={!hasSelection}
        onClick={onDeleteNode}
        aria-label="Delete node"
        title="Delete node"
        data-oc-canvas-delete-node
      >
        <Trash2 className="h-3.5 w-3.5" />
      </Button>

      {textNode && (
        <>
          <div className="w-px h-5 bg-border mx-1" />
          <input
            type="text"
            value={textNode.text}
            onChange={(e) => onUpdateNode({ text: e.target.value })}
            placeholder="Text"
            className="h-8 px-2 text-xs rounded-md border border-border bg-background w-40"
            aria-label="Text content"
          />
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            Size
            <input
              type="number"
              min={8}
              max={400}
              value={textNode.fontSize}
              onChange={(e) =>
                onUpdateNode({ fontSize: Math.max(8, Number(e.target.value) || 8) })
              }
              className="h-8 w-16 px-2 text-xs rounded-md border border-border bg-background"
              aria-label="Font size"
            />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            Color
            <input
              type="color"
              value={textNode.fill}
              onChange={(e) => onUpdateNode({ fill: e.target.value })}
              className="h-8 w-8 p-0.5 rounded-md border border-border bg-background cursor-pointer"
              aria-label="Text color"
            />
          </label>
          <select
            value={textNode.align}
            onChange={(e) =>
              onUpdateNode({ align: e.target.value as "left" | "center" | "right" })
            }
            className="h-8 px-2 text-xs rounded-md border border-border bg-background"
            aria-label="Text alignment"
          >
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </select>
        </>
      )}
    </div>
  );
}
