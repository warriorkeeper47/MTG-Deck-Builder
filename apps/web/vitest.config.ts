import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    // Per-file jsdom via a `// @vitest-environment jsdom` docblock once component tests are added —
    // defaulting to node avoids jsdom's setup cost (very slow over the WSL /mnt/c filesystem) for
    // plain logic tests like this one.
    environment: "node",
    setupFiles: ["./vitest.setup.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
