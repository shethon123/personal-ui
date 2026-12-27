import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

// Tests for the registry tooling (the CLI and build script) and pure logic. UI is verified in the browser: by hand (see
// docs/design/system.md) and, for behaviour that broke before, by vitest.browser.config.ts.
// Real installs, which need a network, are in vitest.install.config.ts.
export default defineConfig({
  // Rules of one item may import those of another by the same path as in the app.
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["tests/**/*.test.ts"], exclude: ["tests/browser/**", "tests/install/**"], environment: "node" },
})
