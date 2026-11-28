/** Keyboard shortcuts: a single table drives both the handler and the help dialog. */
import { layout } from "../core/layout";
import { navigate, type Direction } from "../core/navigation";
import type { Workspace } from "./workspace";

export interface Shortcut {
  keys: string;
  label: string;
  match: (e: KeyboardEvent) => boolean;
  run: (ws: Workspace, ui: UiActions) => void;
}

export interface UiActions {
  openSearch: () => void;
  openHelp: () => void;
  closeOverlays: () => boolean;
}

const mod = (e: KeyboardEvent) => e.ctrlKey || e.metaKey;
const key = (k: string, opts: { mod?: boolean; shift?: boolean; alt?: boolean } = {}) => (e: KeyboardEvent) =>
  e.key.toLowerCase() === k.toLowerCase() &&
  mod(e) === !!opts.mod &&
  (opts.shift === undefined || e.shiftKey === opts.shift) &&
  e.altKey === !!opts.alt;

const move = (dir: Direction) => (ws: Workspace) => {
  const snap = ws.getSnapshot();
  ws.select(navigate(snap.map, layout(snap.map), snap.selected, dir));
};

export const SHORTCUTS: Shortcut[] = [
  { keys: "Tab", label: "Add child", match: key("Tab"), run: (ws) => ws.addChild() },
  { keys: "Enter", label: "Add sibling", match: key("Enter", { shift: false }), run: (ws) => ws.addSibling() },
  { keys: "F2 / Space", label: "Edit text", match: (e) => key("F2")(e) || key(" ")(e), run: (ws) => ws.startEdit() },
  { keys: "Delete", label: "Delete node and its branch", match: (e) => key("Delete")(e) || key("Backspace")(e), run: (ws) => ws.remove() },
  { keys: "← ↑ → ↓", label: "Move selection", match: (e) => /^Arrow/.test(e.key) && !e.altKey && !mod(e), run: () => undefined },
  { keys: "Alt + ↑ / ↓", label: "Reorder among siblings", match: (e) => e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown"), run: () => undefined },
  { keys: ".", label: "Collapse / expand branch", match: key("."), run: (ws) => ws.toggleCollapse() },
  { keys: "Ctrl + V", label: "Paste text or a Markdown outline as branches", match: () => false, run: () => undefined },
  { keys: "L", label: "Link to another node", match: key("l"), run: (ws) => ws.startLink() },
  { keys: "Ctrl + Z", label: "Undo", match: key("z", { mod: true, shift: false }), run: (ws) => ws.undo() },
  { keys: "Ctrl + Shift + Z / Ctrl + Y", label: "Redo", match: (e) => key("z", { mod: true, shift: true })(e) || key("y", { mod: true })(e), run: (ws) => ws.redo() },
  { keys: "Ctrl + K / Ctrl + F", label: "Search", match: (e) => key("k", { mod: true })(e) || key("f", { mod: true })(e), run: (_, ui) => ui.openSearch() },
  { keys: "Ctrl + 0", label: "Fit map to screen", match: key("0", { mod: true }), run: (ws) => ws.requestFit() },
  { keys: "+ / −", label: "Zoom in / out", match: (e) => !mod(e) && ["+", "=", "-", "_"].includes(e.key), run: () => undefined },
  { keys: "?", label: "Show shortcuts", match: (e) => e.key === "?", run: (_, ui) => ui.openHelp() },
  { keys: "Esc", label: "Cancel / close", match: key("Escape"), run: () => undefined },
];

/** Returns true when the event was handled. */
export function handleKey(e: KeyboardEvent, ws: Workspace, ui: UiActions): boolean {
  const target = e.target as HTMLElement | null;
  if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return false;

  if (e.key === "Escape") {
    if (ui.closeOverlays()) return true;
    ws.cancelLink();
    ws.cancelEdit();
    return true;
  }
  if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
    ws.reorder(e.key === "ArrowUp" ? -1 : 1);
    return true;
  }
  if (/^Arrow/.test(e.key) && !mod(e)) {
    move(e.key.replace("Arrow", "").toLowerCase() as Direction)(ws);
    return true;
  }
  if (!mod(e) && ["+", "=", "-", "_"].includes(e.key)) {
    const vp = ws.getSnapshot().viewport;
    const factor = e.key === "+" || e.key === "=" ? 1.2 : 1 / 1.2;
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const zoom = Math.min(2.5, Math.max(0.2, vp.zoom * factor));
    ws.setViewport({ zoom, x: cx - (cx - vp.x) * (zoom / vp.zoom), y: cy - (cy - vp.y) * (zoom / vp.zoom) });
    return true;
  }
  const shortcut = SHORTCUTS.find((s) => s.match(e));
  if (!shortcut) return false;
  shortcut.run(ws, ui);
  return true;
}
