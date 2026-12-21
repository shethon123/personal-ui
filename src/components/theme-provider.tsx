import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"

export type Theme = "light" | "dark" | "system"

const STORAGE_KEY = "theme"
const query = () => window.matchMedia("(prefers-color-scheme: dark)")

function readStored(): Theme {
  const v = localStorage.getItem(STORAGE_KEY)
  return v === "light" || v === "dark" ? v : "system"
}

function resolve(theme: Theme): "light" | "dark" {
  return theme === "system" ? (query().matches ? "dark" : "light") : theme
}

type ThemeContextValue = {
  theme: Theme
  resolvedTheme: "light" | "dark"
  setTheme: (theme: Theme) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

/**
 * `forcedTheme` pins the theme without touching storage. The catalog uses it to show a component in light and dark
 * side by side inside preview frames.
 */
export function ThemeProvider({ children, forcedTheme }: { children: React.ReactNode; forcedTheme?: "light" | "dark" }) {
  const [storedTheme, setThemeState] = useState<Theme>(readStored)
  const theme: Theme = forcedTheme ?? storedTheme
  const [resolvedTheme, setResolved] = useState<"light" | "dark">(() => resolve(readStored()))

  useEffect(() => {
    const apply = () => {
      const r = resolve(theme)
      setResolved(r)
      const root = document.documentElement
      root.classList.toggle("dark", r === "dark")
      root.classList.toggle("light", r === "light")
    }
    apply()
    const mq = query()
    mq.addEventListener("change", apply)
    return () => mq.removeEventListener("change", apply)
  }, [theme])

  // Follow changes made in another window or frame (for example the catalog's preview frame).
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) setThemeState(readStored())
    }
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [])

  const setTheme = useCallback((t: Theme) => {
    if (forcedTheme) return
    if (t === "system") localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, t)
    setThemeState(t)
  }, [forcedTheme])

  const value = useMemo(() => ({ theme, resolvedTheme, setTheme }), [theme, resolvedTheme, setTheme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider")
  return ctx
}
