/**
 * Deterministic text measurement for node boxes. Using an estimate instead of the
 * DOM keeps layout pure (testable, usable for SVG export) and fast for big maps.
 */

export interface NodeMetrics {
  lines: string[];
  width: number;
  height: number;
  fontSize: number;
  lineHeight: number;
  padX: number;
  padY: number;
}

const STYLE = [
  { fontSize: 20, maxChars: 22, padX: 22, padY: 14, weight: 700 },
  { fontSize: 15, maxChars: 26, padX: 16, padY: 10, weight: 600 },
  { fontSize: 13.5, maxChars: 30, padX: 12, padY: 7, weight: 500 },
] as const;

export function styleFor(depth: number) {
  return STYLE[Math.min(depth, STYLE.length - 1)]!;
}

/** Greedy word wrap; words longer than the limit are hard-split. */
export function wrap(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [""];
  const lines: string[] = [];
  let line = "";
  for (let word of words) {
    while (word.length > maxChars) {
      if (line) {
        lines.push(line);
        line = "";
      }
      lines.push(word.slice(0, maxChars));
      word = word.slice(maxChars);
    }
    if (!line) line = word;
    else if (line.length + 1 + word.length <= maxChars) line += " " + word;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const CHAR_WIDTH = 0.58; // average glyph width relative to font size (system sans-serif)

export function measure(text: string, depth: number): NodeMetrics {
  const s = styleFor(depth);
  const lines = wrap(text, s.maxChars);
  const lineHeight = Math.round(s.fontSize * 1.35);
  const longest = Math.max(...lines.map((l) => l.length), 1);
  return {
    lines,
    fontSize: s.fontSize,
    lineHeight,
    padX: s.padX,
    padY: s.padY,
    width: Math.max(depth === 0 ? 120 : 56, Math.round(longest * s.fontSize * CHAR_WIDTH + s.padX * 2)),
    height: Math.round(lines.length * lineHeight + s.padY * 2),
  };
}
