// Portions Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) - see LICENSE for original authors
// SPDX-License-Identifier: MIT
// id: er-00809c4b

export type CanvasNodeType = "text" | "image";

export type CanvasTextAlign = "left" | "center" | "right";

interface CanvasNodeBase {
  id: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  rotation: number;
  z: number;
  opacity?: number;
}

export interface CanvasTextNode extends CanvasNodeBase {
  type: "text";
  text: string;
  fontSize: number;
  fill: string;
  align: CanvasTextAlign;
}

export interface CanvasImageNode extends CanvasNodeBase {
  type: "image";
  src: string;
}

export type CanvasNode = CanvasTextNode | CanvasImageNode;

export interface CanvasScene {
  version: 1;
  nodes: CanvasNode[];
}
