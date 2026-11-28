/**
 * Markdown outline import/export, so maps round-trip with notes apps (Obsidian,
 * Notion, GitHub) and plain text.
 *
 *   # Root
 *   - Branch
 *     > optional note
 *     - Child
 */
import { fromOutline, toOutline, type OutlineItem } from "./outline";
import type { MindMap } from "./types";

export function toMarkdown(map: MindMap): string {
  const root = map.nodes[map.rootId]!;
  const lines = [`# ${root.text}`];
  if (root.note) lines.push("", ...root.note.split("\n").map((l) => `> ${l}`));
  lines.push("");
  const walk = (items: OutlineItem[], depth: number) => {
    for (const item of items) {
      const pad = "  ".repeat(depth);
      lines.push(`${pad}- ${item.text}`);
      if (item.note) lines.push(...item.note.split("\n").map((l) => `${pad}  > ${l}`));
      if (item.children) walk(item.children, depth + 1);
    }
  };
  walk(toOutline(map), 0);
  return lines.join("\n").trimEnd() + "\n";
}

const BULLET = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/;
const HEADING = /^(#{1,6})\s+(.*)$/;
const QUOTE = /^\s*>\s?(.*)$/;

interface Frame {
  level: number;
  item: OutlineItem;
}

/**
 * Parse a Markdown outline. The first H1 (or the first line) becomes the root;
 * H2..H6 headings and indented bullets become nested nodes; `>` lines are notes.
 */
export function fromMarkdown(source: string, fallbackTitle = "Imported map"): MindMap {
  const parsed = parseOutline(source);
  return fromOutline(parsed.title || fallbackTitle, parsed.items, parsed.rootNote);
}

export interface ParsedOutline {
  title: string;
  rootNote?: string;
  items: OutlineItem[];
}

/** Parse Markdown into a title, an optional root note and nested items. */
export function parseOutline(source: string): ParsedOutline {
  const lines = source.replace(/\r\n?/g, "\n").replace(/\t/g, "  ").split("\n");
  let title = "";
  const rootNote: string[] = [];
  const top: OutlineItem[] = [];
  const stack: Frame[] = [];
  let headingLevel = 0; // nesting contributed by the most recent heading
  let last: OutlineItem | null = null;

  const attach = (item: OutlineItem, level: number) => {
    while (stack.length && stack[stack.length - 1]!.level >= level) stack.pop();
    const parent = stack[stack.length - 1];
    if (parent) (parent.item.children ??= []).push(item);
    else top.push(item);
    stack.push({ level, item });
    last = item;
  };

  for (const raw of lines) {
    if (!raw.trim()) continue;
    const heading = raw.match(HEADING);
    if (heading) {
      const depth = heading[1]!.length;
      const text = clean(heading[2]!);
      if (depth === 1 && !title) {
        title = text;
        last = null;
        continue;
      }
      headingLevel = (depth - 1) * 100;
      attach({ text }, headingLevel);
      continue;
    }
    const quote = raw.match(QUOTE);
    if (quote) {
      const text = quote[1]!.trim();
      if (last) (last as OutlineItem).note = (last as OutlineItem).note ? `${(last as OutlineItem).note}\n${text}` : text;
      else if (!stack.length) rootNote.push(text);
      continue;
    }
    const bullet = raw.match(BULLET);
    if (bullet) {
      attach({ text: clean(bullet[2]!) }, headingLevel + 1 + Math.floor(bullet[1]!.length / 2));
      continue;
    }
    if (!title && !top.length) title = clean(raw);
  }
  return { title, items: top, ...(rootNote.length ? { rootNote: rootNote.join("\n") } : {}) };
}

/**
 * Turn pasted text into outline items: Markdown outlines keep their structure,
 * plain text becomes one item per non-empty line.
 */
export function pastedItems(text: string, limit = 500): OutlineItem[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const structured = trimmed.split("\n").some((l) => BULLET.test(l) || HEADING.test(l));
  if (!structured) {
    return trimmed
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, limit)
      .map((t) => ({ text: t.slice(0, 300) }));
  }
  const parsed = parseOutline(trimmed);
  return parsed.title ? [{ text: parsed.title, ...(parsed.items.length ? { children: parsed.items } : {}) }] : parsed.items;
}

/** Strip inline Markdown emphasis/links so node labels stay readable. */
function clean(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__|\*|_|`)(.+?)\1/g, "$2")
    .replace(/^\[[ xX]\]\s+/, "")
    .trim();
}
