/**
 * Application state container: the open map (with undo history), selection,
 * editing state, viewport and persistence. React subscribes via
 * useSyncExternalStore; everything else is plain TypeScript and unit-tested.
 */
import { History } from "../core/history";
import {
  addChild,
  addLink,
  addSibling,
  flipSide,
  getNode,
  MapError,
  moveNode,
  removeLink,
  removeNode,
  reorder,
  setAllCollapsed,
  setColor,
  setNote,
  toggleCollapse,
  updateText,
} from "../core/map";
import { fromMarkdown, pastedItems, toMarkdown } from "../core/markdown";
import { addOutline } from "../core/outline";
import { reveal } from "../core/search";
import { fromJSON, ImportError, toJSON } from "../core/serialize";
import { MapRepository, MemoryStore, type MapSummary } from "../core/storage";
import { templateById, WELCOME } from "../core/templates";
import type { MindMap, NodeId } from "../core/types";

export type Theme = "dark" | "light";
export type SaveState = "saved" | "saving" | "error" | "memory";

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface Snapshot {
  map: MindMap;
  selected: NodeId;
  editing: NodeId | null;
  linkFrom: NodeId | null;
  canUndo: boolean;
  canRedo: boolean;
  maps: MapSummary[];
  viewport: Viewport;
  theme: Theme;
  saveState: SaveState;
  toast: { id: number; text: string } | null;
  /** Bumped when the canvas should re-centre (new map opened, fit requested). */
  fitRequest: number;
  focusRequest: { id: NodeId; n: number } | null;
}

export const MIN_ZOOM = 0.2;
export const MAX_ZOOM = 2.5;

export class Workspace {
  private history: History<MindMap>;
  private state: Omit<Snapshot, "map" | "canUndo" | "canRedo">;
  private snapshot!: Snapshot;
  private listeners = new Set<() => void>();
  private saveTimer: ReturnType<typeof setTimeout> | undefined;
  private toastId = 0;
  readonly repo: MapRepository;

  constructor(repo?: MapRepository, initial?: MindMap) {
    const candidate = repo ?? new MapRepository();
    const persistent = candidate.available;
    this.repo = persistent ? candidate : new MapRepository(new MemoryStore());
    const repository = this.repo;

    const last = repository.lastOpened ? repository.load(repository.lastOpened) : null;
    const first = repository.list()[0];
    const map = initial ?? last ?? (first ? repository.load(first.id) : null) ?? WELCOME();
    this.history = new History(map);
    this.state = {
      selected: map.rootId,
      editing: null,
      linkFrom: null,
      maps: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      theme: preferredTheme(),
      saveState: persistent ? "saved" : "memory",
      toast: null,
      fitRequest: 1,
      focusRequest: null,
    };
    repository.save(map);
    repository.lastOpened = map.id;
    this.state.maps = repository.list();
    this.emit();
  }

  // ---- subscription -------------------------------------------------------

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getSnapshot = () => this.snapshot;

  private emit() {
    this.snapshot = {
      ...this.state,
      map: this.history.value,
      canUndo: this.history.canUndo,
      canRedo: this.history.canRedo,
    };
    for (const fn of this.listeners) fn();
  }

  private set(patch: Partial<typeof this.state>) {
    this.state = { ...this.state, ...patch };
    this.emit();
  }

  get map(): MindMap {
    return this.history.value;
  }

  // ---- editing ------------------------------------------------------------

  /** Apply a map transformation as one undoable step. */
  apply(fn: (map: MindMap) => MindMap, after?: Partial<typeof this.state>): boolean {
    let next: MindMap;
    try {
      next = fn(this.map);
    } catch (err) {
      if (err instanceof MapError) {
        this.notify(err.message);
        return false;
      }
      throw err;
    }
    if (next === this.map) {
      if (after) this.set(after);
      return false;
    }
    this.history.push(next);
    this.state = { ...this.state, ...after };
    if (!next.nodes[this.state.selected]) this.state.selected = next.rootId;
    this.scheduleSave();
    this.emit();
    return true;
  }

