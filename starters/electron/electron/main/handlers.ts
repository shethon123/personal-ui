/** The app's IPC handlers. Dependencies are injected, so these run in unit tests without Electron. */
import { stat } from "node:fs/promises"
import { basename } from "node:path"

import { AppError, type AppInfo, type ThemeSetting } from "../shared/contracts"
import { readAuthorizedText, safeFileName, writeText, type FileRegistry } from "./files"
import type { Router } from "./ipc-core"
import type { Logger } from "./logger"
import type { SettingsStore } from "./settings"

export type HandlerDeps = {
  info: () => AppInfo
  files: FileRegistry
  settings: SettingsStore
  logger: Logger
  /** Show the native open dialog; resolve to a path, or null if cancelled. */
  pickFile: (extensions?: string[]) => Promise<string | null>
  /** Show the native save dialog; resolve to the chosen path, or null if cancelled. */
  pickSavePath: (suggestedName: string, extensions?: string[]) => Promise<string | null>
  /** Apply a theme to the native side and notify windows. */
  applyTheme: (theme: ThemeSetting) => void
}

export function registerHandlers(router: Router, deps: HandlerDeps) {
  router.register("app:info", () => deps.info())

  router.register("dialog:openFile", async (options) => {
    const filePath = await deps.pickFile(options?.extensions)
    if (!filePath) return null
    const info = await stat(filePath).catch(() => null)
    if (!info?.isFile()) throw new AppError("NOT_FOUND", "That file could not be opened.")
    const fileId = deps.files.authorize(filePath)
    deps.logger.info(`Opened ${basename(filePath)} (${info.size} bytes)`)
    return { fileId, name: basename(filePath), size: info.size }
  })

  router.register("dialog:saveFile", async ({ suggestedName, text, extensions }) => {
    const target = await deps.pickSavePath(safeFileName(suggestedName), extensions)
    if (!target) return null
    await writeText(target, text)
    deps.logger.info(`Saved ${basename(target)} (${Buffer.byteLength(text, "utf8")} bytes)`)
    return { name: basename(target) }
  })

  router.register("file:read", async ({ fileId }) => ({ text: await readAuthorizedText(deps.files, fileId) }))

  router.register("theme:get", () => deps.settings.get().theme)
  router.register("theme:set", (theme) => {
    deps.settings.update({ theme })
    deps.applyTheme(theme)
    deps.logger.info(`Theme set to ${theme}`)
    return undefined
  })

  router.register("log:get", () => deps.logger.entries())
  router.register("log:write", ({ level, message }) => {
    deps.logger.write(level, message, "renderer")
    return undefined
  })
}
