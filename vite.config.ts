import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from "@tailwindcss/vite"
import path from "node:path"

import { registryServer } from "./scripts/registry-server.ts"

// https://vite.dev/config/
export default defineConfig({
  // Vite DevTools adds a floating overlay and claims Ctrl+K, which our command palette
  // also uses. Opt in with `VITE_DEVTOOLS=1 npm run dev`.
  devtools: process.env.VITE_DEVTOOLS ? { apply: 'serve' } : false,
  plugins: [react(), tailwindcss(), registryServer()],
  // Listen on IPv4. The default, "localhost", can resolve to ::1 only, which VS Code dev container port forwarding cannot reach.
  server: { host: "127.0.0.1" },
  preview: { host: "127.0.0.1" },
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
  build: {
    rolldownOptions: {
      output: {
        // Routes load on demand (src/catalog/routes.ts). Without groups, every shared icon and helper becomes its own tiny file and a
        // page waits for dozens of requests. Heavy libraries that few pages use (recharts, dnd-kit) stay out of the groups.
        codeSplitting: {
          groups: [
            { name: "vendor", test: /node_modules[\\/](react|react-dom|scheduler|@base-ui|@floating-ui|lucide-react|sonner|clsx|tailwind-merge|class-variance-authority|use-sync-external-store|reselect)[\\/]/, priority: 2 },
            { name: "ui", test: /src[\\/](hooks|lib|components)[\\/](?!ui[\\/](chart|command|resizable)\.)/, priority: 1 },
          ],
        },
      },
    },
  },
})
