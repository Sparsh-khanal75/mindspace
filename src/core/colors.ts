import type { MindMap, NodeId } from "./types";

/** Branch palette, tuned for contrast on both light and dark canvases. */
export const PALETTE = [
  "#6366f1", // indigo
  "#14b8a6", // teal
  "#f59e0b", // amber
  "#ec4899", // pink
  "#22c55e", // green
  "#0ea5e9", // sky
  "#f97316", // orange
  "#a855f7", // purple
] as const;

export const ROOT_COLOR = "#0f172a";

/** The colour a node renders with: its own, else its nearest coloured ancestor's. */
export function effectiveColor(map: MindMap, id: NodeId): string {
  let current = map.nodes[id];
  while (current) {
    if (current.color) return current.color;
    if (current.parentId === null) return ROOT_COLOR;
    current = map.nodes[current.parentId];
  }
  return ROOT_COLOR;
}

/** Palette colour for the n-th first-level branch. */
export function branchColor(index: number): string {
  return PALETTE[index % PALETTE.length]!;
}
