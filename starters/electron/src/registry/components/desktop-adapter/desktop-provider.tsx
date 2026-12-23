import * as React from "react"

import { createBrowserAdapter } from "./browser-adapter"
import { DesktopContext } from "./desktop-context"
import type { DesktopAdapter } from "./desktop-adapter-types"

export type DesktopProviderProps = {
  /** The host's adapter. Defaults to a browser adapter so the UI also runs on the web. */
  adapter?: DesktopAdapter
  children: React.ReactNode
}

export function DesktopProvider({ adapter, children }: DesktopProviderProps) {
  const [fallback] = React.useState(() => createBrowserAdapter())
  return <DesktopContext.Provider value={adapter ?? fallback}>{children}</DesktopContext.Provider>
}
