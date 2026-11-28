import { describe, expect, it } from "vitest";
import { addChild, addLink, createMap, nodeCount, setNote } from "../src/core/map";
import { fromMarkdown, toMarkdown } from "../src/core/markdown";
import { toOutline } from "../src/core/outline";
import { fromJSON, ImportError, toJSON } from "../src/core/serialize";

function sample() {
  let map = createMap("Trip");
  const a = addChild(map, map.rootId, "Budget");
  map = setNote(a.map, a.id, "max 1000 EUR");
  map = addChild(map, a.id, "Flights").map;
  const b = addChild(map, map.rootId, "Places");
  map = addChild(b.map, b.id, "Lisbon").map;
  return addLink(map, a.id, b.id);
}

describe("markdown", () => {
  it("exports an indented outline with notes", () => {
    const md = toMarkdown(sample());
    expect(md).toBe(`# Trip\n\n- Budget\n  > max 1000 EUR\n  - Flights\n- Places\n  - Lisbon\n`);
  });

  it("round-trips through Markdown", () => {
    const map = sample();
    const back = fromMarkdown(toMarkdown(map));
    expect(back.title).toBe("Trip");
    expect(toOutline(back)).toEqual(toOutline(map));
  });

  it("imports headings, mixed bullets, numbered lists and formatting", () => {
    const md = [
      "# **Security** roadmap",
      "Intro paragraph that is ignored.",
      "## Certifications",
      "1. Security+",
      "2. [CySA+](https://example.com)",
      "## Labs",
      "* TryHackMe",
      "    * SOC Level 1",
      "+ `HackTheBox`",
      "- [x] done item",
    ].join("\n");
    const map = fromMarkdown(md);
    expect(map.title).toBe("Security roadmap");
    expect(toOutline(map)).toEqual([
      { text: "Certifications", children: [{ text: "Security+" }, { text: "CySA+" }] },
      { text: "Labs", children: [{ text: "TryHackMe", children: [{ text: "SOC Level 1" }] }, { text: "HackTheBox" }, { text: "done item" }] },
    ]);
  });

  it("falls back to the first line or a default title", () => {
    expect(fromMarkdown("My ideas\n- one").title).toBe("My ideas");
    expect(fromMarkdown("- one\n- two").title).toBe("Imported map");
    expect(nodeCount(fromMarkdown(""))).toBe(1);
  });
});

describe("json", () => {
  it("round-trips a map exactly", () => {
    const map = sample();
    expect(fromJSON(toJSON(map))).toEqual(map);
  });

  it.each([
    ["not json", "{oops"],
    ["wrong version", JSON.stringify({ version: 2 })],
    ["missing nodes", JSON.stringify({ version: 1, id: "m", rootId: "r" })],
  ])("rejects %s", (_, text) => {
    expect(() => fromJSON(text)).toThrow(ImportError);
  });

  it("rejects cycles, orphans and broken parents", () => {
    const base = JSON.parse(toJSON(sample()));
    const root = base.nodes[base.rootId];
    const childId = root.children[0];

    const cycle = structuredClone(base);
    cycle.nodes[childId].children.push(base.rootId);
    expect(() => fromJSON(JSON.stringify(cycle))).toThrow(ImportError);

    const orphan = structuredClone(base);
    orphan.nodes.ghost = { id: "ghost", text: "ghost", parentId: childId, children: [], collapsed: false };
    expect(() => fromJSON(JSON.stringify(orphan))).toThrow(/orphaned/);

    const broken = structuredClone(base);
    broken.nodes[childId].parentId = "nope";
    expect(() => fromJSON(JSON.stringify(broken))).toThrow(/broken/);
  });

  it("sanitises untrusted fields", () => {
    const base = JSON.parse(toJSON(sample()));
    const id = base.nodes[base.rootId].children[0];
    base.nodes[id].color = "red;background:url(javascript:alert(1))";
    base.nodes[id].side = "up";
    base.links.push({ id: "x", from: id, to: "missing" });
    const map = fromJSON(JSON.stringify(base));
    expect(map.nodes[id]!.color).toBeUndefined();
    expect(map.nodes[id]!.side).toBeUndefined();
    expect(map.links).toHaveLength(1);
  });
});

describe("paste", () => {
  it("turns plain lines into sibling items", async () => {
    const { pastedItems } = await import("../src/core/markdown");
    expect(pastedItems("alpha\n\n beta \ngamma")).toEqual([{ text: "alpha" }, { text: "beta" }, { text: "gamma" }]);
    expect(pastedItems("   ")).toEqual([]);
  });

  it("keeps Markdown structure and nests a heading over its bullets", async () => {
    const { pastedItems } = await import("../src/core/markdown");
    expect(pastedItems("- a\n  - b\n- c")).toEqual([{ text: "a", children: [{ text: "b" }] }, { text: "c" }]);
    expect(pastedItems("# Plan\n- one\n- two")).toEqual([{ text: "Plan", children: [{ text: "one" }, { text: "two" }] }]);
  });

  it("adds pasted items under a node", async () => {
    const { addOutline } = await import("../src/core/outline");
    const map = createMap("Root");
    const r = addOutline(map, map.rootId, [{ text: "x", children: [{ text: "y" }] }, { text: "z" }]);
    expect(nodeCount(r.map)).toBe(4);
    expect(r.map.nodes[r.first!]!.text).toBe("x");
  });
});
