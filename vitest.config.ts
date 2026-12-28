import { defineConfig } from "vitest/config";

// Separate from vite.config.ts: these are server tests and need no React plugins.
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    coverage: { include: ["server/**/*.ts", "evals/**/*.ts"] },
  },
});
