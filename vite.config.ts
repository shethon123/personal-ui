import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from "@tailwindcss/vite"
import path from "node:path"

// https://vite.dev/config/
export default defineConfig({
  // Vite DevTools adds a floating overlay and claims Ctrl+K, which our command palette
  // also uses. Opt in with `VITE_DEVTOOLS=1 npm run dev`.
  devtools: process.env.VITE_DEVTOOLS ? { apply: 'serve' } : false,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
})
