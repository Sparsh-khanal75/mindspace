import { useRef } from "react";
import { toSVG, DARK, LIGHT } from "../core/svg";
import { TEMPLATES } from "../core/templates";
import { downloadBlob, downloadText, slug, svgToPng } from "./download";
import type { Snapshot, Workspace } from "./workspace";

function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString();
}

export function Sidebar({ ws, snap }: { ws: Workspace; snap: Snapshot }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const name = slug(snap.map.title);
  const theme = snap.theme === "dark" ? DARK : LIGHT;

  const exportPng = async () => {
    try {
      downloadBlob(`${name}.png`, await svgToPng(toSVG(snap.map, theme), 2));
    } catch {
      ws.notify("PNG export failed — try SVG instead");
    }
  };

  return (
    <aside className="sidebar" aria-label="Maps">
      <div className="section">
        <h4>Your maps</h4>
        {snap.maps.map((m) => (
          <div key={m.id} className={`map-item ${m.id === snap.map.id ? "active" : ""}`} onClick={() => ws.openMap(m.id)} role="button" tabIndex={0}>
            <span className="name" title={m.title}>
              {m.title}
            </span>
            <span className="meta">{m.nodes}</span>
            <button
              className="del"
              title="Delete map"
              aria-label={`Delete ${m.title}`}
              onClick={(e) => {
                e.stopPropagation();
                if (confirm(`Delete “${m.title}”? This cannot be undone.`)) ws.deleteMap(m.id);
              }}
            >
              ✕
            </button>
          </div>
        ))}
        <div className="meta" style={{ color: "var(--dim)", fontSize: 11.5, padding: "4px 10px" }}>
          Last edit {ago(snap.map.updatedAt)}
        </div>
      </div>

      <div className="section">
        <h4>New from template</h4>
        {TEMPLATES.map((t) => (
          <button key={t.id} className="template" onClick={() => ws.newMap(t.id)}>
            {t.name}
            <small>{t.description}</small>
          </button>
        ))}
      </div>

      <div className="section">
        <h4>Export</h4>
        <div className="row">
          <button className="chip-btn" onClick={() => downloadText(`${name}.md`, ws.exportMarkdown(), "text/markdown")}>
            Markdown
          </button>
          <button className="chip-btn" onClick={() => downloadText(`${name}.json`, ws.exportJSON(), "application/json")}>
            JSON
          </button>
          <button className="chip-btn" onClick={() => downloadText(`${name}.svg`, toSVG(snap.map, theme), "image/svg+xml")}>
            SVG
          </button>
          <button className="chip-btn" onClick={exportPng}>
            PNG
          </button>
          <button
            className="chip-btn"
            title="Copy the map as a Markdown outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(ws.exportMarkdown());
                ws.notify("Outline copied to clipboard");
              } catch {
                ws.notify("Clipboard blocked — use the Markdown export");
              }
            }}
          >
            Copy outline
          </button>
        </div>
      </div>

      <div className="section">
        <h4>Import</h4>
        <div className="row">
          <button className="chip-btn" onClick={() => fileRef.current?.click()}>
            Open .md / .json…
          </button>
          <button className="chip-btn" onClick={() => ws.duplicateMap()}>
            Duplicate map
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".md,.markdown,.txt,.json"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            if (file.size > 2_000_000) return ws.notify("File is larger than 2 MB");
            ws.importText(await file.text(), file.name);
          }}
        />
      </div>
    </aside>
  );
}
