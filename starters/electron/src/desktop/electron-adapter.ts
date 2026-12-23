import type { DesktopAdapter } from "@/registry/components/desktop-adapter/desktop-adapter-types"
import type { DesktopBridge } from "@shared/contracts"

/**
 * Connects the desktop UI to the preload bridge. This is the only renderer file that knows about
 * `window.desktop`; every component talks to a `DesktopAdapter` instead.
 */
export function createElectronAdapter(bridge: DesktopBridge): DesktopAdapter {
  return {
    runtime: "electron",
    async getInfo() {
      const info = await bridge.getInfo()
      return { name: info.name, version: info.version, platform: info.platform, runtime: "electron" }
    },
    async openFile(options) {
      const file = await bridge.openFile(options)
      return file ? { name: file.name, size: file.size, read: () => bridge.readFile(file.fileId) } : null
    },
    saveFile: (options) => bridge.saveFile(options),
    getTheme: () => bridge.getTheme(),
    setTheme: (theme) => bridge.setTheme(theme),
    onThemeChange: (listener) => bridge.onThemeChange(listener),
    log(level, message) {
      void bridge.log(level, message).catch(() => undefined) // logging must never break the UI
    },
    getLogs: () => bridge.getLogs(),
    onLog: (listener) => bridge.onLog(listener),
    onCommand: (listener) => bridge.onCommand(listener),
  }
}
