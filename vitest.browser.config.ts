import { defineConfig } from "vitest/config"

// Behaviour tests that need a real browser: `npm run test:browser`. They start a Vite server and borrow
// playwright-core from starters/electron (see tests/browser/browser.ts), so the catalog needs no extra dependency.
export default defineConfig({ test: { include: ["tests/browser/**/*.test.ts"], globalSetup: "tests/browser/server.ts", environment: "node", testTimeout: 30_000, hookTimeout: 60_000 } })
