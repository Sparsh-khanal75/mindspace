<div align="center">

<img src="public/favicon.svg" width="72" alt="mindspace logo">

# mindspace

**An offline-first mind-mapping canvas.** Think in branches, drive it from the keyboard, keep everything on your own device.

[![CI](https://github.com/Sparsh-khanal75/mindspace/actions/workflows/ci.yml/badge.svg)](https://github.com/Sparsh-khanal75/mindspace/actions/workflows/ci.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![React](https://img.shields.io/badge/React-19-61dafb)
![Tests](https://img.shields.io/badge/tests-77%20passing-brightgreen)
![License](https://img.shields.io/badge/license-MIT-green)

</div>

![mindspace in dark mode: an incident-response map with a cross-link and the inspector open](docs/screenshots/dark.png)

mindspace is a fast, private mind-mapping app that runs entirely in the browser. You can capture ideas as fast as you can type (<kbd>Tab</kbd> for a child, <kbd>Enter</kbd> for a sibling). Drag branches around, link related ideas across the tree and attach notes. Search everything, then export to Markdown, JSON, SVG or PNG. There's no account and no server: maps are saved in your browser's local storage.

## Features

- **Keyboard-first editing**: add, edit, delete, reorder and navigate without touching the mouse. Arrow keys follow what you see on screen.
- **Automatic layout**: a balanced two-sided tidy tree that never overlaps, with colours per branch.
- **Drag to re-organise**: drop a node onto another to move its whole branch. Moves that would create a cycle are rejected.
- **Cross-links and notes**: connect ideas that live in different branches, and keep details in the side panel.
- **Undo / redo** for every change (200 steps).
- **Search** (<kbd>Ctrl</kbd> + <kbd>K</kbd>): case- and accent-insensitive across text and notes. It expands collapsed branches to show the result.
- **Paste to build**: paste plain lines or a Markdown outline and it becomes branches under the selected node.
- **Import / export**: Markdown outlines (works with Obsidian, Notion, GitHub), validated JSON, SVG and PNG, plus copy-as-outline.
- **Templates**: brainstorm, project plan, study topic, a NIST SP 800-61 **incident response plan** and a **STRIDE threat model**.
- **Local-first and resilient**: autosave with a debounce, flush on tab close, and graceful fallback when storage is full or blocked.
- **Dark and light themes**, collapsible branches, zoom and pan, fit to screen.

| Search | Light theme |
|---|---|
| ![Search palette with highlighted matches](docs/screenshots/search.png) | ![Welcome map in light theme](docs/screenshots/light.png) |

## Getting started

Requires Node.js 22 or newer.

```bash
git clone https://github.com/Sparsh-khanal75/mindspace.git
cd mindspace
npm install
npm run dev          # http://localhost:5173
```

```bash
npm test             # 77 unit tests (Vitest + jsdom)
npm run coverage     # coverage report with thresholds
npm run build        # type-check + production build in dist/
```

The production build is a static site with a relative base path, so `dist/` can be hosted anywhere. To publish it on GitHub Pages, set **Settings → Pages → Source** to **GitHub Actions**, then run the *Deploy to GitHub Pages* workflow.

## Keyboard shortcuts

| Keys | Action |
|---|---|
| <kbd>Tab</kbd> / <kbd>Enter</kbd> | Add child / sibling (start typing straight away) |
| <kbd>F2</kbd> or <kbd>Space</kbd>, double-click | Edit text |
| <kbd>Delete</kbd> | Delete node and its branch |
| <kbd>←</kbd> <kbd>↑</kbd> <kbd>→</kbd> <kbd>↓</kbd> | Move selection |
| <kbd>Alt</kbd> + <kbd>↑</kbd> / <kbd>↓</kbd> | Reorder among siblings |
| <kbd>.</kbd> | Collapse / expand branch |
| <kbd>L</kbd> | Link to another node |
| <kbd>Ctrl</kbd> + <kbd>Z</kbd> / <kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>Z</kbd> | Undo / redo |
| <kbd>Ctrl</kbd> + <kbd>K</kbd> | Search |
| <kbd>Ctrl</kbd> + <kbd>V</kbd> | Paste text or a Markdown outline as branches |
| <kbd>Ctrl</kbd> + <kbd>0</kbd>, <kbd>+</kbd> / <kbd>−</kbd> | Fit, zoom in / out |
| <kbd>?</kbd> | Show all shortcuts |

## Architecture

```
src/
├── core/                 framework-free, pure TypeScript (fully unit-tested)
│   ├── map.ts            immutable operations: add, edit, move, delete, links
│   ├── layout.ts         two-sided tidy-tree layout + edge/link paths
│   ├── measure.ts        deterministic text wrapping and node sizing
│   ├── history.ts        bounded undo/redo over immutable snapshots
│   ├── markdown.ts       outline import/export and paste parsing
│   ├── serialize.ts      validated JSON import (cycles, orphans, unsafe fields)
│   ├── search.ts         accent-insensitive search + reveal
│   ├── navigation.ts     spatial keyboard navigation
│   ├── storage.ts        local-first repository with failure handling
│   ├── svg.ts            standalone, escaped SVG export
│   └── templates.ts      starter maps
└── ui/                   React 19 views over a small external store
    ├── workspace.ts      app state: history, selection, viewport, autosave
    ├── Canvas.tsx        SVG canvas: pan, zoom, drag-to-reparent, inline editor
    ├── shortcuts.ts      one table drives key handling and the help dialog
    └── …                 toolbar, sidebar, inspector, dialogs
```

Every edit is a pure function that returns a new map (`(map) => map`). That makes undo/redo a stack of snapshots and lets the whole core be tested without a browser. React subscribes to the workspace with `useSyncExternalStore`. Layout is computed from text metrics instead of the DOM, so the canvas and the SVG/PNG exports always match.

**Security notes.** Imported JSON is structurally validated: every node must be reachable once from the root, colours are restricted to hex, and unknown fields are dropped. All user text is escaped in SVG exports and rendered as text nodes in the UI.

## License

[MIT](LICENSE) © Sparsh Khanal
