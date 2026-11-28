import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { edgePath, layout, linkPath, type Layout } from "../core/layout";
import { descendants } from "../core/map";
import type { NodeId } from "../core/types";
import type { Snapshot, Workspace } from "./workspace";

interface Props {
  ws: Workspace;
  snap: Snapshot;
}

type Gesture =
  | { kind: "pan"; sx: number; sy: number; vx: number; vy: number }
  | { kind: "node"; id: NodeId; sx: number; sy: number; moved: boolean };

const DRAG_THRESHOLD = 5;

export function Canvas({ ws, snap }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [panning, setPanning] = useState(false);
  const [drag, setDrag] = useState<{ id: NodeId; x: number; y: number; target: NodeId | null } | null>(null);
  const view = useMemo(() => layout(snap.map), [snap.map]);
  const { viewport: vp } = snap;

  const toWorld = useCallback(
    (clientX: number, clientY: number) => {
      const r = svgRef.current!.getBoundingClientRect();
      return { x: (clientX - r.left - vp.x) / vp.zoom, y: (clientY - r.top - vp.y) / vp.zoom };
    },
    [vp],
  );

  // Fit the whole map when asked (new map, "fit" button, collapse/expand all).
  useLayoutEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    if (!width || !height) return;
    const b = view.bounds;
    const zoom = Math.min(1.15, Math.max(0.25, Math.min((width - 80) / (b.maxX - b.minX), (height - 80) / (b.maxY - b.minY))));
    ws.setViewport({
      zoom,
      x: width / 2 - ((b.minX + b.maxX) / 2) * zoom,
      y: height / 2 - ((b.minY + b.maxY) / 2) * zoom,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap.fitRequest]);

  // Scroll a node into view when it is created or found by search.
  useEffect(() => {
    const req = snap.focusRequest;
    const el = svgRef.current;
    if (!req || !el) return;
    const n = view.nodes[req.id];
    if (!n) return;
    const { width, height } = el.getBoundingClientRect();
    const sx = vp.x + n.x * vp.zoom;
    const sy = vp.y + n.y * vp.zoom;
    const margin = 60;
    if (sx < margin || sy < margin || sx + n.width * vp.zoom > width - margin || sy + n.height * vp.zoom > height - margin) {
      ws.setViewport({ ...vp, x: width / 2 - (n.x + n.width / 2) * vp.zoom, y: height / 2 - (n.y + n.height / 2) * vp.zoom });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap.focusRequest]);

  // Wheel zoom around the cursor (non-passive so we can prevent page zoom/scroll).
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const current = ws.getSnapshot().viewport;
      const r = el.getBoundingClientRect();
      if (!e.ctrlKey && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        ws.setViewport({ ...current, x: current.x - e.deltaX });
        return;
      }
      const zoom = Math.min(2.5, Math.max(0.2, current.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))));
      const mx = e.clientX - r.left;
      const my = e.clientY - r.top;
      ws.setViewport({ zoom, x: mx - (mx - current.x) * (zoom / current.zoom), y: my - (my - current.y) * (zoom / current.zoom) });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [ws]);

  const dropTarget = (id: NodeId, x: number, y: number): NodeId | null => {
    const banned = new Set([id, ...descendants(snap.map, id)]);
    for (const n of Object.values(view.nodes)) {
      if (!banned.has(n.id) && x >= n.x && x <= n.x + n.width && y >= n.y && y <= n.y + n.height) return n.id;
    }
    return null;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const nodeEl = (e.target as Element).closest("[data-node]");
    if (nodeEl) {
      gesture.current = { kind: "node", id: nodeEl.getAttribute("data-node")!, sx: e.clientX, sy: e.clientY, moved: false };
    } else {
      if (snap.editing) ws.cancelEdit();
      if (snap.linkFrom) ws.cancelLink();
      gesture.current = { kind: "pan", sx: e.clientX, sy: e.clientY, vx: vp.x, vy: vp.y };
      setPanning(true);
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g) return;
    if (g.kind === "pan") {
      ws.setViewport({ ...vp, x: g.vx + e.clientX - g.sx, y: g.vy + e.clientY - g.sy });
      return;
    }
    if (!g.moved && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < DRAG_THRESHOLD) return;
    if (g.id === snap.map.rootId || snap.linkFrom) return;
    g.moved = true;
    const w = toWorld(e.clientX, e.clientY);
    setDrag({ id: g.id, x: w.x, y: w.y, target: dropTarget(g.id, w.x, w.y) });
  };

  const onPointerUp = () => {
    const g = gesture.current;
    gesture.current = null;
    setPanning(false);
    if (!g || g.kind !== "node") return;
    if (g.moved) {
      if (drag?.target) ws.move(g.id, drag.target);
      setDrag(null);
    } else {
      ws.select(g.id);
    }
  };

  const classes = ["canvas", panning && "panning", snap.linkFrom && "linking"].filter(Boolean).join(" ");

  return (
    <div className="canvas-wrap">
      <svg
        ref={svgRef}
        className={classes}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={(e) => {
          const id = (e.target as Element).closest("[data-node]")?.getAttribute("data-node");
          if (id) ws.startEdit(id);
        }}
        role="tree"
        aria-label={`Mind map: ${snap.map.title}`}
      >
        <defs>
          <linearGradient id="root-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6366f1" />
            <stop offset="1" stopColor="#14b8a6" />
          </linearGradient>
          <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
          </marker>
        </defs>
        <g transform={`translate(${vp.x} ${vp.y}) scale(${vp.zoom})`}>
          <Edges view={view} />
          <CrossLinks view={view} snap={snap} />
          {Object.values(view.nodes).map((n) => (
            <NodeView key={n.id} ws={ws} snap={snap} view={view} id={n.id} dragging={drag?.id === n.id} drop={drag?.target === n.id} />
          ))}
          {drag && <Ghost text={snap.map.nodes[drag.id]!.text} x={drag.x} y={drag.y} />}
        </g>
      </svg>
      {snap.editing && view.nodes[snap.editing] && <InlineEditor ws={ws} snap={snap} view={view} />}
      <div className="hint">
        <span>
          <kbd>Tab</kbd> child
        </span>
        <span>
          <kbd>Enter</kbd> sibling
        </span>
        <span>
          <kbd>F2</kbd> edit
        </span>
        <span>
          <kbd>Ctrl K</kbd> search
        </span>
        <span>
          <kbd>?</kbd> all shortcuts
        </span>
      </div>
    </div>
  );
}

