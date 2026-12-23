import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { PRODUCTION_CSP } from "../../electron/main/security"
import { call, lastSaveOptions, launchApp, stubOpenDialog, stubSaveDialog, type Launched } from "./helpers"

const work = mkdtempSync(join(tmpdir(), "desktop-e2e-files-"))
const smallFile = join(work, "notes.txt")
writeFileSync(smallFile, "first line\nsecond line\nthird line")
const bigFile = join(work, "big.txt")
writeFileSync(bigFile, "x".repeat(6 * 1024 * 1024))

let ctx: Launched
beforeAll(async () => {
  ctx = await launchApp()
})
afterAll(async () => {
  await ctx?.app.close()
})

describe("window security configuration", () => {
  it("runs the page with context isolation and the sandbox on, and no Node integration", async () => {
    const prefs = await ctx.app.evaluate(({ BrowserWindow }) => {
      const wc = BrowserWindow.getAllWindows()[0].webContents as unknown as { getLastWebPreferences(): Record<string, unknown> }
      const p = wc.getLastWebPreferences()
      return { contextIsolation: p.contextIsolation, sandbox: p.sandbox, nodeIntegration: p.nodeIntegration, webSecurity: p.webSecurity }
    })
    expect(prefs).toEqual({ contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true })
  })

  it("gives the page no Node or Electron globals", async () => {
    const globals = await ctx.page.evaluate(() => ({
      require: typeof (window as never as Record<string, unknown>).require,
      module: typeof (window as never as Record<string, unknown>).module,
      process: typeof (window as never as Record<string, unknown>).process,
      Buffer: typeof (window as never as Record<string, unknown>).Buffer,
      ipcRenderer: typeof (window as never as Record<string, unknown>).ipcRenderer,
      electron: typeof (window as never as Record<string, unknown>).electron,
    }))
    expect(globals).toEqual({ require: "undefined", module: "undefined", process: "undefined", Buffer: "undefined", ipcRenderer: "undefined", electron: "undefined" })
  })

  it("exposes only the documented desktop API, with no generic send or invoke", async () => {
    const keys = await ctx.page.evaluate(() => Object.keys((window as never as { desktop: object }).desktop).sort())
    expect(keys).toEqual(["getInfo", "getLogs", "getTheme", "log", "onCommand", "onLog", "onThemeChange", "openFile", "readFile", "saveFile", "setTheme"])
  })

  it("ships the strict Content-Security-Policy", async () => {
    expect(await ctx.page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content")).toBe(PRODUCTION_CSP)
  })

  it("blocks inline scripts and eval, as the policy promises", async () => {
    // Code run through the test driver is exempt from eval restrictions, so eval is triggered by a string
    // timer instead: it is compiled later, by the page's own event loop, where the policy applies.
    const result = await ctx.page.evaluate(async () => {
      const w = window as never as Record<string, unknown>
      const violations: string[] = []
      document.addEventListener("securitypolicyviolation", (e) => violations.push(e.violatedDirective))
      w.__marker = "untouched"
      const script = document.createElement("script")
      script.textContent = "window.__marker = 'ran'"
      document.head.appendChild(script)
      setTimeout("window.__evalRan = true" as never, 0)
      await new Promise((resolve) => setTimeout(resolve, 300))
      return { marker: w.__marker, evalRan: w.__evalRan === true, violations: [...new Set(violations)].sort() }
    })
    expect(result.marker).toBe("untouched")
    expect(result.evalRan).toBe(false)
    expect(result.violations).toContain("script-src")
    expect(result.violations.some((v) => v.startsWith("script-src"))).toBe(true)
  })

  it("loads the renderer from app://renderer, not from the file system", async () => {
    expect(ctx.page.url()).toMatch(/^app:\/\/renderer\//)
  })

  it("serves only renderer files, and the page cannot read local files", async () => {
    const status = await ctx.page.evaluate(async () => {
      const out: Record<string, number | string> = {}
      for (const url of [
        "app://renderer/index.html",
        "app://renderer/nope.txt",
        "app://renderer/..%2fmain%2findex.cjs",
        "app://renderer/%2e%2e%2f%2e%2e%2fpackage.json",
        "app://renderer/..\\..\\package.json",
        "file:///etc/passwd",
      ]) {
        try {
          out[url] = (await fetch(url)).status
        } catch {
          out[url] = "blocked"
        }
      }
      return out
    })
    expect(status["app://renderer/index.html"]).toBe(200)
    for (const [url, result] of Object.entries(status)) if (url !== "app://renderer/index.html") expect(result, url).not.toBe(200)
  })

  it("refuses to navigate away from the app", async () => {
    const before = ctx.page.url()
    await ctx.page.evaluate(() => {
      window.location.href = "https://example.com/"
    })
    await ctx.page.waitForTimeout(600)
    expect(ctx.page.url()).toBe(before)
  })

  it("stops frames and server redirects that lead away from the app, in every window", async () => {
    const requests: string[] = []
    const server = createServer((req, res) => {
      requests.push(req.url ?? "")
      if (req.url === "/redirect") return void res.writeHead(302, { location: "/landed" }).end()
      res.writeHead(200, { "content-type": "text/html" }).end("<p>foreign</p>")
    })
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    try {
      // A window without the app's CSP, so only the navigation guards are tested.
      await ctx.app.evaluate(async ({ BrowserWindow }, url) => {
        const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true } })
        await win.loadURL(`${url}/start`)
        await win.webContents.executeJavaScript(`{ const f = document.createElement("iframe"); f.src = "/frame"; document.body.append(f) }`)
        await win.loadURL(`${url}/redirect`).catch(() => undefined)
        await new Promise((r) => setTimeout(r, 500))
        win.destroy()
      }, base)
      expect(requests).toEqual(["/start", "/redirect"])
    } finally {
      server.close()
    }
  })

  it("never opens new windows, and passes only https links to the OS", async () => {
    await ctx.app.evaluate(({ shell }) => {
      const opened: string[] = []
      ;(globalThis as never as { __opened: string[] }).__opened = opened
      shell.openExternal = (async (url: string) => void opened.push(url)) as typeof shell.openExternal
    })
    const results = await ctx.page.evaluate(() => ["https://example.com/ok", "http://example.com/no", "file:///etc/passwd", "javascript:alert(1)"].map((u) => window.open(u) === null))
    expect(results).toEqual([true, true, true, true])
    await ctx.page.waitForTimeout(300)
    const opened = await ctx.app.evaluate(() => (globalThis as never as { __opened: string[] }).__opened)
    expect(opened).toEqual(["https://example.com/ok"])
    expect(ctx.app.windows()).toHaveLength(1)
  })

  it("denies permission requests such as geolocation", async () => {
    const state = await ctx.page.evaluate(async () => (await navigator.permissions.query({ name: "geolocation" })).state)
    expect(state).toBe("denied")
  })

  it("lets the app copy text, but not read the clipboard", async () => {
    // Keep what the developer had on the clipboard.
    await ctx.app.evaluate(async ({ clipboard }) => void ((globalThis as { __clipboard?: unknown }).__clipboard = await clipboard.read()))
    try {
      expect(await ctx.page.evaluate(() => navigator.clipboard.writeText("copied by the page").then(() => "ok", (e: Error) => e.name))).toBe("ok")
      expect(await ctx.app.evaluate(({ clipboard }) => clipboard.readText())).toBe("copied by the page")
      expect(await ctx.page.evaluate(() => navigator.clipboard.readText().then(() => "READ", (e: Error) => e.name))).toBe("NotAllowedError")
    } finally {
      await ctx.app.evaluate(async ({ clipboard, ClipboardItem }) => {
        const saved = (globalThis as { __clipboard?: Electron.ClipboardItem[] }).__clipboard?.filter((item) => item.types.length) ?? []
        // Items that were read cannot be written back as they are; copy each into a new one.
        const copies = await Promise.all(saved.map(async (item) => new ClipboardItem(Object.fromEntries(await Promise.all(item.types.map(async (t) => [t, await item.getType(t)] as const))))))
        await (copies.length ? clipboard.write(copies) : clipboard.clear())
      })
    }
  })
})

