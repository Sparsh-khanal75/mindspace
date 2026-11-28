/** Standalone SVG rendering of a map (used for SVG/PNG export). Pure and escaped. */
import { edgePath, layout, linkPath } from "./layout";
import type { MindMap } from "./types";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface SvgTheme {
  background: string;
  nodeFill: string;
  text: string;
  rootText: string;
}

export const LIGHT: SvgTheme = { background: "#f8fafc", nodeFill: "#ffffff", text: "#0f172a", rootText: "#ffffff" };
export const DARK: SvgTheme = { background: "#0b1020", nodeFill: "#141b2d", text: "#e2e8f0", rootText: "#ffffff" };

export function toSVG(map: MindMap, theme: SvgTheme = LIGHT, padding = 48): string {
  const view = layout(map);
  const { minX, minY, maxX, maxY } = view.bounds;
  const width = Math.ceil(maxX - minX + padding * 2);
  const height = Math.ceil(maxY - minY + padding * 2);
  const out: string[] = [];
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX - padding} ${minY - padding} ${width} ${height}" font-family="Inter, system-ui, -apple-system, Segoe UI, sans-serif">`,
    `<title>${esc(map.title)}</title>`,
    `<defs><linearGradient id="root-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6366f1"/><stop offset="1" stop-color="#14b8a6"/></linearGradient></defs>`,
    `<rect x="${minX - padding}" y="${minY - padding}" width="${width}" height="${height}" fill="${theme.background}"/>`,
  );
  for (const e of view.edges) {
    const p = view.nodes[e.from]!;
    const c = view.nodes[e.to]!;
    out.push(`<path d="${edgePath(p, c)}" fill="none" stroke="${e.color}" stroke-width="${c.depth === 1 ? 3 : 2}" stroke-linecap="round" opacity="0.85"/>`);
  }
  for (const l of map.links) {
    const a = view.nodes[l.from];
    const b = view.nodes[l.to];
    if (a && b) out.push(`<path d="${linkPath(a, b)}" fill="none" stroke="#94a3b8" stroke-width="1.6" stroke-dasharray="6 5"/>`);
  }
  for (const n of Object.values(view.nodes)) {
    const m = n.metrics;
    const isRoot = n.depth === 0;
    const fill = isRoot ? "url(#root-grad)" : theme.nodeFill;
    const stroke = isRoot ? "none" : n.color;
    const textColor = isRoot ? theme.rootText : theme.text;
    const weight = isRoot ? 700 : n.depth === 1 ? 600 : 500;
    out.push(
      `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="${isRoot ? 16 : 10}" fill="${fill}" stroke="${stroke}" stroke-width="${n.depth === 1 ? 2 : 1.5}"/>`,
    );
    m.lines.forEach((line, i) => {
      const y = n.y + m.padY + m.lineHeight * (i + 0.5);
      out.push(
        `<text x="${n.x + n.width / 2}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${m.fontSize}" font-weight="${weight}" fill="${textColor}">${esc(line)}</text>`,
      );
    });
  }
  out.push("</svg>");
  return out.join("\n");
}
