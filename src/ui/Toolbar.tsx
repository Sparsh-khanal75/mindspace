import type { Snapshot, Workspace } from "./workspace";

const SAVE_LABEL = {
  saved: "Saved locally",
  saving: "Saving…",
  error: "Not saved: storage full",
  memory: "Storage unavailable: export to keep your work",
} as const;

interface Props {
  ws: Workspace;
  snap: Snapshot;
  onSearch: () => void;
  onHelp: () => void;
}

export function Toolbar({ ws, snap, onSearch, onHelp }: Props) {
  const zoomBy = (factor: number) => {
    const vp = snap.viewport;
    const el = document.querySelector(".canvas")!.getBoundingClientRect();
    const cx = el.width / 2;
    const cy = el.height / 2;
    const zoom = Math.min(2.5, Math.max(0.2, vp.zoom * factor));
    ws.setViewport({ zoom, x: cx - (cx - vp.x) * (zoom / vp.zoom), y: cy - (cy - vp.y) * (zoom / vp.zoom) });
  };

  return (
    <header className="topbar">
      <div className="brand">
        <img src="./favicon.svg" width={26} height={26} alt="" />
        <span>mindspace</span>
      </div>
      <div className="title" title={snap.map.title}>
        {snap.map.title}
      </div>
      <span className={`save ${snap.saveState === "error" ? "error" : ""}`}>{SAVE_LABEL[snap.saveState]}</span>
      <div className="spacer" />
      <div className="group">
        <button className="icon-btn" onClick={() => ws.addChild()} title="Add child (Tab)">
          ＋ Child
        </button>
        <button className="icon-btn" onClick={() => ws.addSibling()} title="Add sibling (Enter)">
          ＋ Sibling
        </button>
        <button className="icon-btn" onClick={() => ws.startLink()} title="Link to another node (L)">
          ⤳ Link
        </button>
      </div>
      <div className="group">
        <button className="icon-btn" onClick={() => ws.undo()} disabled={!snap.canUndo} title="Undo (Ctrl+Z)" aria-label="Undo">
          ↶
        </button>
        <button className="icon-btn" onClick={() => ws.redo()} disabled={!snap.canRedo} title="Redo (Ctrl+Shift+Z)" aria-label="Redo">
          ↷
        </button>
      </div>
      <div className="group">
        <button className="icon-btn" onClick={() => ws.setAllCollapsed(true)} title="Collapse all branches">
          ⊟
        </button>
        <button className="icon-btn" onClick={() => ws.setAllCollapsed(false)} title="Expand all branches">
          ⊞
        </button>
        <button className="icon-btn" onClick={() => zoomBy(1 / 1.2)} title="Zoom out (−)" aria-label="Zoom out">
          −
        </button>
        <span className="zoom-label">{Math.round(snap.viewport.zoom * 100)}%</span>
        <button className="icon-btn" onClick={() => zoomBy(1.2)} title="Zoom in (+)" aria-label="Zoom in">
          +
        </button>
        <button className="icon-btn" onClick={() => ws.requestFit()} title="Fit to screen (Ctrl+0)">
          ⤢ Fit
        </button>
      </div>
      <button className="icon-btn" onClick={onSearch} title="Search (Ctrl+K)">
        ⌕ Search
      </button>
      <button className="icon-btn" onClick={() => ws.toggleTheme()} title="Toggle theme" aria-label="Toggle theme">
        {snap.theme === "dark" ? "☀" : "☾"}
      </button>
      <button className="icon-btn" onClick={onHelp} title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">
        ?
      </button>
    </header>
  );
}
