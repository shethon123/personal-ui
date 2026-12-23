// Renderer only, in a normal browser: `pnpm run web`. The UI falls back to the browser adapter, so it still works.
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { resolve } from "node:path"
import { defineConfig } from "vite"

import { cspPlugin } from "./csp-plugin"

export default defineConfig({
  plugins: [react(), tailwindcss(), cspPlugin()],
  resolve: { alias: { "@": resolve(import.meta.dirname, "src"), "@shared": resolve(import.meta.dirname, "electron/shared") } },
})
