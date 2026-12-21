/**
 * The contract between desktop UI and the host.
 *
 * Components in this item never import Electron or Node. They talk to a `DesktopAdapter`.
 * The browser adapter makes the same UI work on the web; an Electron app supplies an adapter
 * built on its preload API.
 */
export type ThemeSetting = "light" | "dark" | "system"
export type LogLevel = "debug" | "info" | "warn" | "error"

export type LogEntry = {
  id: string
  /** ISO timestamp. */
  time: string
  level: LogLevel
  source: "main" | "renderer"
  message: string
}

/** A file the user chose. The contents are read on demand, never up front. */
export type OpenedFile = {
  name: string
  /** Bytes. */
  size: number
  read: () => Promise<string>
}

/** Commands the host can send to the UI, for example from the native menu. */
export type DesktopCommand = "open-file" | "command-palette"

export type DesktopInfo = {
  name: string
  version: string
  platform: string
  runtime: "web" | "electron"
}

/** What `saveFile` needs. The host chooses the location (a save dialog, or a download in a browser). */
export type SaveFileOptions = {
  /** A file name only, for example `export.csv`. Folders are ignored. */
  suggestedName: string
  text: string
  extensions?: string[]
}

export interface DesktopAdapter {
  readonly runtime: "web" | "electron"
  getInfo(): Promise<DesktopInfo>
  /** Resolves to `null` when the user cancels. */
  openFile(options?: { extensions?: string[] }): Promise<OpenedFile | null>
  /** Lets the user choose where to save `text`. Resolves to the saved name, or `null` when the user cancels. */
  saveFile(options: SaveFileOptions): Promise<{ name: string } | null>
  getTheme(): Promise<ThemeSetting>
  setTheme(theme: ThemeSetting): Promise<void>
  /** Fires when the host changes the theme (for example from a menu). Returns an unsubscribe function. */
  onThemeChange(listener: (theme: ThemeSetting) => void): () => void
  log(level: LogLevel, message: string): void
  getLogs(): Promise<LogEntry[]>
  onLog(listener: (entry: LogEntry) => void): () => void
  onCommand(listener: (command: DesktopCommand) => void): () => void
}
