import { defineConfig } from "vitest/config"

// Integration tests that launch the real app. Every start has its own profile, so files run side by side:
// give each feature its own file. Three at a time, because each one is a whole Electron.
export default defineConfig({
  test: { include: ["tests/e2e/**/*.test.ts"], environment: "node", testTimeout: 60_000, hookTimeout: 60_000, maxWorkers: 3 },
})
