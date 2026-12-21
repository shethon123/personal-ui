import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { AppError } from "../../electron/shared/contracts"
import { createFileRegistry, readAuthorizedText } from "../../electron/main/files"

let dir: string
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "files-test-"))
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const code = async (p: Promise<unknown>) => {
  try {
    await p
    return null
  } catch (e) {
    return e instanceof AppError ? e.code : `unexpected: ${String(e)}`
  }
}

describe("file registry", () => {
  it("issues distinct UUIDs and resolves only ids it issued", () => {
    const r = createFileRegistry()
    const a = r.authorize("/a")
    const b = r.authorize("/a")
    expect(a).not.toBe(b)
    expect(a).toMatch(/^[0-9a-f-]{36}$/)
    expect(r.resolve(a)).toBe("/a")
    expect(r.resolve("/a")).toBeUndefined()
    expect(r.resolve("../../etc/passwd")).toBeUndefined()
  })

  it("forgets the oldest ids beyond its limit", () => {
    const r = createFileRegistry(3)
    const ids = ["/1", "/2", "/3", "/4"].map((p) => r.authorize(p))
    expect(r.resolve(ids[0])).toBeUndefined()
    expect(r.resolve(ids[3])).toBe("/4")
  })
})

describe("readAuthorizedText", () => {
  it("reads an authorized file as UTF-8", async () => {
    const p = join(dir, "a.txt")
    writeFileSync(p, "héllo\nworld")
    const r = createFileRegistry()
    expect(await readAuthorizedText(r, r.authorize(p))).toBe("héllo\nworld")
  })

  it("refuses ids it never issued", async () => {
    expect(await code(readAuthorizedText(createFileRegistry(), "11111111-1111-4111-8111-111111111111"))).toBe("NOT_FOUND")
  })

  it("refuses files over the limit, and exactly-at-limit files are allowed", async () => {
    const p = join(dir, "big.txt")
    writeFileSync(p, "x".repeat(101))
    const r = createFileRegistry()
    expect(await code(readAuthorizedText(r, r.authorize(p), 100))).toBe("FILE_TOO_LARGE")
    const q = join(dir, "exact.txt")
    writeFileSync(q, "x".repeat(100))
    expect((await readAuthorizedText(r, r.authorize(q), 100)).length).toBe(100)
  })

  it("reports a missing file and a directory as NOT_FOUND", async () => {
    const r = createFileRegistry()
    expect(await code(readAuthorizedText(r, r.authorize(join(dir, "gone.txt"))))).toBe("NOT_FOUND")
    const sub = join(dir, "sub")
    mkdirSync(sub)
    expect(await code(readAuthorizedText(r, r.authorize(sub)))).toBe("NOT_FOUND")
  })

  it("handles an empty file", async () => {
    const p = join(dir, "empty.txt")
    writeFileSync(p, "")
    const r = createFileRegistry()
    expect(await readAuthorizedText(r, r.authorize(p))).toBe("")
  })
})
