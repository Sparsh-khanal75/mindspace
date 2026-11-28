import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getNode } from "../src/core/map";
import { MapRepository, MemoryStore } from "../src/core/storage";
import { createMap } from "../src/core/map";
import { Workspace } from "../src/ui/workspace";

const make = () => new Workspace(new MapRepository(new MemoryStore()), createMap("Root"));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("Workspace", () => {
  it("opens the welcome map on first launch", () => {
    const ws = new Workspace(new MapRepository(new MemoryStore()));
    expect(ws.map.title).toBe("Welcome to mindspace");
    expect(ws.getSnapshot().maps).toHaveLength(1);
  });

  it("adds children and siblings, selecting and editing the new node", () => {
    const ws = make();
    ws.addChild();
    const child = ws.getSnapshot().selected;
    expect(ws.getSnapshot().editing).toBe(child);
    ws.commitEdit("First");
    expect(getNode(ws.map, child).text).toBe("First");
    ws.addSibling(false);
    const sib = ws.getSnapshot().selected;
    expect(getNode(ws.map, sib).parentId).toBe(ws.map.rootId);
    expect(ws.getSnapshot().editing).toBeNull();
  });

  it("undoes and redoes edits", () => {
    const ws = make();
    ws.addChild(false);
    ws.addChild(false);
    expect(Object.keys(ws.map.nodes)).toHaveLength(3);
    ws.undo();
    expect(Object.keys(ws.map.nodes)).toHaveLength(2);
    ws.redo();
    expect(Object.keys(ws.map.nodes)).toHaveLength(3);
    expect(ws.getSnapshot().canRedo).toBe(false);
  });

  it("deletes and moves selection to a neighbour; refuses to delete the root", () => {
    const ws = make();
    ws.addChild(false);
    const a = ws.getSnapshot().selected;
    ws.addSibling(false);
    const b = ws.getSnapshot().selected;
    ws.select(a);
    ws.remove();
    expect(ws.map.nodes[a]).toBeUndefined();
    expect(ws.getSnapshot().selected).toBe(b);
    ws.select(ws.map.rootId);
    ws.remove();
    expect(ws.getSnapshot().toast?.text).toMatch(/can't be deleted/);
  });

  it("reports invalid moves instead of throwing", () => {
    const ws = make();
    ws.addChild(false);
    const a = ws.getSnapshot().selected;
    ws.addChild(false);
    const a1 = ws.getSnapshot().selected;
    ws.move(a, a1);
    expect(getNode(ws.map, a).parentId).toBe(ws.map.rootId);
    expect(ws.getSnapshot().toast?.text).toMatch(/own subtree/);
  });

  it("links two nodes via link mode", () => {
    const ws = make();
    ws.addChild(false);
    const a = ws.getSnapshot().selected;
    ws.addSibling(false);
    const b = ws.getSnapshot().selected;
    ws.select(a);
    ws.startLink();
    ws.select(b);
    expect(ws.map.links).toHaveLength(1);
    expect(ws.getSnapshot().linkFrom).toBeNull();
  });

  it("autosaves after a short debounce", () => {
    const repo = new MapRepository(new MemoryStore());
    const ws = new Workspace(repo, createMap("Root"));
    ws.addChild(false);
    expect(ws.getSnapshot().saveState).toBe("saving");
    vi.advanceTimersByTime(500);
    expect(ws.getSnapshot().saveState).toBe("saved");
    expect(Object.keys(repo.load(ws.map.id)!.nodes)).toHaveLength(2);
  });

  it("creates, switches and deletes maps", () => {
    const ws = make();
    const first = ws.map.id;
    ws.newMap("stride");
    expect(ws.map.title).toBe("Threat model: web app");
    expect(ws.getSnapshot().maps).toHaveLength(2);
    ws.openMap(first);
    expect(ws.map.id).toBe(first);
    ws.deleteMap(first);
    expect(ws.map.title).toBe("Threat model: web app");
  });

  it("imports Markdown and JSON, and reports bad files", () => {
    const ws = make();
    ws.importText("# Ideas\n- one\n  - two", "ideas.md");
    expect(ws.map.title).toBe("Ideas");
    const json = ws.exportJSON();
    ws.importText(json, "copy.json");
    expect(Object.keys(ws.map.nodes)).toHaveLength(3);
    ws.importText("{bad", "broken.json");
    expect(ws.getSnapshot().toast?.text).toMatch(/Import failed/);
    expect(ws.exportMarkdown()).toContain("- one");
  });

  it("clamps zoom and notifies subscribers", () => {
    const ws = make();
    const fn = vi.fn();
    const off = ws.subscribe(fn);
    ws.setViewport({ x: 0, y: 0, zoom: 99 });
    expect(ws.getSnapshot().viewport.zoom).toBe(2.5);
    expect(fn).toHaveBeenCalled();
    off();
  });
});

describe("Workspace paste", () => {
  it("pastes an outline under the selection as one undo step", () => {
    const ws = make();
    expect(ws.paste("- Recon\n  - OSINT\n- Exploit")).toBe(3);
    expect(Object.keys(ws.map.nodes)).toHaveLength(4);
    expect(ws.getSnapshot().toast?.text).toBe("Pasted 3 nodes");
    ws.undo();
    expect(Object.keys(ws.map.nodes)).toHaveLength(1);
    expect(ws.paste("  ")).toBe(0);
  });
});
