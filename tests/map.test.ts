import { describe, expect, it } from "vitest";
import {
  addChild,
  addLink,
  addSibling,
  ancestors,
  createMap,
  descendants,
  flipSide,
  getNode,
  MapError,
  moveNode,
  nodeCount,
  pathTo,
  removeLink,
  removeNode,
  reorder,
  setAllCollapsed,
  setColor,
  setNote,
  toggleCollapse,
  updateText,
} from "../src/core/map";

function sample() {
  let map = createMap("Root");
  const a = addChild(map, map.rootId, "A");
  map = a.map;
  const b = addChild(map, map.rootId, "B");
  map = b.map;
  const a1 = addChild(map, a.id, "A1");
  map = a1.map;
  const a2 = addChild(map, a.id, "A2");
  map = a2.map;
  return { map, a: a.id, b: b.id, a1: a1.id, a2: a2.id };
}

describe("map operations", () => {
  it("creates a map with a root titled like the map", () => {
    const map = createMap("Plan");
    expect(map.version).toBe(1);
    expect(getNode(map, map.rootId).text).toBe("Plan");
    expect(nodeCount(map)).toBe(1);
  });

  it("adds children, balancing first-level branches left and right with colours", () => {
    const { map, a, b } = sample();
    expect(getNode(map, map.rootId).children).toEqual([a, b]);
    expect(getNode(map, a).side).toBe("right");
    expect(getNode(map, b).side).toBe("left");
    expect(getNode(map, a).color).not.toBe(getNode(map, b).color);
    expect(getNode(map, map.rootId).text).toBe("Root");
  });

  it("never mutates its input", () => {
    const { map, a } = sample();
    const snapshot = JSON.stringify(map);
    updateText(map, a, "changed");
    removeNode(map, a);
    addChild(map, a, "x");
    expect(JSON.stringify(map)).toBe(snapshot);
  });

  it("adds siblings right after the node and on the same side", () => {
    const { map, a, b } = sample();
    const res = addSibling(map, a, "A-bis");
    expect(getNode(res.map, res.map.rootId).children).toEqual([a, res.id, b]);
    expect(getNode(res.map, res.id).side).toBe("right");
  });

  it("adds a child when asked for a sibling of the root", () => {
    const { map } = sample();
    const res = addSibling(map, map.rootId);
    expect(getNode(res.map, res.id).parentId).toBe(map.rootId);
  });

  it("normalises text and keeps the map title in sync with the root", () => {
    const { map, a } = sample();
    expect(getNode(updateText(map, a, "  spaced   out  "), a).text).toBe("spaced out");
    expect(getNode(updateText(map, a, "   "), a).text).toBe("Untitled");
    expect(updateText(map, map.rootId, "New title").title).toBe("New title");
    expect(updateText(map, a, "A")).toBe(map); // no-op returns the same object
  });

  it("removes a subtree and its cross-links", () => {
    let { map, a, a1, b } = sample();
    map = addLink(map, a1, b);
    const next = removeNode(map, a);
    expect(next.nodes[a]).toBeUndefined();
    expect(next.nodes[a1]).toBeUndefined();
    expect(next.links).toHaveLength(0);
    expect(nodeCount(next)).toBe(2);
    expect(() => removeNode(map, map.rootId)).toThrow(MapError);
  });

  it("moves nodes and refuses cycles", () => {
    const { map, a, b, a1 } = sample();
    const moved = moveNode(map, a1, b);
    expect(getNode(moved, a1).parentId).toBe(b);
    expect(getNode(moved, a).children).not.toContain(a1);
    expect(getNode(moved, b).children).toEqual([a1]);
    expect(() => moveNode(map, a, a1)).toThrow(/own subtree/);
    expect(() => moveNode(map, a, a)).toThrow(MapError);
    expect(() => moveNode(map, map.rootId, a)).toThrow(MapError);
  });

  it("gives a side to nodes promoted to first level and drops it when demoted", () => {
    const { map, a, b, a1 } = sample();
    expect(getNode(moveNode(map, a1, map.rootId), a1).side).toBeDefined();
    expect(getNode(moveNode(map, b, a), b).side).toBeUndefined();
  });

  it("moves within the same parent to a new index", () => {
    const { map, a, a1, a2 } = sample();
    expect(getNode(moveNode(map, a2, a, 0), a).children).toEqual([a2, a1]);
  });

  it("reorders siblings within bounds", () => {
    const { map, a, a1, a2 } = sample();
    expect(getNode(reorder(map, a2, -1), a).children).toEqual([a2, a1]);
    expect(reorder(map, a1, -1)).toBe(map);
    expect(reorder(map, map.rootId, 1)).toBe(map);
  });

  it("collapses and expands", () => {
    const { map, a, b } = sample();
    expect(getNode(toggleCollapse(map, a), a).collapsed).toBe(true);
    expect(toggleCollapse(map, b)).toBe(map); // leaf
    const all = setAllCollapsed(map, true);
    expect(getNode(all, a).collapsed).toBe(true);
    expect(getNode(all, all.rootId).collapsed).toBe(false);
  });

  it("adding a child expands a collapsed parent", () => {
    const { map, a } = sample();
    const collapsed = toggleCollapse(map, a);
    expect(getNode(addChild(collapsed, a).map, a).collapsed).toBe(false);
  });

  it("sets notes, colours and flips sides", () => {
    const { map, a, a1 } = sample();
    expect(getNode(setNote(map, a, " hello "), a).note).toBe("hello");
    expect(getNode(setNote(map, a, "  "), a).note).toBeUndefined();
    expect(getNode(setColor(map, a, "#ff0000"), a).color).toBe("#ff0000");
    expect(getNode(flipSide(map, a), a).side).toBe("left");
    expect(flipSide(map, a1)).toBe(map);
  });

  it("manages cross-links without duplicates", () => {
    const { map, a1, b } = sample();
    const linked = addLink(map, a1, b, "depends on");
    expect(linked.links).toHaveLength(1);
    expect(addLink(linked, b, a1)).toBe(linked);
    expect(() => addLink(map, b, b)).toThrow(MapError);
    expect(removeLink(linked, linked.links[0]!.id).links).toHaveLength(0);
  });

  it("walks ancestors, descendants and paths", () => {
    const { map, a, a1, a2 } = sample();
    expect(ancestors(map, a1)).toEqual([a, map.rootId]);
    expect(descendants(map, a).sort()).toEqual([a1, a2].sort());
    expect(pathTo(map, a1)).toEqual(["Root", "A", "A1"]);
  });
});
