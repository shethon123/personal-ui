import { defineConfig } from "vitest/config"

// Behaviour tests that need a real browser: `npm run test:browser`. They start a Vite server and borrow
// playwright-core from starters/electron (see tests/browser/browser.ts), so the catalog needs no extra dependency.
// `expect.poll` often starts while the page is still loading, beside the other files' pages, so it waits as long as the
// other steps do (5 s, set in browser.ts), not Vitest's 1 s.
export default defineConfig({ test: { include: ["tests/browser/**/*.test.ts"], globalSetup: "tests/browser/server.ts", environment: "node", testTimeout: 30_000, hookTimeout: 60_000, expect: { poll: { timeout: 5_000 } } } })
