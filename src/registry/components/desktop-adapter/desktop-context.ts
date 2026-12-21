import { createContext } from "react"

import type { DesktopAdapter } from "./types"

export const DesktopContext = createContext<DesktopAdapter | null>(null)
