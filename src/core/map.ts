/**
 * Pure, immutable operations on a mind map. Every function returns a new map and
 * never mutates its input, which makes undo/redo a matter of keeping old values.
 */
import { branchColor } from "./colors";
import { newId } from "./id";
import type { CrossLink, MindMap, MindNode, NodeId, Side } from "./types";

export class MapError extends Error {}

const now = () => new Date().toISOString();

export function createMap(title = "Untitled map"): MindMap {
  const rootId = newId();
  const ts = now();
  return {
    version: 1,
    id: newId("m"),
    title,
    rootId,
    nodes: { [rootId]: { id: rootId, text: title, parentId: null, children: [], collapsed: false } },
    links: [],
    createdAt: ts,
    updatedAt: ts,
  };
}

export function getNode(map: MindMap, id: NodeId): MindNode {
  const node = map.nodes[id];
  if (!node) throw new MapError(`unknown node ${id}`);
  return node;
}

function withNodes(map: MindMap, changes: Record<NodeId, MindNode | undefined>): MindMap {
  const nodes = { ...map.nodes };
  for (const [id, node] of Object.entries(changes)) {
    if (node) nodes[id] = node;
    else delete nodes[id];
  }
  return { ...map, nodes, updatedAt: now() };
}

function sideFor(map: MindMap): Side {
  const root = getNode(map, map.rootId);
  const right = root.children.filter((c) => map.nodes[c]?.side !== "left").length;
  const left = root.children.length - right;
  return right > left ? "left" : "right";
}

/** Add a child under `parentId` (at `index`, default last). Returns the new map and node id. */
export function addChild(
  map: MindMap,
  parentId: NodeId,
  text = "New idea",
  index?: number,
): { map: MindMap; id: NodeId } {
  const parent = getNode(map, parentId);
  const id = newId();
  const isBranch = parent.parentId === null;
  const node: MindNode = { id, text, parentId, children: [], collapsed: false };
  if (isBranch) {
    node.side = sideFor(map);
    node.color = branchColor(parent.children.length);
  }
  const children = [...parent.children];
  children.splice(index ?? children.length, 0, id);
  return { map: withNodes(map, { [id]: node, [parentId]: { ...parent, children, collapsed: false } }), id };
}

/** Add a sibling right after `id`. On the root this adds a child instead. */
export function addSibling(map: MindMap, id: NodeId, text = "New idea"): { map: MindMap; id: NodeId } {
  const node = getNode(map, id);
  if (node.parentId === null) return addChild(map, id, text);
  const parent = getNode(map, node.parentId);
  const result = addChild(map, parent.id, text, parent.children.indexOf(id) + 1);
  if (parent.parentId === null && node.side) {
    // keep the new branch on the same side as its sibling
    const created = getNode(result.map, result.id);
    return { map: withNodes(result.map, { [result.id]: { ...created, side: node.side } }), id: result.id };
  }
  return result;
}

export function updateText(map: MindMap, id: NodeId, text: string): MindMap {
  const node = getNode(map, id);
  const clean = text.replace(/\s+/g, " ").trim() || "Untitled";
  if (clean === node.text) return map;
  const next = withNodes(map, { [id]: { ...node, text: clean } });
  return id === map.rootId ? { ...next, title: clean } : next;
}

export function setNote(map: MindMap, id: NodeId, note: string): MindMap {
  const node = getNode(map, id);
  const value = note.trim() || undefined;
  return withNodes(map, { [id]: { ...node, note: value } });
}

export function setColor(map: MindMap, id: NodeId, color: string | undefined): MindMap {
  const node = getNode(map, id);
  return withNodes(map, { [id]: { ...node, color } });
}

export function toggleCollapse(map: MindMap, id: NodeId, value?: boolean): MindMap {
  const node = getNode(map, id);
  if (!node.children.length) return map;
  const collapsed = value ?? !node.collapsed;
  if (collapsed === node.collapsed) return map;
  return withNodes(map, { [id]: { ...node, collapsed } });
}

export function setAllCollapsed(map: MindMap, collapsed: boolean): MindMap {
  const changes: Record<NodeId, MindNode> = {};
  for (const node of Object.values(map.nodes)) {
    if (node.children.length && node.parentId !== null && node.collapsed !== collapsed) {
      changes[node.id] = { ...node, collapsed };
    }
  }
  return Object.keys(changes).length ? withNodes(map, changes) : map;
}

