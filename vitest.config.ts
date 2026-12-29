import { defineConfig } from "vitest/config";

// Separate from vite.config.ts: tests need no React plugins. Component tests (.tsx) opt into jsdom per file.
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.{ts,tsx}"],
    coverage: { include: ["server/**/*.ts", "evals/**/*.ts"] },
  },
});
