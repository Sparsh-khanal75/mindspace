import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMap, getNode } from "../src/core/map";
import { MapRepository, MemoryStore } from "../src/core/storage";
import { handleKey, SHORTCUTS, type UiActions } from "../src/ui/shortcuts";
import { Workspace } from "../src/ui/workspace";

let ws: Workspace;
let ui: UiActions & { search: number; help: number };

const press = (key: string, init: KeyboardEventInit = {}, target?: EventTarget) => {
  const e = new KeyboardEvent("keydown", { key, ...init });
  if (target) Object.defineProperty(e, "target", { value: target });
  return handleKey(e, ws, ui);
};

beforeEach(() => {
  vi.useFakeTimers();
  ws = new Workspace(new MapRepository(new MemoryStore()), createMap("Root"));
  ui = {
    search: 0,
    help: 0,
    openSearch() {
      this.search++;
    },
    openHelp() {
      this.help++;
    },
    closeOverlays: () => false,
  };
});

describe("keyboard shortcuts", () => {
  it("Tab adds a child and Enter a sibling", () => {
    expect(press("Tab")).toBe(true);
    ws.cancelEdit();
    const child = ws.getSnapshot().selected;
    expect(getNode(ws.map, child).parentId).toBe(ws.map.rootId);
    press("Enter");
    expect(Object.keys(ws.map.nodes)).toHaveLength(3);
  });

  it("Delete removes the selection, Ctrl+Z restores it, Ctrl+Y redoes", () => {
    ws.addChild(false);
    press("Delete");
    expect(Object.keys(ws.map.nodes)).toHaveLength(1);
    press("z", { ctrlKey: true });
    expect(Object.keys(ws.map.nodes)).toHaveLength(2);
    press("y", { ctrlKey: true });
    expect(Object.keys(ws.map.nodes)).toHaveLength(1);
  });

  it("arrow keys move the selection and Alt+arrows reorder", () => {
    ws.addChild(false);
    const a = ws.getSnapshot().selected;
    ws.addSibling(false);
    const b = ws.getSnapshot().selected;
    ws.addSibling(false);
    ws.select(ws.map.rootId);
    press("ArrowRight");
    expect([a, b]).toContain(ws.getSnapshot().selected);
    ws.select(b);
    press("ArrowUp", { altKey: true });
    expect(getNode(ws.map, ws.map.rootId).children[0]).toBe(b);
  });

  it("opens search and help, and starts link mode", () => {
    press("k", { ctrlKey: true });
    press("f", { metaKey: true });
    press("?");
    expect(ui.search).toBe(2);
    expect(ui.help).toBe(1);
    press("l");
    expect(ws.getSnapshot().linkFrom).toBe(ws.map.rootId);
    press("Escape");
    expect(ws.getSnapshot().linkFrom).toBeNull();
  });

  it("zooms with + and −", () => {
    const z = ws.getSnapshot().viewport.zoom;
    press("+");
    expect(ws.getSnapshot().viewport.zoom).toBeGreaterThan(z);
    press("-");
    press("-");
    expect(ws.getSnapshot().viewport.zoom).toBeLessThan(z);
  });

  it("ignores keys typed into inputs", () => {
    const input = document.createElement("input");
    expect(press("Tab", {}, input)).toBe(false);
    expect(Object.keys(ws.map.nodes)).toHaveLength(1);
  });

  it("returns false for unbound keys and documents every shortcut", () => {
    expect(press("q")).toBe(false);
    for (const s of SHORTCUTS) expect(s.label.length).toBeGreaterThan(2);
  });
});