  select(id: NodeId) {
    if (!this.map.nodes[id] || (id === this.state.selected && !this.state.editing)) return;
    if (this.state.linkFrom) {
      this.finishLink(id);
      return;
    }
    this.set({ selected: id, editing: null });
  }

  startEdit(id = this.state.selected) {
    if (this.map.nodes[id]) this.set({ selected: id, editing: id });
  }

  commitEdit(text: string) {
    const id = this.state.editing;
    if (!id) return;
    if (!this.apply((m) => updateText(m, id, text), { editing: null })) this.set({ editing: null });
  }

  cancelEdit() {
    if (this.state.editing) this.set({ editing: null });
  }

  addChild(edit = true) {
    const parent = this.state.selected;
    let created = "";
    this.apply((m) => {
      const r = addChild(m, parent);
      created = r.id;
      return r.map;
    });
    if (created) this.set({ selected: created, editing: edit ? created : null, focusRequest: this.focus(created) });
  }

  addSibling(edit = true) {
    let created = "";
    const from = this.state.selected;
    this.apply((m) => {
      const r = addSibling(m, from);
      created = r.id;
      return r.map;
    });
    if (created) this.set({ selected: created, editing: edit ? created : null, focusRequest: this.focus(created) });
  }

  remove(id = this.state.selected) {
    const node = this.map.nodes[id];
    if (!node || node.parentId === null) {
      this.notify("The central idea can't be deleted");
      return;
    }
    const parent = getNode(this.map, node.parentId);
    const index = parent.children.indexOf(id);
    const nextSel = parent.children[index + 1] ?? parent.children[index - 1] ?? parent.id;
    this.apply((m) => removeNode(m, id), { selected: nextSel, editing: null });
  }

  move(id: NodeId, newParent: NodeId) {
    if (this.apply((m) => moveNode(m, id, newParent), { selected: id })) this.notify("Moved");
  }

  reorder(delta: number) {
    const id = this.state.selected;
    this.apply((m) => reorder(m, id, delta));
  }

  toggleCollapse(id = this.state.selected) {
    this.apply((m) => toggleCollapse(m, id));
  }

  setAllCollapsed(collapsed: boolean) {
    this.apply((m) => setAllCollapsed(m, collapsed), { fitRequest: this.state.fitRequest + 1 });
  }

  setColor(color: string | undefined) {
    const id = this.state.selected;
    this.apply((m) => setColor(m, id, color));
  }

  setNote(note: string) {
    const id = this.state.selected;
    this.apply((m) => setNote(m, id, note));
  }

  rename(id: NodeId, text: string) {
    this.apply((m) => updateText(m, id, text));
  }

  flipSide() {
    const id = this.state.selected;
    this.apply((m) => flipSide(m, id));
  }

  startLink() {
    this.set({ linkFrom: this.state.selected, editing: null });
    this.notify("Click another node to link it · Esc to cancel");
  }

  finishLink(target: NodeId) {
    const from = this.state.linkFrom;
    this.state = { ...this.state, linkFrom: null };
    if (!from || from === target) {
      this.emit();
      return;
    }
    this.apply((m) => addLink(m, from, target), { selected: target });
  }

  cancelLink() {
    if (this.state.linkFrom) this.set({ linkFrom: null });
  }

  removeLink(linkId: string) {
    this.apply((m) => removeLink(m, linkId));
  }

  /** Paste text or a Markdown outline as branches under the selected node. */
  paste(text: string): number {
    const items = pastedItems(text);
    if (!items.length) return 0;
    const parent = this.state.selected;
    let first: NodeId | null = null;
    const before = Object.keys(this.map.nodes).length;
    this.apply((m) => {
      const r = addOutline(m, parent, items);
      first = r.first;
      return r.map;
    });
    const added = Object.keys(this.map.nodes).length - before;
    if (first) this.set({ selected: first, focusRequest: this.focus(first) });
    this.notify(`Pasted ${added} node${added === 1 ? "" : "s"}`);
    return added;
  }

  undo() {
    if (!this.history.canUndo) return;
    this.history.undo();
    this.afterHistory();
  }

  redo() {
    if (!this.history.canRedo) return;
    this.history.redo();
    this.afterHistory();
  }

