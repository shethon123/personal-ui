import { defineConfig } from "vitest/config"

// `npm run test:install`: installs the built registry into new npm and pnpm apps and the starter with the real shadcn CLI, then checks and
// builds them. It needs a network, pnpm, and the Chromium of `npm run test:browser`, so it is not part of `npm test`.
export default defineConfig({
  test: { include: ["tests/install/**/*.test.ts"], globalSetup: "tests/install/setup.ts", environment: "node", testTimeout: 240_000, hookTimeout: 240_000, maxConcurrency: 6 },
})
