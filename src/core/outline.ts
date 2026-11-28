/** Build maps from a nested outline (used by templates and Markdown import). */
import { addChild, createMap, setNote } from "./map";
import type { MindMap, NodeId } from "./types";

export interface OutlineItem {
  text: string;
  note?: string;
  children?: OutlineItem[];
}

export function fromOutline(title: string, items: OutlineItem[], rootNote?: string): MindMap {
  let map = createMap(title);
  if (rootNote) map = setNote(map, map.rootId, rootNote);
  const add = (parentId: NodeId, list: OutlineItem[]) => {
    for (const item of list) {
      const result = addChild(map, parentId, item.text);
      map = result.map;
      if (item.note) map = setNote(map, result.id, item.note);
      if (item.children?.length) add(result.id, item.children);
    }
  };
  add(map.rootId, items);
  return map;
}

/** Insert outline items as children of `parentId`. Returns the new map and the first new id. */
export function addOutline(map: MindMap, parentId: NodeId, items: OutlineItem[]): { map: MindMap; first: NodeId | null } {
  let first: NodeId | null = null;
  const add = (pid: NodeId, list: OutlineItem[]) => {
    for (const item of list) {
      const r = addChild(map, pid, item.text);
      map = r.map;
      first ??= r.id;
      if (item.note) map = setNote(map, r.id, item.note);
      if (item.children?.length) add(r.id, item.children);
    }
  };
  add(parentId, items);
  return { map, first };
}

export function toOutline(map: MindMap, id: NodeId = map.rootId): OutlineItem[] {
  return map.nodes[id]!.children.map((c) => {
    const node = map.nodes[c]!;
    return {
      text: node.text,
      ...(node.note ? { note: node.note } : {}),
      ...(node.children.length ? { children: toOutline(map, c) } : {}),
    };
  });
}