  private afterHistory() {
    const map = this.map;
    this.state = { ...this.state, editing: null, linkFrom: null };
    if (!map.nodes[this.state.selected]) this.state.selected = map.rootId;
    this.scheduleSave();
    this.emit();
  }

  focusNode(id: NodeId) {
    this.history.replace(reveal(this.map, id));
    this.set({ selected: id, editing: null, focusRequest: this.focus(id) });
  }

  private focus(id: NodeId) {
    return { id, n: (this.state.focusRequest?.n ?? 0) + 1 };
  }

  // ---- maps ---------------------------------------------------------------

  newMap(templateId = "blank") {
    const t = templateById(templateId) ?? templateById("blank")!;
    this.open(t.build());
    this.notify(`Created “${this.map.title}”`);
  }

  openMap(id: string) {
    const map = this.repo.load(id);
    if (map) this.open(map);
    else this.notify("That map could not be loaded");
  }

  deleteMap(id: string) {
    this.repo.remove(id);
    if (id === this.map.id) {
      const next = this.repo.list()[0];
      const map = next ? this.repo.load(next.id) : null;
      this.open(map ?? templateById("blank")!.build());
    } else {
      this.set({ maps: this.repo.list() });
    }
  }

  duplicateMap() {
    const copy: MindMap = JSON.parse(toJSON(this.map));
    copy.id = `m_${Date.now().toString(36)}`;
    copy.title = `${this.map.title} (copy)`;
    copy.nodes[copy.rootId] = { ...copy.nodes[copy.rootId]!, text: copy.title };
    this.open(copy);
  }

  /** Import a .json (mindspace) or .md/.txt (outline) file. */
  importText(text: string, filename: string) {
    try {
      const map = /\.json$/i.test(filename)
        ? fromJSON(text)
        : fromMarkdown(text, filename.replace(/\.[^.]+$/, "") || "Imported map");
      if (this.repo.load(map.id)) map.id = `m_${Date.now().toString(36)}`;
      this.open(map);
      this.notify(`Imported ${Object.keys(map.nodes).length} nodes`);
    } catch (err) {
      this.notify(err instanceof ImportError ? `Import failed: ${err.message}` : "Import failed");
    }
  }

  exportJSON(): string {
    return toJSON(this.map);
  }

  exportMarkdown(): string {
    return toMarkdown(this.map);
  }

  private open(map: MindMap) {
    this.flush();
    this.history.reset(map);
    this.repo.save(map);
    this.repo.lastOpened = map.id;
    this.set({
      selected: map.rootId,
      editing: null,
      linkFrom: null,
      maps: this.repo.list(),
      fitRequest: this.state.fitRequest + 1,
    });
  }

  // ---- view ---------------------------------------------------------------

  setViewport(viewport: Viewport) {
    const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, viewport.zoom));
    this.set({ viewport: { ...viewport, zoom } });
  }

  requestFit() {
    this.set({ fitRequest: this.state.fitRequest + 1 });
  }

  toggleTheme() {
    const theme: Theme = this.state.theme === "dark" ? "light" : "dark";
    try {
      globalThis.localStorage?.setItem("mindspace:theme", theme);
    } catch {
      /* ignore */
    }
    this.set({ theme });
  }

  notify(text: string) {
    this.set({ toast: { id: ++this.toastId, text } });
  }

  // ---- persistence --------------------------------------------------------

  private scheduleSave() {
    if (this.state.saveState !== "memory") this.state.saveState = "saving";
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flush(), 400);
  }

  /** Persist immediately (also called before switching maps and on page hide). */
  flush() {
    clearTimeout(this.saveTimer);
    this.saveTimer = undefined;
    const ok = this.repo.save(this.map);
    const saveState: SaveState = this.state.saveState === "memory" ? "memory" : ok ? "saved" : "error";
    this.set({ saveState, maps: this.repo.list() });
  }
}

function preferredTheme(): Theme {
  try {
    const stored = globalThis.localStorage?.getItem("mindspace:theme");
    if (stored === "light" || stored === "dark") return stored;
    return globalThis.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
  } catch {
    return "dark";
  }
}
