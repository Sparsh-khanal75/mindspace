import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Relative base so the build works on GitHub Pages and from any sub-path.
  base: "./",
  plugins: [react()],
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      // Logic lives in core/ and the workspace store; React views are thin renderers.
      include: ["src/core/**", "src/ui/workspace.ts", "src/ui/shortcuts.ts"],
      reporter: ["text", "lcov"],
      thresholds: { lines: 85, functions: 85, branches: 75, statements: 85 },
    },
  },
});
