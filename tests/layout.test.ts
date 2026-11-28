import { describe, expect, it } from "vitest";
import { edgePath, layout, linkPath } from "../src/core/layout";
import { addChild, createMap, toggleCollapse } from "../src/core/map";
import { measure, wrap } from "../src/core/measure";
import type { MindMap, PlacedNode } from "../src/core/types";

const overlaps = (a: PlacedNode, b: PlacedNode) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

function bigMap(): MindMap {
  let map = createMap("Root");
  for (let i = 0; i < 6; i++) {
    const branch = addChild(map, map.rootId, `Branch ${i} with a longer label`);
    map = branch.map;
    for (let j = 0; j < 4; j++) {
      const child = addChild(map, branch.id, `Child ${i}.${j}`);
      map = child.map;
      for (let k = 0; k < j; k++) map = addChild(map, child.id, `Leaf ${i}.${j}.${k}`).map;
    }
  }
  return map;
}

describe("measure", () => {
  it("wraps words greedily and hard-splits long words", () => {
    expect(wrap("one two three", 7)).toEqual(["one two", "three"]);
    expect(wrap("abcdefghij", 4)).toEqual(["abcd", "efgh", "ij"]);
    expect(wrap("   ", 10)).toEqual([""]);
  });

  it("grows boxes with text and shrinks fonts with depth", () => {
    const short = measure("Hi", 2);
    const long = measure("A much longer label that will wrap onto several lines", 2);
    expect(long.height).toBeGreaterThan(short.height);
    expect(measure("Root", 0).fontSize).toBeGreaterThan(measure("Leaf", 3).fontSize);
    expect(measure("x", 0).width).toBeGreaterThanOrEqual(120);
  });
});

describe("layout", () => {
  it("centres the root at the origin", () => {
    const map = createMap("Root");
    const root = layout(map).nodes[map.rootId]!;
    expect(root.x + root.width / 2).toBeCloseTo(0);
    expect(root.y + root.height / 2).toBeCloseTo(0);
  });

  it("places branches on their side of the root", () => {
    const map = bigMap();
    const view = layout(map);
    const root = view.nodes[map.rootId]!;
    for (const p of Object.values(view.nodes)) {
      if (p.side === "right") expect(p.x).toBeGreaterThan(root.x + root.width);
      if (p.side === "left") expect(p.x + p.width).toBeLessThan(root.x);
    }
  });

  it("never overlaps nodes", () => {
    const view = layout(bigMap());
    const placed = Object.values(view.nodes);
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        expect(overlaps(placed[i]!, placed[j]!), `${placed[i]!.id} vs ${placed[j]!.id}`).toBe(false);
      }
    }
  });

  it("keeps children further from the root than their parent", () => {
    const map = bigMap();
    const view = layout(map);
    for (const e of view.edges) {
      const p = view.nodes[e.from]!;
      const c = view.nodes[e.to]!;
      expect(Math.abs(c.x + c.width / 2)).toBeGreaterThan(Math.abs(p.x + p.width / 2));
    }
  });

  it("hides collapsed subtrees and computes bounds", () => {
    let map = createMap("Root");
    const a = addChild(map, map.rootId, "A");
    map = addChild(a.map, a.id, "hidden").map;
    expect(Object.keys(layout(map).nodes)).toHaveLength(3);
    const collapsed = layout(toggleCollapse(map, a.id));
    expect(Object.keys(collapsed.nodes)).toHaveLength(2);
    expect(collapsed.edges).toHaveLength(1);
    expect(collapsed.bounds.maxX).toBeGreaterThan(collapsed.bounds.minX);
  });

  it("produces SVG paths", () => {
    const map = bigMap();
    const view = layout(map);
    const e = view.edges[0]!;
    expect(edgePath(view.nodes[e.from]!, view.nodes[e.to]!)).toMatch(/^M [-\d.]+ [-\d.]+ C /);
    expect(linkPath(view.nodes[e.from]!, view.nodes[e.to]!)).toMatch(/^M .* Q /);
  });
});

describe("cross-link path", () => {
  it("bows away from the root so stacked nodes get a visible curve", () => {
    const a = { id: "a", x: 200, y: 0, width: 100, height: 30, depth: 2, side: "right" as const, color: "#000" };
    const b = { ...a, id: "b", y: 120 };
    const [, , , cx] = linkPath(a, b).match(/M ([-\d.]+) ([-\d.]+) Q ([-\d.]+)/)!.map(Number);
    expect(cx).toBeGreaterThan(250 + 50); // control point pushed outward (to the right)
  });
});
