import { defineConfig } from "vitest/config"

// Unit tests for the main process logic. They need no Electron.
export default defineConfig({ test: { include: ["tests/unit/**/*.test.ts"], environment: "node" } })
