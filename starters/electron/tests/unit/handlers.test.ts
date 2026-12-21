import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

import { createFileRegistry } from "../../electron/main/files"
import { registerHandlers, type HandlerDeps } from "../../electron/main/handlers"
import { createRouter } from "../../electron/main/ipc-core"
import { createLogger } from "../../electron/main/logger"
import { createSettingsStore } from "../../electron/main/settings"

const sender = { url: "app://main", isMainFrame: true }
let dir: string
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "handlers-test-"))
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

function setup(pick: string | null = null) {
  const deps = {
    info: () => ({ name: "t", version: "1", platform: "linux", runtime: "electron" as const, electron: "1", chrome: "1", node: "1" }),
    files: createFileRegistry(),
    settings: createSettingsStore(join(dir, `s-${Math.random()}.json`)),
    logger: createLogger({ filePath: join(dir, `l-${Math.random()}.log`) }),
    pickFile: vi.fn(async () => pick),
    applyTheme: vi.fn(),
  } satisfies HandlerDeps
  const router = createRouter({ isTrustedSender: () => true })
  registerHandlers(router, deps)
  return { router, deps }
}

describe("handlers", () => {
  it("registers exactly the channels in the contract", () => {
    expect(setup().router.registered().sort()).toEqual(["app:info", "dialog:openFile", "file:read", "log:get", "log:write", "theme:get", "theme:set"])
  })

  it("opens a picked file, returning an id, name and size but never the path", async () => {
    const p = join(dir, "notes.txt")
    writeFileSync(p, "hello")
    const { router } = setup(p)
    const result = await router.dispatch("dialog:openFile", sender, undefined)
    expect(result).toMatchObject({ ok: true, data: { name: "notes.txt", size: 5 } })
    expect(JSON.stringify(result)).not.toContain(dir)
  })

  it("passes the requested extensions to the dialog", async () => {
    const { router, deps } = setup(null)
    await router.dispatch("dialog:openFile", sender, { extensions: ["csv"] })
    expect(deps.pickFile).toHaveBeenCalledWith(["csv"])
  })

  it("returns null when the dialog is cancelled", async () => {
    expect(await setup(null).router.dispatch("dialog:openFile", sender, undefined)).toEqual({ ok: true, data: null })
  })

  it("reads back only files that were opened through the dialog", async () => {
    const p = join(dir, "readme.txt")
    writeFileSync(p, "contents")
    const { router } = setup(p)
    const opened = (await router.dispatch("dialog:openFile", sender, undefined)) as { ok: true; data: { fileId: string } }
    expect(await router.dispatch("file:read", sender, { fileId: opened.data.fileId })).toEqual({ ok: true, data: { text: "contents" } })
    expect(await router.dispatch("file:read", sender, { fileId: "11111111-1111-4111-8111-111111111111" })).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } })
  })

  it("reports a picked path that is not a readable file", async () => {
    expect(await setup(join(dir, "missing.txt")).router.dispatch("dialog:openFile", sender, undefined)).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } })
  })

  it("saves the theme, applies it, and reads it back", async () => {
    const { router, deps } = setup()
    expect(await router.dispatch("theme:get", sender, undefined)).toEqual({ ok: true, data: "system" })
    expect(await router.dispatch("theme:set", sender, "dark")).toEqual({ ok: true, data: undefined })
    expect(deps.applyTheme).toHaveBeenCalledWith("dark")
    expect(await router.dispatch("theme:get", sender, undefined)).toEqual({ ok: true, data: "dark" })
  })

  it("does not change the theme for an invalid value", async () => {
    const { router, deps } = setup()
    expect(await router.dispatch("theme:set", sender, "neon")).toMatchObject({ ok: false, error: { code: "INVALID_PAYLOAD" } })
    expect(deps.applyTheme).not.toHaveBeenCalled()
  })

  it("logs renderer messages with source 'renderer' and returns the log", async () => {
    const { router } = setup()
    await router.dispatch("log:write", sender, { level: "warn", message: "from the page" })
    const result = (await router.dispatch("log:get", sender, undefined)) as { ok: true; data: { source: string; message: string }[] }
    expect(result.data.at(-1)).toMatchObject({ source: "renderer", message: "from the page" })
  })
})
