/**
 * Balanced two-sided tidy-tree layout. The root sits at the origin; first-level
 * branches grow left or right, and every subtree gets a vertical band tall enough
 * for all of its visible descendants so nothing overlaps.
 */
import { effectiveColor } from "./colors";
import { measure, type NodeMetrics } from "./measure";
import type { MindMap, NodeId, PlacedNode, Side } from "./types";

export const H_GAP = 50;
export const V_GAP = 14;

export interface Layout {
  nodes: Record<NodeId, PlacedNode & { metrics: NodeMetrics }>;
  edges: { from: NodeId; to: NodeId; color: string }[];
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
}

export function layout(map: MindMap): Layout {
  const metrics = new Map<NodeId, NodeMetrics>();
  const band = new Map<NodeId, number>();
  const out: Layout = { nodes: {}, edges: [], bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 } };

  const visibleChildren = (id: NodeId): NodeId[] => {
    const n = map.nodes[id]!;
    return n.collapsed ? [] : n.children.filter((c) => map.nodes[c]);
  };

  const measureTree = (id: NodeId, depth: number): number => {
    const m = measure(map.nodes[id]!.text, depth);
    metrics.set(id, m);
    const kids = visibleChildren(id);
    const kidsHeight = kids.reduce((sum, c) => sum + measureTree(c, depth + 1), 0) + V_GAP * Math.max(0, kids.length - 1);
    const h = Math.max(m.height, kidsHeight);
    band.set(id, h);
    return h;
  };

  const place = (id: NodeId, depth: number, side: Side, edgeX: number, top: number): void => {
    const m = metrics.get(id)!;
    const h = band.get(id)!;
    const x = side === "right" ? edgeX : edgeX - m.width;
    const y = top + (h - m.height) / 2;
    out.nodes[id] = { id, x, y, width: m.width, height: m.height, depth, side, color: effectiveColor(map, id), metrics: m };
    const kids = visibleChildren(id);
    const kidsHeight = kids.reduce((s, c) => s + band.get(c)!, 0) + V_GAP * Math.max(0, kids.length - 1);
    let cursor = top + (h - kidsHeight) / 2;
    const nextEdge = side === "right" ? x + m.width + H_GAP : x - H_GAP;
    for (const c of kids) {
      place(c, depth + 1, side, nextEdge, cursor);
      out.edges.push({ from: id, to: c, color: effectiveColor(map, c) });
      cursor += band.get(c)! + V_GAP;
    }
  };

  const root = map.nodes[map.rootId]!;
  const rm = measure(root.text, 0);
  metrics.set(root.id, rm);
  const rootBox = { x: -rm.width / 2, y: -rm.height / 2 };
  out.nodes[root.id] = { id: root.id, ...rootBox, width: rm.width, height: rm.height, depth: 0, side: "center", color: effectiveColor(map, root.id), metrics: rm };

  if (!root.collapsed) {
    for (const side of ["right", "left"] as const) {
      const kids = root.children.filter((c) => map.nodes[c] && (map.nodes[c]!.side ?? "right") === side);
      const heights = kids.map((c) => measureTree(c, 1));
      const total = heights.reduce((a, b) => a + b, 0) + V_GAP * Math.max(0, kids.length - 1);
      let cursor = -total / 2;
      const edge = side === "right" ? rootBox.x + rm.width + H_GAP * 1.4 : rootBox.x - H_GAP * 1.4;
      kids.forEach((c, i) => {
        place(c, 1, side, edge, cursor);
        out.edges.push({ from: root.id, to: c, color: effectiveColor(map, c) });
        cursor += heights[i]! + V_GAP;
      });
    }
  }

  const all = Object.values(out.nodes);
  out.bounds = {
    minX: Math.min(...all.map((n) => n.x)),
    minY: Math.min(...all.map((n) => n.y)),
    maxX: Math.max(...all.map((n) => n.x + n.width)),
    maxY: Math.max(...all.map((n) => n.y + n.height)),
  };
  return out;
}

/** Smooth cubic edge from the parent's outer side to the child's inner side. */
export function edgePath(parent: PlacedNode, child: PlacedNode): string {
  const toRight = child.x >= parent.x + parent.width / 2;
  const x1 = toRight ? parent.x + parent.width : parent.x;
  const y1 = parent.y + parent.height / 2;
  const x2 = toRight ? child.x : child.x + child.width;
  const y2 = child.y + child.height / 2;
  const dx = (x2 - x1) * 0.5;
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}

/**
 * Curved path for a cross-link between two arbitrary nodes. The curve bows
 * perpendicular to the straight line, away from the root, so links between
 * stacked siblings stay visible instead of running along the tree edges.
 */
export function linkPath(a: PlacedNode, b: PlacedNode): string {
  const x1 = a.x + a.width / 2;
  const y1 = a.y + a.height / 2;
  const x2 = b.x + b.width / 2;
  const y2 = b.y + b.height / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy) || 1;
  let nx = -dy / dist;
  let ny = dx / dist;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  // point the bulge away from the root (origin)
  if (nx * mx + ny * my < 0) {
    nx = -nx;
    ny = -ny;
  }
  // A quadratic curve peaks at half the control offset, so bowing by more than the
  // node width keeps the link clear of the boxes it connects.
  const bow = Math.max(dist * 0.35, Math.max(a.width, b.width) + 40);
  return `M ${x1} ${y1} Q ${mx + nx * bow} ${my + ny * bow}, ${x2} ${y2}`;
}
