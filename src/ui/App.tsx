import { useEffect, useState, useSyncExternalStore } from "react";
import { Canvas } from "./Canvas";
import { HelpDialog, SearchPalette, Toast } from "./Dialogs";
import { Inspector } from "./Inspector";
import { handleKey } from "./shortcuts";
import { Sidebar } from "./Sidebar";
import { Toolbar } from "./Toolbar";
import type { Workspace } from "./workspace";

export function App({ ws }: { ws: Workspace }) {
  const snap = useSyncExternalStore(ws.subscribe, ws.getSnapshot);
  const [searchOpen, setSearchOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = snap.theme;
  }, [snap.theme]);

  useEffect(() => {
    document.title = `${snap.map.title} · mindspace`;
  }, [snap.map.title]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (searchOpen || helpOpen) {
        if (e.key === "Escape") {
          setSearchOpen(false);
          setHelpOpen(false);
        }
        return;
      }
      const handled = handleKey(e, ws, {
        openSearch: () => setSearchOpen(true),
        openHelp: () => setHelpOpen(true),
        closeOverlays: () => false,
      });
      if (handled) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ws, searchOpen, helpOpen]);

  // Paste text or a Markdown outline onto the canvas to create branches.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (searchOpen || helpOpen || (target && /^(INPUT|TEXTAREA)$/.test(target.tagName))) return;
      const text = e.clipboardData?.getData("text/plain");
      if (text && ws.paste(text)) e.preventDefault();
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [ws, searchOpen, helpOpen]);

  return (
    <div className="app">
      <Toolbar ws={ws} snap={snap} onSearch={() => setSearchOpen(true)} onHelp={() => setHelpOpen(true)} />
      <Sidebar ws={ws} snap={snap} />
      <Canvas ws={ws} snap={snap} />
      <Inspector ws={ws} snap={snap} />
      {searchOpen && <SearchPalette ws={ws} snap={snap} onClose={() => setSearchOpen(false)} />}
      {helpOpen && <HelpDialog onClose={() => setHelpOpen(false)} />}
      <Toast snap={snap} />
    </div>
  );
}
