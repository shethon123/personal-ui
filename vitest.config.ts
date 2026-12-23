import { defineConfig } from "vitest/config"

// Tests for the registry tooling (the CLI and build script) and pure logic. UI is verified in the browser: by hand (see
// docs/design/system.md) and, for behaviour that broke before, by vitest.browser.config.ts.
export default defineConfig({ test: { include: ["tests/**/*.test.ts"], exclude: ["tests/browser/**"], environment: "node" } })
