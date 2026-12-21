import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { createSettingsStore } from "../../electron/main/settings"

let dir: string
let file: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "settings-test-"))
  file = join(dir, "nested", "settings.json")
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe("settings store", () => {
  it("starts from defaults when the file is missing", () => {
    expect(createSettingsStore(file).get()).toEqual({ theme: "system" })
  })

  it("persists updates, creating folders, and reloads them", () => {
    createSettingsStore(file).update({ theme: "dark" })
    expect(JSON.parse(readFileSync(file, "utf8")).theme).toBe("dark")
    expect(createSettingsStore(file).get().theme).toBe("dark")
  })

  it("leaves no temporary file behind (atomic write)", () => {
    createSettingsStore(file).update({ theme: "light" })
    expect(existsSync(`${file}.tmp`)).toBe(false)
  })

  it("falls back to defaults for unreadable or invalid files", () => {
    const store = createSettingsStore(file)
    store.update({ theme: "dark" })
    for (const bad of ["not json {", "[]", JSON.stringify({ theme: "purple" }), JSON.stringify({ window: { width: 10, height: 10 } })]) {
      writeFileSync(file, bad)
      expect(createSettingsStore(file).get().theme).toBe("system")
    }
  })

  it("rejects an invalid update without changing what is saved", () => {
    const store = createSettingsStore(file)
    store.update({ theme: "dark" })
    expect(() => store.update({ theme: "purple" as never })).toThrow()
    expect(store.get().theme).toBe("dark")
    expect(JSON.parse(readFileSync(file, "utf8")).theme).toBe("dark")
  })

  it("stores window bounds and refuses absurd sizes", () => {
    const store = createSettingsStore(file)
    store.update({ window: { x: 10, y: 20, width: 900, height: 600 } })
    expect(createSettingsStore(file).get().window).toEqual({ x: 10, y: 20, width: 900, height: 600 })
    expect(() => store.update({ window: { width: 50000, height: 600 } })).toThrow()
  })
})
