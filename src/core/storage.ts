/**
 * Local-first persistence. Maps live in the browser's localStorage, so nothing
 * leaves the device. All access is guarded because storage can be unavailable
 * (private mode, quota exceeded, disabled cookies).
 */
import { fromJSON, toJSON } from "./serialize";
import type { MindMap } from "./types";

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface MapSummary {
  id: string;
  title: string;
  updatedAt: string;
  nodes: number;
}

const PREFIX = "mindspace:";
const INDEX = `${PREFIX}index`;
const LAST = `${PREFIX}last`;

export class MapRepository {
  constructor(private readonly kv: KeyValueStore | null = safeLocalStorage()) {}

  get available(): boolean {
    return this.kv !== null;
  }

  list(): MapSummary[] {
    const raw = this.read(INDEX);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as MapSummary[];
      return Array.isArray(parsed) ? parsed.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) : [];
    } catch {
      return [];
    }
  }

  load(id: string): MindMap | null {
    const raw = this.read(PREFIX + "map:" + id);
    if (!raw) return null;
    try {
      return fromJSON(raw);
    } catch {
      return null;
    }
  }

  /** Returns false when the write failed (e.g. storage quota exceeded). */
  save(map: MindMap): boolean {
    const summary: MapSummary = { id: map.id, title: map.title, updatedAt: map.updatedAt, nodes: Object.keys(map.nodes).length };
    const index = this.list().filter((m) => m.id !== map.id);
    return this.write(PREFIX + "map:" + map.id, toJSON(map)) && this.write(INDEX, JSON.stringify([summary, ...index]));
  }

  remove(id: string): void {
    this.write(INDEX, JSON.stringify(this.list().filter((m) => m.id !== id)));
    try {
      this.kv?.removeItem(PREFIX + "map:" + id);
    } catch {
      /* ignore */
    }
  }

  get lastOpened(): string | null {
    return this.read(LAST);
  }

  set lastOpened(id: string | null) {
    if (id) this.write(LAST, id);
  }

  private read(key: string): string | null {
    try {
      return this.kv?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): boolean {
    try {
      if (!this.kv) return false;
      this.kv.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }
}

function safeLocalStorage(): KeyValueStore | null {
  try {
    const ls = globalThis.localStorage;
    const probe = `${PREFIX}probe`;
    ls.setItem(probe, "1");
    ls.removeItem(probe);
    return ls;
  } catch {
    return null;
  }
}

/** In-memory store, used for tests and when localStorage is unavailable. */
export class MemoryStore implements KeyValueStore {
  private data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
}