describe("IPC boundary", () => {
  it("rejects calls from any page that is not the app, even with the same preload", async () => {
    const message = await ctx.app.evaluate(async ({ BrowserWindow, app }) => {
      const win = new BrowserWindow({ show: false, webPreferences: { preload: `${app.getAppPath()}/dist/preload/index.cjs`, sandbox: true, contextIsolation: true } })
      await win.loadURL("data:text/html,<p>untrusted</p>")
      const out = await win.webContents.executeJavaScript("window.desktop.getInfo().then(() => 'ALLOWED', (e) => e.message)")
      win.destroy()
      return out as string
    })
    expect(message).toMatch(/^INVALID_SENDER/)
  })

  it("validates every payload in the main process", async () => {
    for (const expr of [
      "desktop.setTheme('purple')",
      "desktop.log('info', '')",
      "desktop.log('info', 'x'.repeat(2001))",
      "desktop.log('shout', 'hi')",
      "desktop.readFile('../../etc/passwd')",
      "desktop.readFile('/etc/passwd')",
      "desktop.openFile({ extensions: ['../x'] })",
      "desktop.saveFile({ suggestedName: '', text: 'x' })",
      "desktop.saveFile({ suggestedName: 'a.csv', text: 5 })",
      "desktop.saveFile({ suggestedName: 'a.csv', text: 'x', extensions: ['../x'] })",
    ]) {
      const r = await call(ctx.page, expr)
      expect(r, expr).toMatchObject({ ok: false })
      expect((r as { message: string }).message, expr).toMatch(/^INVALID_PAYLOAD/)
    }
  })

  it("reports app info from the real runtime", async () => {
    const r = await call(ctx.page, "desktop.getInfo()")
    expect(r).toMatchObject({ ok: true, value: { runtime: "electron", platform: process.platform } })
    const value = (r as { value: { electron: string; chrome: string } }).value
    expect(value.electron).toMatch(/^\d+\.\d+\.\d+/)
    expect(value.chrome).toMatch(/^\d+\./)
  })

  it("opens a chosen file through the dialog, hiding the path, and reads it back", async () => {
    await stubOpenDialog(ctx.app, smallFile)
    const opened = await call(ctx.page, "desktop.openFile({ extensions: ['txt'] })")
    expect(opened).toMatchObject({ ok: true, value: { name: "notes.txt", size: 33 } })
    const file = (opened as { value: Record<string, unknown> }).value
    expect(Object.keys(file).sort()).toEqual(["fileId", "name", "size"])
    expect(JSON.stringify(file)).not.toContain(work)
    expect(await call(ctx.page, `desktop.readFile('${file.fileId}')`)).toEqual({ ok: true, value: "first line\nsecond line\nthird line" })
  })

  it("returns null when the user cancels the dialog", async () => {
    await stubOpenDialog(ctx.app, null)
    expect(await call(ctx.page, "desktop.openFile()")).toEqual({ ok: true, value: null })
  })

  it("saves text where the user chose in the dialog, and offers only a bare file name", async () => {
    const target = join(work, "saved.csv")
    await stubSaveDialog(ctx.app, target)
    const r = await call(ctx.page, "desktop.saveFile({ suggestedName: '../../etc/evil.csv', text: 'a,b\\n1,2\\n', extensions: ['csv'] })")
    expect(r).toEqual({ ok: true, value: { name: "saved.csv" } })
    expect(readFileSync(target, "utf8")).toBe("a,b\n1,2\n")
    expect((await lastSaveOptions(ctx.app))?.defaultPath).toMatch(/[\\/]evil\.csv$/)
    expect((await lastSaveOptions(ctx.app))?.defaultPath).not.toContain("..")
  })

  it("writes nothing when the user cancels the save dialog", async () => {
    await stubSaveDialog(ctx.app, null)
    expect(await call(ctx.page, "desktop.saveFile({ suggestedName: 'x.csv', text: 'data' })")).toEqual({ ok: true, value: null })
  })

  it("reports a save to an unwritable location as an error, not a crash", async () => {
    await stubSaveDialog(ctx.app, join(work, "missing-folder", "x.csv"))
    const r = await call(ctx.page, "desktop.saveFile({ suggestedName: 'x.csv', text: 'data' })")
    expect(r).toMatchObject({ ok: false })
    expect((r as { message: string }).message).toMatch(/^INTERNAL: That file could not be saved/)
  })

  it("cannot read a file it was never given an id for", async () => {
    const r = await call(ctx.page, "desktop.readFile('11111111-1111-4111-8111-111111111111')")
    expect(r).toMatchObject({ ok: false })
    expect((r as { message: string }).message).toMatch(/^NOT_FOUND/)
  })

  it("refuses to read files over 5 MB", async () => {
    await stubOpenDialog(ctx.app, bigFile)
    const opened = (await call(ctx.page, "desktop.openFile()")) as { ok: true; value: { fileId: string } }
    const r = await call(ctx.page, `desktop.readFile('${opened.value.fileId}')`)
    expect(r).toMatchObject({ ok: false })
    expect((r as { message: string }).message).toMatch(/^FILE_TOO_LARGE/)
  })

  it("records renderer log messages in memory, on disk, and as events", async () => {
    await ctx.page.evaluate(() => {
      const w = window as never as { __logs: { message: string }[]; desktop: { onLog: (l: (e: { message: string }) => void) => void } }
      w.__logs = []
      w.desktop.onLog((e) => w.__logs.push(e))
    })
    await call(ctx.page, "desktop.log('warn', 'hello from the page')")
    await ctx.page.waitForTimeout(200)
    const logs = (await call(ctx.page, "desktop.getLogs()")) as { value: { source: string; level: string; message: string }[] }
    expect(logs.value.some((e) => e.source === "renderer" && e.level === "warn" && e.message === "hello from the page")).toBe(true)
    expect(await ctx.page.evaluate(() => (window as never as { __logs: { message: string }[] }).__logs.map((e) => e.message))).toContain("hello from the page")
    expect(readFileSync(join(ctx.userData, "logs", "main.log"), "utf8")).toContain("hello from the page")
  })
})

