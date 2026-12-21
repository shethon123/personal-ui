import { createContext } from "react"

import type { DesktopAdapter } from "./desktop-adapter-types"

export const DesktopContext = createContext<DesktopAdapter | null>(null)
