import { describe, expect, it } from "vitest";
import { layout } from "../src/core/layout";
import { addChild, createMap, getNode, setNote, toggleCollapse } from "../src/core/map";
import { navigate } from "../src/core/navigation";
import { reveal, search } from "../src/core/search";
import { MapRepository, MemoryStore, type KeyValueStore } from "../src/core/storage";
import { templateById, TEMPLATES } from "../src/core/templates";

function tree() {
  let map = createMap("Root");
  const r1 = addChild(map, map.rootId, "Right one"); map = r1.map;
  const l1 = addChild(map, map.rootId, "Left one"); map = l1.map;
  const r2 = addChild(map, map.rootId, "Right two"); map = r2.map;
  const r1a = addChild(map, r1.id, "Résumé tips"); map = r1a.map;
  const r1b = addChild(map, r1.id, "Cover letter"); map = r1b.map;
  map = setNote(map, r1b.id, "Mention the SOC internship");
  return { map, r1: r1.id, l1: l1.id, r2: r2.id, r1a: r1a.id, r1b: r1b.id };
}

describe("search", () => {
  it("is case- and accent-insensitive and searches notes", () => {
    const { map, r1a, r1b } = tree();
    expect(search(map, "RESUME").map((h) => h.id)).toEqual([r1a]);
    const hits = search(map, "internship");
    expect(hits).toEqual([{ id: r1b, text: "Cover letter", path: ["Root", "Right one", "Cover letter"], inNote: true }]);
    expect(search(map, "   ")).toEqual([]);
  });

  it("ranks text matches above note matches and shallower first", () => {
    const { map } = tree();
    const hits = search(map, "o");
    expect(hits[0]!.text).toBe("Root");
    expect(hits.findIndex((h) => h.inNote)).toBe(-1); // "o" is in every text here
  });

  it("reveals nodes hidden in collapsed branches", () => {
    const { map, r1, r1a } = tree();
    const hidden = toggleCollapse(map, r1);
    expect(layout(hidden).nodes[r1a]).toBeUndefined();
    const shown = reveal(hidden, r1a);
    expect(getNode(shown, r1).collapsed).toBe(false);
    expect(reveal(map, r1a)).toBe(map);
  });
});

describe("navigation", () => {
  it("moves outward to children, inward to parents and across siblings", () => {
    const { map, r1, l1, r2, r1a, r1b } = tree();
    const view = layout(map);
    expect(navigate(map, view, map.rootId, "right")).toBe(r1);
    expect(navigate(map, view, map.rootId, "left")).toBe(l1);
    expect(navigate(map, view, r1, "right")).toBe(r1a);
    expect(navigate(map, view, r1a, "left")).toBe(r1);
    expect(navigate(map, view, l1, "right")).toBe(map.rootId);
    expect(navigate(map, view, r1, "down")).toBe(r2);
    expect(navigate(map, view, r2, "up")).toBe(r1);
    expect(navigate(map, view, r1a, "down")).toBe(r1b);
    expect(navigate(map, view, r1, "up")).toBe(r1); // top of the column
    expect(navigate(map, view, map.rootId, "up")).toBe(map.rootId);
  });

  it("does not enter collapsed branches", () => {
    const { map, r1 } = tree();
    const collapsed = toggleCollapse(map, r1);
    expect(navigate(collapsed, layout(collapsed), r1, "right")).toBe(r1);
  });
});

describe("storage", () => {
  it("saves, lists, loads and removes maps", () => {
    const repo = new MapRepository(new MemoryStore());
    const { map } = tree();
    expect(repo.save(map)).toBe(true);
    const other = createMap("Other");
    repo.save(other);
    expect(repo.list().map((m) => m.id).sort()).toEqual([map.id, other.id].sort());
    expect(repo.list().find((m) => m.id === map.id)!.nodes).toBe(6);
    expect(repo.load(map.id)).toEqual(map);
    repo.lastOpened = map.id;
    expect(repo.lastOpened).toBe(map.id);
    repo.remove(map.id);
    expect(repo.load(map.id)).toBeNull();
    expect(repo.list()).toHaveLength(1);
  });

  it("survives a broken or full store", () => {
    const failing: KeyValueStore = {
      getItem: () => "{corrupt",
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => undefined,
    };
    const repo = new MapRepository(failing);
    expect(repo.list()).toEqual([]);
    expect(repo.load("x")).toBeNull();
    expect(repo.save(createMap())).toBe(false);
    expect(new MapRepository(null).available).toBe(false);
  });
});

describe("templates", () => {
  it.each(TEMPLATES.map((t) => [t.id, t] as const))("%s builds a valid map", (_, t) => {
    const map = t.build();
    const view = layout(map);
    expect(Object.keys(view.nodes)).toHaveLength(Object.keys(map.nodes).length);
    for (const node of Object.values(map.nodes)) {
      for (const c of node.children) expect(map.nodes[c]!.parentId).toBe(node.id);
    }
  });

  it("finds templates by id", () => {
    expect(templateById("stride")!.build().title).toBe("Threat model: web app");
    expect(templateById("nope")).toBeUndefined();
  });
});