describe("native menu", () => {
  const clickMenu = (label: string) =>
    ctx.app.evaluate(({ Menu }, wanted) => {
      const walk = (items: Electron.MenuItem[]): Electron.MenuItem | undefined => {
        for (const item of items) {
          if (item.label.replace("&", "").startsWith(wanted)) return item
          const found = item.submenu ? walk(item.submenu.items) : undefined
          if (found) return found
        }
      }
      const item = walk(Menu.getApplicationMenu()!.items)
      item?.click()
      return Boolean(item)
    }, label)

  it("sends menu commands to the page", async () => {
    await ctx.page.evaluate(() => {
      const w = window as never as { __cmds: string[]; desktop: { onCommand: (l: (c: string) => void) => void } }
      w.__cmds = []
      w.desktop.onCommand((c) => w.__cmds.push(c))
    })
    expect(await clickMenu("Open File")).toBe(true)
    expect(await clickMenu("Command Palette")).toBe(true)
    await ctx.page.waitForTimeout(200)
    expect(await ctx.page.evaluate(() => (window as never as { __cmds: string[] }).__cmds)).toEqual(["open-file", "command-palette"])
  })

  it("changes and saves the theme from the View > Theme menu, and tells the page", async () => {
    expect(await clickMenu("Dark")).toBe(true)
    await ctx.page.waitForFunction(() => document.documentElement.classList.contains("dark"))
    expect(JSON.parse(readFileSync(join(ctx.userData, "settings.json"), "utf8")).theme).toBe("dark")
    expect(await ctx.app.evaluate(({ nativeTheme }) => nativeTheme.themeSource)).toBe("dark")
    await clickMenu("Light")
    await ctx.page.waitForFunction(() => document.documentElement.classList.contains("light"))
  })
})

