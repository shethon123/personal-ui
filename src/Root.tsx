import { useHash } from "@/catalog/app/router"
import { parseLabHash } from "@/catalog/lab/params"
import { parsePreviewHash } from "@/catalog/preview/params"
import { DensityProvider } from "@/components/density-provider"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import App from "./App"

/** Preview frames in the catalog pin theme and density from their URL; everything else follows the user's settings. */
export function Root() {
  const hash = useHash()
  const forced = parsePreviewHash(hash) ?? parseLabHash(hash)
  return (
    <ThemeProvider forcedTheme={forced?.theme}>
      <DensityProvider forcedDensity={forced?.density}>
        <TooltipProvider>
          <App />
          <Toaster />
        </TooltipProvider>
      </DensityProvider>
    </ThemeProvider>
  )
}
