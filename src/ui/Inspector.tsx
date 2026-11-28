import { useEffect, useState } from "react";
import { PALETTE } from "../core/colors";
import { descendants, nodeCount, pathTo } from "../core/map";
import type { Snapshot, Workspace } from "./workspace";

export function Inspector({ ws, snap }: { ws: Workspace; snap: Snapshot }) {
  const id = snap.selected;
  const node = snap.map.nodes[id];
  const [text, setText] = useState(node?.text ?? "");
  const [note, setNote] = useState(node?.note ?? "");

  // Re-sync local drafts when the selection or the underlying node changes (undo, edit on canvas).
  useEffect(() => {
    setText(node?.text ?? "");
    setNote(node?.note ?? "");
  }, [id, node?.text, node?.note]);

  if (!node) return null;
  const isRoot = node.parentId === null;
  const links = snap.map.links.filter((l) => l.from === id || l.to === id);
  const maxDepth = Math.max(...Object.keys(snap.map.nodes).map((n) => pathTo(snap.map, n).length - 1));

  return (
    <aside className="inspector" aria-label="Selected node">
      <div className="crumbs">{pathTo(snap.map, id).join("  ›  ")}</div>

      <div className="field">
        <label htmlFor="node-text">{isRoot ? "Central idea" : "Text"}</label>
        <input
          id="node-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => ws.rename(id, text)}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        />
      </div>

      <div className="field">
        <label htmlFor="node-note">Note</label>
        <textarea
          id="node-note"
          value={note}
          placeholder="Details, links, decisions… (saved when you click away)"
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => note !== (node.note ?? "") && ws.setNote(note)}
        />
      </div>

      {!isRoot && (
        <div className="field">
          <label>Branch colour</label>
          <div className="swatches">
            <button className={`swatch none ${node.color ? "" : "on"}`} title="Inherit from parent" onClick={() => ws.setColor(undefined)} />
            {PALETTE.map((c) => (
              <button key={c} className={`swatch ${node.color === c ? "on" : ""}`} style={{ background: c }} title={c} onClick={() => ws.setColor(c)} />
            ))}
          </div>
        </div>
      )}

      <div className="field">
        <label>Actions</label>
        <div className="row">
          <button className="chip-btn" onClick={() => ws.addChild()}>
            Add child
          </button>
          {!isRoot && (
            <button className="chip-btn" onClick={() => ws.addSibling()}>
              Add sibling
            </button>
          )}
          {node.parentId === snap.map.rootId && (
            <button className="chip-btn" onClick={() => ws.flipSide()}>
              Move to {node.side === "left" ? "right" : "left"}
            </button>
          )}
          {node.children.length > 0 && (
            <button className="chip-btn" onClick={() => ws.toggleCollapse()}>
              {node.collapsed ? "Expand" : "Collapse"}
            </button>
          )}
          <button className="chip-btn" onClick={() => ws.startLink()}>
            Link…
          </button>
          {!isRoot && (
            <button className="chip-btn" style={{ color: "var(--danger)" }} onClick={() => ws.remove()}>
              Delete
            </button>
          )}
        </div>
      </div>

      {links.length > 0 && (
        <div className="field">
          <label>Links</label>
          {links.map((l) => {
            const other = snap.map.nodes[l.from === id ? l.to : l.from]!;
            return (
              <div key={l.id} className="link-row">
                <button className="chip-btn" onClick={() => ws.focusNode(other.id)}>
                  {l.from === id ? "→" : "←"} {other.text}
                </button>
                <button className="chip-btn" title="Remove link" onClick={() => ws.removeLink(l.id)}>
                  ✕
                </button>
              </div>
            );
          })}
        </div>
      )}

      <div className="stats">
        <div className="stat">
          <b>{nodeCount(snap.map)}</b>
          <span>nodes in map</span>
        </div>
        <div className="stat">
          <b>{descendants(snap.map, id).length}</b>
          <span>under this node</span>
        </div>
        <div className="stat">
          <b>{snap.map.links.length}</b>
          <span>{snap.map.links.length === 1 ? "cross-link" : "cross-links"}</span>
        </div>
        <div className="stat">
          <b>{maxDepth}</b>
          <span>{maxDepth === 1 ? "level deep" : "levels deep"}</span>
        </div>
      </div>
    </aside>
  );
}
