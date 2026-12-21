import { BrowserWindow } from "electron"
import { join } from "node:path"

import { APP_INDEX_URL, type UrlPolicy } from "./security"
import type { SettingsStore } from "./settings"

export type WindowOptions = {
  settings: SettingsStore
  policy: UrlPolicy
  devServerUrl?: string
}

/** Debounce helper for bounds persistence. */
const debounce = (fn: () => void, ms: number) => {
  let t: ReturnType<typeof setTimeout> | undefined
  return () => {
    clearTimeout(t)
    t = setTimeout(fn, ms)
  }
}

export function createMainWindow({ settings, policy, devServerUrl }: WindowOptions): BrowserWindow {
  const saved = settings.get().window
  const win = new BrowserWindow({
    width: saved?.width ?? 1100,
    height: saved?.height ?? 720,
    x: saved?.x,
    y: saved?.y,
    minWidth: 720,
    minHeight: 480,
    show: false, // shown on ready-to-show to avoid a white flash
    title: "Desktop Starter",
    webPreferences: {
      preload: join(__dirname, "../preload/index.cjs"),
      contextIsolation: true, // the page cannot reach preload or Electron internals
      sandbox: true, // the renderer runs in the Chromium sandbox
      nodeIntegration: false, // no require() or process in the page
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  })

  win.once("ready-to-show", () => {
    // Integration tests set this so no window appears on the developer's screen.
    if (process.env.E2E_HIDE_WINDOW !== "1") win.show()
  })

  const saveBounds = debounce(() => {
    if (win.isDestroyed() || win.isMinimized() || win.isMaximized() || win.isFullScreen()) return
    const { x, y, width, height } = win.getBounds()
    settings.update({ window: { x, y, width, height } })
  }, 400)
  win.on("resize", saveBounds)
  win.on("move", saveBounds)

  void win.loadURL(devServerUrl ?? APP_INDEX_URL)

  // Defence in depth: the page may only ever be our renderer.
  win.webContents.on("will-navigate", (event, url) => {
    if (!policy.isAppUrl(url)) event.preventDefault()
  })
  return win
}