function Edges({ view }: { view: Layout }) {
  return (
    <g>
      {view.edges.map((e) => {
        const p = view.nodes[e.from]!;
        const c = view.nodes[e.to]!;
        return <path key={`${e.from}-${e.to}`} className="edge" d={edgePath(p, c)} stroke={e.color} strokeWidth={c.depth === 1 ? 3 : 2} opacity={0.9} />;
      })}
    </g>
  );
}

function CrossLinks({ view, snap }: { view: Layout; snap: Snapshot }) {
  return (
    <g style={{ color: "var(--accent-2)" }}>
      {snap.map.links.map((l) => {
        const a = view.nodes[l.from];
        const b = view.nodes[l.to];
        if (!a || !b) return null;
        return <path key={l.id} className="xlink" d={linkPath(a, b)} markerEnd="url(#arrow)" />;
      })}
    </g>
  );
}

function NodeView({ ws, snap, view, id, dragging, drop }: { ws: Workspace; snap: Snapshot; view: Layout; id: NodeId; dragging: boolean; drop: boolean }) {
  const p = view.nodes[id]!;
  const node = snap.map.nodes[id]!;
  const m = p.metrics;
  const isRoot = p.depth === 0;
  const selected = snap.selected === id;
  const cls = ["node", isRoot && "root", selected && "selected", dragging && "dragging", drop && "drop"].filter(Boolean).join(" ");
  const weight = isRoot ? 700 : p.depth === 1 ? 600 : 500;
  const toggleX = p.side === "left" ? -11 : p.width + 11;

  return (
    <g className={cls} data-node={id} transform={`translate(${p.x} ${p.y})`} role="treeitem" aria-selected={selected} aria-expanded={node.children.length ? !node.collapsed : undefined}>
      <rect className="ring" x={-4} y={-4} width={p.width + 8} height={p.height + 8} rx={isRoot ? 19 : 13} />
      <rect
        className="box"
        width={p.width}
        height={p.height}
        rx={isRoot ? 16 : 10}
        stroke={isRoot ? "none" : p.color}
        strokeWidth={p.depth === 1 ? 2 : 1.5}
        style={isRoot ? { fill: "url(#root-grad)" } : undefined}
      />
      {m.lines.map((line, i) => (
        <text key={i} x={p.width / 2} y={m.padY + m.lineHeight * (i + 0.5)} textAnchor="middle" dominantBaseline="central" fontSize={m.fontSize} fontWeight={weight}>
          {line}
        </text>
      ))}
      {node.note && <circle className="note-dot" cx={p.width - 7} cy={7} r={3.5} />}
      {!isRoot && node.children.length > 0 && (
        <g
          className={`toggle ${node.collapsed ? "collapsed" : "expanded"}`}
          transform={`translate(${toggleX} ${p.height / 2})`}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            ws.toggleCollapse(id);
          }}
        >
          <circle r={node.collapsed ? 10 : 7} stroke={p.color} />
          <text textAnchor="middle" dominantBaseline="central" fill={p.color}>
            {node.collapsed ? descendants(snap.map, id).length : "−"}
          </text>
        </g>
      )}
    </g>
  );
}

function Ghost({ text, x, y }: { text: string; x: number; y: number }) {
  const label = text.length > 24 ? text.slice(0, 23) + "…" : text;
  const width = Math.max(80, label.length * 7.5 + 24);
  return (
    <g className="ghost" transform={`translate(${x + 12} ${y + 12})`} pointerEvents="none">
      <rect width={width} height={30} rx={9} />
      <text x={width / 2} y={15} textAnchor="middle" dominantBaseline="central" fontSize={13}>
        {label}
      </text>
    </g>
  );
}

function InlineEditor({ ws, snap, view }: Props & { view: Layout }) {
  const id = snap.editing!;
  const p = view.nodes[id]!;
  const ref = useRef<HTMLTextAreaElement>(null);
  const vp = snap.viewport;
  const width = Math.max(p.width, 180);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, [id]);

  const commit = () => ws.commitEdit(ref.current?.value ?? "");

  return (
    <textarea
      ref={ref}
      className="editor"
      defaultValue={snap.map.nodes[id]!.text}
      aria-label="Edit node text"
      style={{
        left: vp.x + (p.x - (width - p.width) / 2) * vp.zoom,
        top: vp.y + p.y * vp.zoom,
        width: width * vp.zoom,
        height: Math.max(p.height, 36) * vp.zoom,
        fontSize: p.metrics.fontSize * vp.zoom,
        fontWeight: p.depth === 0 ? 700 : p.depth === 1 ? 600 : 500,
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          commit();
        } else if (e.key === "Escape") {
          ws.cancelEdit();
        } else if (e.key === "Tab") {
          e.preventDefault();
          commit();
          ws.addChild();
        }
      }}
      onBlur={() => {
        if (ws.getSnapshot().editing === id) commit();
      }}
    />
  );
}
