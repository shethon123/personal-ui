/**
 * Main process entry point.
 *
 * Responsibilities kept here: windows, the native menu, file dialogs, settings, logging and the IPC
 * boundary. The renderer asks for these through the narrow API in the preload script, and nothing else.
 */
import { app, BrowserWindow, dialog, Menu, nativeTheme, net, protocol, session, shell } from "electron"
import { join } from "node:path"
import { pathToFileURL } from "node:url"

import type { ThemeSetting } from "../shared/contracts"
import { createFileRegistry } from "./files"
import { registerHandlers } from "./handlers"
import { bindIpc, broadcast } from "./ipc"
import { createRouter } from "./ipc-core"
import { createLogger } from "./logger"
import { buildMenuTemplate } from "./menu"
import { APP_SCHEME, createUrlPolicy, resolveAppRequest } from "./security"
import { createSettingsStore } from "./settings"
import { createMainWindow } from "./window"

// The renderer is served from app://renderer. The scheme must be declared before the app is ready.
protocol.registerSchemesAsPrivileged([{ scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }])

// Tests give each run its own profile so they never touch real user data.
if (process.env.E2E_USER_DATA) app.setPath("userData", process.env.E2E_USER_DATA)

// A second launch focuses the first window instead of opening another copy.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  void start()
}

async function start() {
  await app.whenReady()

  const devServerUrl = process.env.ELECTRON_RENDERER_URL // set by `electron-vite dev` only
  const rendererDir = join(__dirname, "../renderer")
  const policy = createUrlPolicy({ devServerUrl })

  // Serve the built renderer. Requests that resolve outside the renderer folder get a 404.
  protocol.handle(APP_SCHEME, (request) => {
    const file = resolveAppRequest(request.url, rendererDir)
    return file ? net.fetch(pathToFileURL(file).toString()) : new Response("Not found", { status: 404 })
  })

  const logger = createLogger({
    filePath: join(app.getPath("userData"), "logs", "main.log"),
    onEntry: (entry) => broadcast("log:entry", entry),
  })
  const settings = createSettingsStore(join(app.getPath("userData"), "settings.json"))
  const files = createFileRegistry()
  logger.info(`${app.getName()} ${app.getVersion()} starting (${app.isPackaged ? "packaged" : "development"})`)

  // ---- theme: the setting is saved by the main process and applied to native UI too
  const applyTheme = (theme: ThemeSetting) => {
    nativeTheme.themeSource = theme
    broadcast("theme:changed", theme)
    refreshMenu()
  }
  nativeTheme.themeSource = settings.get().theme

  // ---- menu
  const showAbout = () => {
    void dialog.showMessageBox({
      type: "info",
      title: `About ${app.getName()}`,
      message: `${app.getName()} ${app.getVersion()}`,
      detail: `Electron ${process.versions.electron}\nChromium ${process.versions.chrome}\nNode ${process.versions.node}`,
    })
  }
  const refreshMenu = () =>
    Menu.setApplicationMenu(
      Menu.buildFromTemplate(
        buildMenuTemplate({
          appName: app.getName(),
          platform: process.platform,
          isPackaged: app.isPackaged,
          theme: settings.get().theme,
          sendCommand: (command) => broadcast("menu:command", command),
          setTheme: (theme) => {
            settings.update({ theme })
            logger.info(`Theme set to ${theme}`)
            applyTheme(theme)
          },
          showAbout,
        }),
      ),
    )

  // ---- IPC
  const router = createRouter({
    isTrustedSender: (sender) => sender.isMainFrame && policy.isAppUrl(sender.url),
    onError: (channel, error) => logger.error(`IPC ${channel} failed: ${error instanceof Error ? error.message : String(error)}`),
  })
  registerHandlers(router, {
    info: () => ({
      name: app.getName(),
      version: app.getVersion(),
      platform: process.platform,
      runtime: "electron",
      electron: process.versions.electron,
      chrome: process.versions.chrome,
      node: process.versions.node,
    }),
    files,
    settings,
    logger,
    applyTheme,
    pickFile: async (extensions) => {
      const parent = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
      const options = { properties: ["openFile" as const], filters: extensions?.length ? [{ name: "Files", extensions }] : undefined }
      const result = parent ? await dialog.showOpenDialog(parent, options) : await dialog.showOpenDialog(options)
      return result.canceled ? null : (result.filePaths[0] ?? null)
    },
    pickSavePath: async (suggestedName, extensions) => {
      const parent = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
      const options = {
        defaultPath: join(app.getPath("documents"), suggestedName),
        filters: extensions?.length ? [{ name: "Files", extensions }] : undefined,
      }
      const result = parent ? await dialog.showSaveDialog(parent, options) : await dialog.showSaveDialog(options)
      return result.canceled ? null : (result.filePath ?? null)
    },
  })
  bindIpc(router)

  // ---- hardening, applied to every web contents the app ever creates
  // Both handlers are needed: Chromium checks the permission, then still requests it when the page writes.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback, details) => callback(policy.isAllowedPermission(permission, details)))
  session.defaultSession.setPermissionCheckHandler((_wc, permission, _origin, details) => policy.isAllowedPermission(permission, details))
  app.on("web-contents-created", (_event, contents) => {
    contents.setWindowOpenHandler(({ url }) => {
      if (policy.isSafeExternalUrl(url)) void shell.openExternal(url)
      return { action: "deny" } // the app never opens new windows
    })
    contents.on("will-attach-webview", (event) => event.preventDefault())
    // Any frame may only ever show our renderer, whether the page navigates there or a server redirects it.
    const stayInApp = (event: Electron.Event<{ url: string }>) => {
      if (!policy.isAppUrl(event.url)) event.preventDefault()
    }
    contents.on("will-frame-navigate", stayInApp)
    contents.on("will-redirect", stayInApp)
  })

  // ---- error handling: log, and tell the user instead of dying silently
  process.on("uncaughtException", (error) => {
    logger.error(`Uncaught exception: ${error.stack ?? error.message}`)
    if (app.isPackaged && process.env.E2E_HIDE_WINDOW !== "1") dialog.showErrorBox("Unexpected error", error.message)
  })
  process.on("unhandledRejection", (reason) => logger.error(`Unhandled rejection: ${reason instanceof Error ? (reason.stack ?? reason.message) : String(reason)}`))
  app.on("render-process-gone", (_e, _wc, details) => logger.error(`Renderer process gone: ${details.reason}`))
  app.on("child-process-gone", (_e, details) => logger.error(`${details.type} process gone: ${details.reason}`))

  // ---- windows
  const open = () => createMainWindow({ settings, policy, devServerUrl })
  refreshMenu()
  open()
  app.on("second-instance", () => {
    const win = BrowserWindow.getAllWindows()[0]
    if (win) {
      if (win.isMinimized()) win.restore()
      win.focus()
    }
  })
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) open()
  })
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit()
  })
}
