/** Case- and accent-insensitive search over node text and notes. */
import { ancestors, pathTo } from "./map";
import type { MindMap, NodeId } from "./types";

export interface SearchHit {
  id: NodeId;
  text: string;
  path: string[];
  inNote: boolean;
}

export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

export function search(map: MindMap, query: string, limit = 50): SearchHit[] {
  const q = fold(query.trim());
  if (!q) return [];
  const hits: (SearchHit & { depth: number; exact: boolean })[] = [];
  for (const node of Object.values(map.nodes)) {
    const text = fold(node.text);
    const inText = text.includes(q);
    const inNote = !inText && !!node.note && fold(node.note).includes(q);
    if (inText || inNote) {
      hits.push({ id: node.id, text: node.text, path: pathTo(map, node.id), inNote, depth: ancestors(map, node.id).length, exact: text === q });
    }
  }
  hits.sort((a, b) => Number(b.exact) - Number(a.exact) || Number(a.inNote) - Number(b.inNote) || a.depth - b.depth || a.text.localeCompare(b.text));
  return hits.slice(0, limit).map(({ id, text, path, inNote }) => ({ id, text, path, inNote }));
}

/** Expand every collapsed ancestor so that `id` becomes visible. */
export function reveal(map: MindMap, id: NodeId): MindMap {
  const hidden = ancestors(map, id).filter((a) => map.nodes[a]!.collapsed);
  if (!hidden.length) return map;
  const nodes = { ...map.nodes };
  for (const a of hidden) nodes[a] = { ...nodes[a]!, collapsed: false };
  return { ...map, nodes };
}
