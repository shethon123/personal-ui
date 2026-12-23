/**
 * Smoke test of the PACKAGED app (run `pnpm run package` first). It starts the real binary, so it checks what
 * ships: the asar contents, the Electron fuses, and that the app boots and answers over IPC from inside the asar.
 *
 * The packaged app has the Node inspector fuse turned off (on purpose), so Playwright's Electron launcher cannot
 * attach. Instead the binary is started with a Chromium debugging port and driven over CDP, like any outside tool.
 */
import { spawn, type ChildProcess } from "node:child_process"
import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs"
import { createServer } from "node:net"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { chromium, type Browser, type Page } from "playwright-core"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { FuseState, FuseV1Options, getCurrentFuseWire } from "@electron/fuses"
import { listPackage } from "@electron/asar"

import { PRODUCTION_CSP } from "../../electron/main/security"

const root = resolve(import.meta.dirname, "../..")
const out = join(root, "out")

function findExecutable(): string | null {
  if (!existsSync(out)) return null
  for (const dir of readdirSync(out)) {
    for (const candidate of [join(out, dir, "desktop-starter"), join(out, dir, "desktop-starter.exe"), join(out, dir, "Desktop Starter.app", "Contents", "MacOS", "Desktop Starter")]) {
      if (existsSync(candidate)) return candidate
    }
  }
  return null
}
const executable = findExecutable()
const asarPath = executable
  ? [join(executable, "..", "resources", "app.asar"), join(executable, "..", "..", "Resources", "app.asar")].find(existsSync)
  : undefined

const freePort = () =>
  new Promise<number>((res, rej) => {
    const server = createServer()
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as { port: number }
      server.close(() => res(port))
    })
    server.on("error", rej)
  })

describe.skipIf(!executable)("packaged app", () => {
  let child: ChildProcess
  let browser: Browser
  let page: Page
  const userData = mkdtempSync(join(tmpdir(), "desktop-packaged-"))

  beforeAll(async () => {
    const port = await freePort()
    child = spawn(executable!, [`--remote-debugging-port=${port}`], {
      env: { ...process.env, E2E_HIDE_WINDOW: "1", E2E_USER_DATA: userData },
      stdio: "ignore",
    })
    let connected: Browser | null = null
    for (let attempt = 0; attempt < 100 && !connected; attempt++) {
      await new Promise((r) => setTimeout(r, 200))
      connected = await chromium.connectOverCDP(`http://127.0.0.1:${port}`).catch(() => null)
    }
    if (!connected) throw new Error("The packaged app did not start")
    browser = connected
    const context = browser.contexts()[0]
    page = context.pages()[0] ?? (await context.waitForEvent("page"))
    await page.waitForSelector("#root > *")
  })

  afterAll(async () => {
    await browser?.close().catch(() => undefined)
    child?.kill()
  })

  it("boots, loads the renderer over app://, and renders the UI", async () => {
    expect(page.url()).toMatch(/^app:\/\/renderer\//)
    expect(await page.getByText("No file open").first().isVisible()).toBe(true)
    expect(await page.locator("footer").innerText()).toContain("Desktop")
  })

  it("answers IPC from inside the asar, reporting the packaged version", async () => {
    const info = await page.evaluate(() => (window as never as { desktop: { getInfo(): Promise<Record<string, string>> } }).desktop.getInfo())
    expect(info).toMatchObject({ runtime: "electron", version: JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version })
  })

  it("validates payloads and saves settings in the user profile", async () => {
    const result = await page.evaluate(async () => {
      const d = (window as never as { desktop: { setTheme(t: string): Promise<void>; getTheme(): Promise<string> } }).desktop
      const rejected = await d.setTheme("purple").then(() => "accepted", (e: Error) => e.message)
      await d.setTheme("dark")
      return { rejected, theme: await d.getTheme() }
    })
    expect(result.rejected).toMatch(/^INVALID_PAYLOAD/)
    expect(result.theme).toBe("dark")
    expect(JSON.parse(readFileSync(join(userData, "settings.json"), "utf8")).theme).toBe("dark")
  })

  it("ships the strict CSP and enforces it", async () => {
    expect(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content")).toBe(PRODUCTION_CSP)
    const ran = await page.evaluate(async () => {
      const w = window as never as Record<string, unknown>
      const script = document.createElement("script")
      script.textContent = "window.__marker = 'ran'"
      document.head.appendChild(script)
      await new Promise((r) => setTimeout(r, 100))
      return w.__marker === "ran"
    })
    expect(ran).toBe(false)
  })

  it("gives the page no Node globals", async () => {
    expect(await page.evaluate(() => [typeof (window as never as { require: unknown }).require, typeof (window as never as { process: unknown }).process])).toEqual(["undefined", "undefined"])
  })
})

describe.skipIf(!executable)("packaged app contents and fuses", () => {
  it("contains only the build output and package.json in the asar", () => {
    const files = listPackage(asarPath!, { isPack: false }).map((f) => f.replaceAll("\\", "/"))
    expect(files).toContain("/dist/main/index.cjs")
    expect(files).toContain("/dist/preload/index.cjs")
    expect(files).toContain("/dist/renderer/index.html")
    expect(files).toContain("/package.json")
    expect(files.some((f) => f.includes("node_modules"))).toBe(false)
    expect(files.some((f) => /^\/(src|electron|tests)\//.test(f))).toBe(false)
  })

  it("has the hardening fuses set", async () => {
    const wire = await getCurrentFuseWire(executable!)
    expect(wire[FuseV1Options.RunAsNode]).toBe(FuseState.DISABLE)
    expect(wire[FuseV1Options.EnableNodeOptionsEnvironmentVariable]).toBe(FuseState.DISABLE)
    expect(wire[FuseV1Options.EnableNodeCliInspectArguments]).toBe(FuseState.DISABLE)
    expect(wire[FuseV1Options.GrantFileProtocolExtraPrivileges]).toBe(FuseState.DISABLE)
    expect(wire[FuseV1Options.OnlyLoadAppFromAsar]).toBe(FuseState.ENABLE)
    expect(wire[FuseV1Options.EnableEmbeddedAsarIntegrityValidation]).toBe(FuseState.ENABLE)
    expect(wire[FuseV1Options.EnableCookieEncryption]).toBe(FuseState.ENABLE)
    // Electron's defaults, set on purpose: strictlyRequireAllFuses makes a new, undecided fuse fail the packaging.
    expect(wire[FuseV1Options.LoadBrowserProcessSpecificV8Snapshot]).toBe(FuseState.DISABLE)
    expect(wire[FuseV1Options.WasmTrapHandlers]).toBe(FuseState.ENABLE)
  })

  it("does not run as plain Node even when asked to", async () => {
    const output = await new Promise<string>((res) => {
      const child = spawn(executable!, ["-e", "process.stdout.write('RAN-AS-NODE')"], {
        env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", E2E_HIDE_WINDOW: "1", E2E_USER_DATA: mkdtempSync(join(tmpdir(), "desktop-node-")) },
        stdio: ["ignore", "pipe", "ignore"],
      })
      let text = ""
      child.stdout.on("data", (d) => (text += d))
      setTimeout(() => {
        child.kill()
        res(text)
      }, 3000)
    })
    expect(output).not.toContain("RAN-AS-NODE")
  })
})
