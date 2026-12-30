import { BrowserWindow, dialog } from "electron"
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

  // While the question below is open, another close request (the close button again, or quit) still arrives, and unless it
  // is refused the window closes once the question is answered, whatever the answer.
  let asking = false
  win.on("close", (event) => {
    if (asking) event.preventDefault()
  })

  // A page with unsaved work cancels `beforeunload`. Electron then keeps the window and says nothing, so ask here.
  // This runs for closing, quitting and reloading, so the wording fits all of them.
  win.webContents.on("will-prevent-unload", (event) => {
    asking = true
    const choice = dialog.showMessageBoxSync(win, {
      type: "warning",
      message: "Discard unsaved changes?",
      detail: "Changes that are not saved will be lost.",
      buttons: ["Cancel", "Discard changes"],
      defaultId: 0,
      cancelId: 0,
      noLink: true, // plain buttons on Windows too
    })
    asking = false
    if (choice === 1) event.preventDefault() // here this means: unload anyway
  })
  return win
}
