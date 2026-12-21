import { defineConfig } from "vitest/config"

// Integration tests that launch the real app. Run one at a time; each starts Electron.
export default defineConfig({
  test: { include: ["tests/e2e/**/*.test.ts"], environment: "node", testTimeout: 60_000, hookTimeout: 60_000, fileParallelism: false },
})
