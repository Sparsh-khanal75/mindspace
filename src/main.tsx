import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./ui/App";
import { Workspace } from "./ui/workspace";
import "./styles.css";

const workspace = new Workspace();
// Never lose the last edit when the tab is closed or hidden.
window.addEventListener("pagehide", () => workspace.flush());
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") workspace.flush();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App ws={workspace} />
  </StrictMode>,
);
