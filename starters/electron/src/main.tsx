import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import App from "./App.tsx"
import { DensityProvider } from "@/components/density-provider"
import { ThemeProvider } from "@/components/theme-provider"
import { createElectronAdapter } from "@/desktop/electron-adapter"
import { DesktopProvider } from "@/registry/components/desktop-adapter/desktop-provider"

// Inside Electron the preload script provides `window.desktop`. In a plain browser it is absent, and
// DesktopProvider falls back to its browser adapter, so `pnpm run web` still works.
const adapter = window.desktop ? createElectronAdapter(window.desktop) : undefined

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <DensityProvider>
        <DesktopProvider adapter={adapter}>
          <App />
        </DesktopProvider>
      </DensityProvider>
    </ThemeProvider>
  </StrictMode>
)
