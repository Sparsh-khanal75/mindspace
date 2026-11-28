/** Spatial keyboard navigation that follows what the user sees on the canvas. */
import type { Layout } from "./layout";
import type { MindMap, NodeId } from "./types";

export type Direction = "up" | "down" | "left" | "right";

export function navigate(map: MindMap, view: Layout, id: NodeId, dir: Direction): NodeId {
  const node = map.nodes[id];
  const placed = view.nodes[id];
  if (!node || !placed) return id;

  const visibleKids = (nid: NodeId) => (map.nodes[nid]!.collapsed ? [] : map.nodes[nid]!.children.filter((c) => view.nodes[c]));
  const nearest = (ids: NodeId[]) => {
    const cy = placed.y + placed.height / 2;
    let best: NodeId | undefined;
    let bestDist = Infinity;
    for (const c of ids) {
      const p = view.nodes[c]!;
      const d = Math.abs(p.y + p.height / 2 - cy);
      if (d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  };

  if (node.parentId === null) {
    if (dir === "up" || dir === "down") return id;
    const side = dir === "right" ? "right" : "left";
    return nearest(visibleKids(id).filter((c) => view.nodes[c]!.side === side)) ?? id;
  }

  const outward = placed.side === "right" ? "right" : "left";
  if (dir === outward) return nearest(visibleKids(id)) ?? id;
  if (dir === "left" || dir === "right") return node.parentId;

  // up/down: previous/next visible node at the same depth on the same side (crosses parents)
  const peers = Object.values(view.nodes)
    .filter((p) => p.depth === placed.depth && p.side === placed.side)
    .sort((a, b) => a.y - b.y);
  const i = peers.findIndex((p) => p.id === id);
  const next = peers[dir === "up" ? i - 1 : i + 1];
  return next ? next.id : id;
}
