import type { DesktopAdapter, DesktopCommand, LogEntry, LogLevel, OpenedFile, ThemeSetting } from "./desktop-adapter-types"

const THEME_KEY = "theme"

/**
 * A `DesktopAdapter` for plain browsers: files come from an `<input type="file">`, the theme is kept in
 * localStorage, and logs stay in memory. It lets previews and web builds run the same UI as the desktop app.
 */
export function createBrowserAdapter(options: { name?: string; version?: string } = {}): DesktopAdapter {
  const logs: LogEntry[] = []
  const logListeners = new Set<(e: LogEntry) => void>()
  const themeListeners = new Set<(t: ThemeSetting) => void>()
  const commandListeners = new Set<(c: DesktopCommand) => void>()
  let counter = 0

  const readTheme = (): ThemeSetting => {
    const v = localStorage.getItem(THEME_KEY)
    return v === "light" || v === "dark" ? v : "system"
  }

  const push = (level: LogLevel, message: string) => {
    const entry: LogEntry = { id: `web-${++counter}`, time: new Date().toISOString(), level, source: "renderer", message }
    logs.push(entry)
    if (logs.length > 500) logs.shift()
    logListeners.forEach((l) => l(entry))
  }

  return {
    runtime: "web",
    async getInfo() {
      return { name: options.name ?? "Web app", version: options.version ?? "0.0.0", platform: navigator.platform || "web", runtime: "web" }
    },
    openFile(opts) {
      return new Promise<OpenedFile | null>((resolve) => {
        const input = document.createElement("input")
        input.type = "file"
        if (opts?.extensions?.length) input.accept = opts.extensions.map((e) => (e.startsWith(".") ? e : `.${e}`)).join(",")
        input.onchange = () => {
          const file = input.files?.[0]
          resolve(file ? { name: file.name, size: file.size, read: () => file.text() } : null)
        }
        input.oncancel = () => resolve(null)
        input.click()
      })
    },
    async saveFile({ suggestedName, text }) {
      const name = suggestedName.split(/[\\/]/).pop() || "download.txt"
      const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }))
      const link = document.createElement("a")
      link.href = url
      link.download = name
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 0)
      return { name }
    },
    async getTheme() {
      return readTheme()
    },
    async setTheme(theme) {
      if (theme === "system") localStorage.removeItem(THEME_KEY)
      else localStorage.setItem(THEME_KEY, theme)
      themeListeners.forEach((l) => l(theme))
    },
    onThemeChange(listener) {
      themeListeners.add(listener)
      return () => themeListeners.delete(listener)
    },
    log: push,
    async getLogs() {
      return [...logs]
    },
    onLog(listener) {
      logListeners.add(listener)
      return () => logListeners.delete(listener)
    },
    onCommand(listener) {
      commandListeners.add(listener)
      return () => commandListeners.delete(listener)
    },
  }
}
