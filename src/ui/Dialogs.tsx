import { useEffect, useMemo, useRef, useState } from "react";
import { search } from "../core/search";
import { SHORTCUTS } from "./shortcuts";
import type { Snapshot, Workspace } from "./workspace";

/** Wrap the first case-insensitive match of `query` in <mark>. */
function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim().toLowerCase();
  const i = q ? text.toLowerCase().indexOf(q) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

export function SearchPalette({ ws, snap, onClose }: { ws: Workspace; snap: Snapshot; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const hits = useMemo(() => search(snap.map, query, 30), [snap.map, query]);

  useEffect(() => inputRef.current?.focus(), []);
  useEffect(() => setActive(0), [query]);

  const choose = (i: number) => {
    const hit = hits[i];
    if (!hit) return;
    ws.focusNode(hit.id);
    onClose();
  };

  return (
    <div className="backdrop" onPointerDown={onClose}>
      <div className="dialog" role="dialog" aria-label="Search" onPointerDown={(e) => e.stopPropagation()}>
        <div style={{ padding: 12 }}>
          <input
            ref={inputRef}
            className="palette-input"
            placeholder="Search nodes and notes…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") setActive((a) => Math.min(hits.length - 1, a + 1));
              else if (e.key === "ArrowUp") setActive((a) => Math.max(0, a - 1));
              else if (e.key === "Enter") choose(active);
              else if (e.key === "Escape") onClose();
              else return;
              e.preventDefault();
            }}
          />
        </div>
        <div className="results">
          {query && !hits.length && <div style={{ padding: "10px 16px", color: "var(--dim)" }}>No matches</div>}
          {hits.map((h, i) => (
            <button key={h.id} className={`result ${i === active ? "active" : ""}`} onMouseEnter={() => setActive(i)} onClick={() => choose(i)}>
              <Highlight text={h.text} query={query} />
              {h.inNote && <span style={{ color: "var(--accent-2)" }}> · in note</span>}
              <small>{h.path.slice(0, -1).join(" › ") || "Central idea"}</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function HelpDialog({ onClose }: { onClose: () => void }) {
  return (
    <div className="backdrop" onPointerDown={onClose}>
      <div className="dialog" role="dialog" aria-label="Keyboard shortcuts" onPointerDown={(e) => e.stopPropagation()}>
        <header>
          Keyboard shortcuts
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>
        <div className="shortcuts">
          {SHORTCUTS.map((s) => (
            <div key={s.keys} style={{ display: "contents" }}>
              <span>
                {s.keys.split(" / ").map((k, i) => (
                  <span key={k}>
                    {i > 0 && " / "}
                    <kbd>{k}</kbd>
                  </span>
                ))}
              </span>
              <span>{s.label}</span>
            </div>
          ))}
          <span>
            <kbd>Drag</kbd>
          </span>
          <span>Drop a node onto another to move its branch</span>
        </div>
      </div>
    </div>
  );
}

export function Toast({ snap }: { snap: Snapshot }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!snap.toast) return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 2600);
    return () => clearTimeout(t);
  }, [snap.toast]);
  if (!visible || !snap.toast) return null;
  return (
    <div className="toast" role="status">
      {snap.toast.text}
    </div>
  );
}
