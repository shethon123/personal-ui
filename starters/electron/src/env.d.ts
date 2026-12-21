/// <reference types="vite/client" />
import type { DesktopBridge } from "@shared/contracts"

declare global {
  interface Window {
    /** Present only inside Electron (exposed by the preload script). Absent in a plain browser. */
    desktop?: DesktopBridge
  }
}
