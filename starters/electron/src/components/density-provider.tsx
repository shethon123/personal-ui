import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"

/**
 * UI density. `comfortable` is the default 4px grid; `compact` tightens every
 * height, padding and gap by 12.5% (see the density block in src/index.css).
 * Text sizes do not change.
 */
export type Density = "comfortable" | "compact"

const STORAGE_KEY = "density"

function readStored(): Density {
  return localStorage.getItem(STORAGE_KEY) === "compact" ? "compact" : "comfortable"
}

type DensityContextValue = {
  density: Density
  setDensity: (density: Density) => void
}

const DensityContext = createContext<DensityContextValue | null>(null)

/** `forcedDensity` pins the density without touching storage (used by the catalog's preview frames). */
export function DensityProvider({ children, forcedDensity }: { children: React.ReactNode; forcedDensity?: Density }) {
  const [storedDensity, setDensityState] = useState<Density>(readStored)
  const density = forcedDensity ?? storedDensity

  useEffect(() => {
    document.documentElement.dataset.density = density
  }, [density])

  // Follow changes made in another window or frame (for example the catalog's preview frame).
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) setDensityState(readStored())
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [])

  const setDensity = useCallback((d: Density) => {
    if (forcedDensity) return
    if (d === "comfortable") localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, d)
    setDensityState(d)
  }, [forcedDensity])

  const value = useMemo(() => ({ density, setDensity }), [density, setDensity])
  return <DensityContext.Provider value={value}>{children}</DensityContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useDensity() {
  const ctx = useContext(DensityContext)
  if (!ctx) throw new Error("useDensity must be used within DensityProvider")
  return ctx
}
