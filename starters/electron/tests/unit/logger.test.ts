import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { createLogger } from "../../electron/main/logger"

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "logger-test-"))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe("logger", () => {
  it("records entries in memory, on disk as JSON lines, and through onEntry", () => {
    const onEntry = vi.fn()
    const file = join(dir, "logs", "main.log")
    const log = createLogger({ filePath: file, onEntry })
    log.info("hello")
    log.write("error", "from page", "renderer")
    expect(log.entries().map((e) => [e.level, e.source, e.message])).toEqual([["info", "main", "hello"], ["error", "renderer", "from page"]])
    expect(readFileSync(file, "utf8").trim().split("\n").map((l) => JSON.parse(l).message)).toEqual(["hello", "from page"])
    expect(onEntry).toHaveBeenCalledTimes(2)
  })

  it("gives every entry a unique id and an ISO timestamp", () => {
    const log = createLogger({ filePath: join(dir, "a.log") })
    const [a, b] = [log.info("1"), log.info("2")]
    expect(a.id).not.toBe(b.id)
    expect(new Date(a.time).toISOString()).toBe(a.time)
  })

  it("keeps only the newest entries beyond its capacity", () => {
    const log = createLogger({ filePath: join(dir, "a.log"), capacity: 3 })
    for (let i = 1; i <= 5; i++) log.info(`m${i}`)
    expect(log.entries().map((e) => e.message)).toEqual(["m3", "m4", "m5"])
  })

  it("rotates an oversized log file once at startup", () => {
    const file = join(dir, "a.log")
    writeFileSync(file, "x".repeat(200))
    createLogger({ filePath: file, maxFileBytes: 100 })
    expect(existsSync(`${file}.1`)).toBe(true)
    expect(existsSync(file)).toBe(false)
  })

  it("never throws when the file cannot be written", () => {
    const log = createLogger({ filePath: join(dir, "a.log") })
    rmSync(dir, { recursive: true, force: true })
    expect(() => log.error("still fine")).not.toThrow()
    expect(log.entries()).toHaveLength(1)
  })
})
