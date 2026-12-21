import { useContext } from "react"

import { DesktopContext } from "./desktop-context"
import type { DesktopAdapter } from "./desktop-adapter-types"

/** The current `DesktopAdapter`. Must be used inside `DesktopProvider`. */
export function useDesktop(): DesktopAdapter {
  const adapter = useContext(DesktopContext)
  if (!adapter) throw new Error("useDesktop must be used within DesktopProvider")
  return adapter
}