export function descendants(map: MindMap, id: NodeId): NodeId[] {
  const out: NodeId[] = [];
  const stack = [...getNode(map, id).children];
  while (stack.length) {
    const next = stack.pop()!;
    out.push(next);
    stack.push(...getNode(map, next).children);
  }
  return out;
}

export function ancestors(map: MindMap, id: NodeId): NodeId[] {
  const out: NodeId[] = [];
  let current = getNode(map, id).parentId;
  while (current !== null) {
    out.push(current);
    current = getNode(map, current).parentId;
  }
  return out;
}

/** Remove a node and its whole subtree (the root cannot be removed). */
export function removeNode(map: MindMap, id: NodeId): MindMap {
  const node = getNode(map, id);
  if (node.parentId === null) throw new MapError("the root node cannot be deleted");
  const parent = getNode(map, node.parentId);
  const gone = new Set([id, ...descendants(map, id)]);
  const changes: Record<NodeId, MindNode | undefined> = {
    [parent.id]: { ...parent, children: parent.children.filter((c) => c !== id) },
  };
  for (const g of gone) changes[g] = undefined;
  const next = withNodes(map, changes);
  return { ...next, links: map.links.filter((l) => !gone.has(l.from) && !gone.has(l.to)) };
}

/** Re-parent a node (with its subtree). Refuses moves that would create a cycle. */
export function moveNode(map: MindMap, id: NodeId, newParentId: NodeId, index?: number): MindMap {
  const node = getNode(map, id);
  const target = getNode(map, newParentId);
  if (node.parentId === null) throw new MapError("the root node cannot be moved");
  if (id === newParentId || descendants(map, id).includes(newParentId)) {
    throw new MapError("a node cannot be moved into its own subtree");
  }
  const oldParent = getNode(map, node.parentId);
  const changes: Record<NodeId, MindNode> = {
    [oldParent.id]: { ...oldParent, children: oldParent.children.filter((c) => c !== id) },
  };
  const base = changes[target.id] ?? target;
  const children = base.children.filter((c) => c !== id);
  children.splice(Math.min(index ?? children.length, children.length), 0, id);
  changes[target.id] = { ...base, children, collapsed: false };
  const moved: MindNode = { ...node, parentId: target.id };
  if (target.parentId === null) {
    moved.side = node.side ?? sideFor(map);
  } else {
    delete moved.side;
  }
  changes[id] = moved;
  return withNodes(map, changes);
}

/** Move a node up (-1) or down (+1) among its siblings. */
export function reorder(map: MindMap, id: NodeId, delta: number): MindMap {
  const node = getNode(map, id);
  if (node.parentId === null) return map;
  const parent = getNode(map, node.parentId);
  const from = parent.children.indexOf(id);
  const to = Math.max(0, Math.min(parent.children.length - 1, from + delta));
  if (from === to) return map;
  const children = [...parent.children];
  children.splice(from, 1);
  children.splice(to, 0, id);
  return withNodes(map, { [parent.id]: { ...parent, children } });
}

/** Flip a first-level branch to the other side of the root. */
export function flipSide(map: MindMap, id: NodeId): MindMap {
  const node = getNode(map, id);
  if (node.parentId !== map.rootId) return map;
  return withNodes(map, { [id]: { ...node, side: node.side === "left" ? "right" : "left" } });
}

export function addLink(map: MindMap, from: NodeId, to: NodeId, label?: string): MindMap {
  getNode(map, from);
  getNode(map, to);
  if (from === to) throw new MapError("a node cannot link to itself");
  const exists = map.links.some(
    (l) => (l.from === from && l.to === to) || (l.from === to && l.to === from),
  );
  if (exists) return map;
  const link: CrossLink = { id: newId("l"), from, to, ...(label ? { label } : {}) };
  return { ...map, links: [...map.links, link], updatedAt: now() };
}

export function removeLink(map: MindMap, linkId: string): MindMap {
  if (!map.links.some((l) => l.id === linkId)) return map;
  return { ...map, links: map.links.filter((l) => l.id !== linkId), updatedAt: now() };
}

export function nodeCount(map: MindMap): number {
  return Object.keys(map.nodes).length;
}

/** Breadcrumb of texts from the root down to `id`. */
export function pathTo(map: MindMap, id: NodeId): string[] {
  return [...ancestors(map, id).reverse(), id].map((n) => getNode(map, n).text);
}