describe("the app UI", () => {
  it("starts empty, identifies itself as the desktop build, and shows the log", async () => {
    await ctx.page.reload()
    await ctx.page.waitForSelector("#root > *")
    await expect(ctx.page.getByText("No file open").first().isVisible()).resolves.toBe(true)
    expect(await ctx.page.locator("footer").innerText()).toContain("Desktop")
    expect(await ctx.page.locator("[role=log]").innerText()).toMatch(/starting/)
  })

  it("opens a file and previews it", async () => {
    await stubOpenDialog(ctx.app, smallFile)
    await ctx.page.getByRole("button", { name: "Open file" }).first().click()
    await ctx.page.waitForSelector("pre")
    expect(await ctx.page.locator("pre").innerText()).toBe("first line\nsecond line\nthird line")
    expect(await ctx.page.locator("footer").innerText()).toContain("notes.txt")
  })

  it("shows an actionable error for a file that is too large, then recovers", async () => {
    await stubOpenDialog(ctx.app, bigFile)
    await ctx.page.getByRole("button", { name: "Open file" }).first().click()
    const alert = ctx.page.getByRole("alert")
    await alert.waitFor()
    expect(await alert.innerText()).toMatch(/larger than 5 MB/)
    expect(await ctx.page.locator("footer").innerText()).toMatch(/log entries/)
    await stubOpenDialog(ctx.app, smallFile)
    await ctx.page.getByRole("button", { name: "Choose another file" }).click()
    await ctx.page.waitForSelector("pre")
    expect(await ctx.page.getByRole("alert").count()).toBe(0)
  })

  it("opens the command palette with Ctrl+K", async () => {
    await ctx.page.keyboard.press("Control+k")
    await expect(ctx.page.getByPlaceholder("Type a command").isVisible()).resolves.toBe(true)
    await ctx.page.keyboard.press("Escape")
  })
})

describe("persistence across restarts", () => {
  it("remembers the theme and window size", async () => {
    const first = await launchApp()
    await call(first.page, "desktop.setTheme('dark')")
    await first.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setBounds({ x: 40, y: 40, width: 900, height: 640 }))
    await first.page.waitForTimeout(900) // bounds are saved after a short debounce
    await first.app.close()

    const second = await launchApp({ userData: first.userData })
    expect(await call(second.page, "desktop.getTheme()")).toEqual({ ok: true, value: "dark" })
    await second.page.waitForFunction(() => document.documentElement.classList.contains("dark"))
    const size = await second.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds())
    expect(size).toMatchObject({ width: 900, height: 640 })
    await second.app.close()
  })

  it("starts normally when the settings file is corrupt", async () => {
    const dir = mkdtempSync(join(tmpdir(), "desktop-e2e-corrupt-"))
    writeFileSync(join(dir, "settings.json"), "{ this is not json")
    const run = await launchApp({ userData: dir })
    expect(await call(run.page, "desktop.getTheme()")).toEqual({ ok: true, value: "system" })
    await run.app.close()
  })
})
