import { defineConfig } from "vitest/config"

// Tests for the registry tooling (the CLI and build script). UI is verified in the browser; see docs/design/system.md.
export default defineConfig({ test: { include: ["tests/**/*.test.ts"], environment: "node" } })
