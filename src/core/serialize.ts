/** JSON import/export with structural validation (never trust a file on disk). */
import type { MindMap, MindNode } from "./types";

export class ImportError extends Error {}

export function toJSON(map: MindMap): string {
  return JSON.stringify(map, null, 2);
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function fromJSON(text: string): MindMap {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ImportError("file is not valid JSON");
  }
  if (!isObj(data) || data.version !== 1) throw new ImportError("not a mindspace map (expected version 1)");
  const { id, title, rootId, nodes, links, createdAt, updatedAt } = data;
  if (typeof id !== "string" || typeof rootId !== "string" || !isObj(nodes)) {
    throw new ImportError("map is missing id, rootId or nodes");
  }
  const clean: Record<string, MindNode> = {};
  for (const [key, raw] of Object.entries(nodes)) {
    if (!isObj(raw) || raw.id !== key || typeof raw.text !== "string" || !Array.isArray(raw.children)) {
      throw new ImportError(`node ${key} is malformed`);
    }
    clean[key] = {
      id: key,
      text: raw.text.slice(0, 500),
      parentId: typeof raw.parentId === "string" ? raw.parentId : null,
      children: raw.children.filter((c): c is string => typeof c === "string"),
      collapsed: raw.collapsed === true,
      ...(typeof raw.color === "string" && /^#[0-9a-f]{3,8}$/i.test(raw.color) ? { color: raw.color } : {}),
      ...(raw.side === "left" || raw.side === "right" ? { side: raw.side } : {}),
      ...(typeof raw.note === "string" && raw.note ? { note: raw.note.slice(0, 5000) } : {}),
    };
  }
  const root = clean[rootId];
  if (!root || root.parentId !== null) throw new ImportError("root node is missing or has a parent");

  // Every node must be reachable from the root exactly once, with consistent parent pointers.
  const seen = new Set<string>();
  const stack = [rootId];
  while (stack.length) {
    const nid = stack.pop()!;
    if (seen.has(nid)) throw new ImportError("map contains a cycle or a node with two parents");
    seen.add(nid);
    for (const c of clean[nid]!.children) {
      const child = clean[c];
      if (!child || child.parentId !== nid) throw new ImportError(`broken parent/child link at ${c}`);
      stack.push(c);
    }
  }
  if (seen.size !== Object.keys(clean).length) throw new ImportError("map contains orphaned nodes");

  const safeLinks = Array.isArray(links)
    ? links.filter(
        (l): l is MindMap["links"][number] =>
          isObj(l) && typeof l.id === "string" && typeof l.from === "string" && typeof l.to === "string" && !!clean[l.from] && !!clean[l.to],
      )
    : [];
  const ts = new Date().toISOString();
  return {
    version: 1,
    id,
    title: typeof title === "string" && title ? title : root.text,
    rootId,
    nodes: clean,
    links: safeLinks,
    createdAt: typeof createdAt === "string" ? createdAt : ts,
    updatedAt: typeof updatedAt === "string" ? updatedAt : ts,
  };
}
