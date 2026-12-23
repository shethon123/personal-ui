import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "electron-vite"
import { resolve } from "node:path"

import { cspPlugin } from "./csp-plugin"

const root = import.meta.dirname

// Main and preload are bundled to single CommonJS files (a sandboxed preload must be CommonJS) with every
// dependency inlined, so the packaged app needs no node_modules.
const nodeBundle = (entry: string, outDir: string) => ({
  build: {
    outDir,
    externalizeDeps: false,
    rolldownOptions: { input: { index: resolve(root, entry) }, output: { format: "cjs" as const, entryFileNames: "[name].cjs" } },
  },
})

export default defineConfig({
  main: nodeBundle("electron/main/index.ts", "dist/main"),
  preload: nodeBundle("electron/preload/index.ts", "dist/preload"),
  renderer: {
    root,
    build: { outDir: "dist/renderer", rolldownOptions: { input: resolve(root, "index.html") } },
    resolve: { alias: { "@": resolve(root, "src"), "@shared": resolve(root, "electron/shared") } },
    plugins: [react(), tailwindcss(), cspPlugin()],
  },
})
