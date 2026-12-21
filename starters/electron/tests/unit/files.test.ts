import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { AppError } from "../../electron/shared/contracts"
import { createFileRegistry, readAuthorizedText, safeFileName, writeText } from "../../electron/main/files"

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

describe("safeFileName", () => {
  it.each([
    ["report.csv", "report.csv"],
    ["../../etc/passwd", "passwd"],
    ["C:\\Users\\me\\data.csv", "data.csv"],
    ['a<b>c:"d"|e?f*.csv', "a_b_c__d__e_f_.csv"],
    ["..", "download.txt"],
    ["   ", "download.txt"],
    ["name\u0000.csv", "name_.csv"],
  ])("%j -> %j", (input, expected) => expect(safeFileName(input)).toBe(expected))

  it("caps the length", () => expect(safeFileName("a".repeat(300) + ".csv").length).toBeLessThanOrEqual(100))
})

describe("writeText", () => {
  it("writes the whole text and leaves no temp file", async () => {
    const target = join(dir, "out.csv")
    await writeText(target, "héllo,✓\n")
    expect(readFileSync(target, "utf8")).toBe("héllo,✓\n")
    expect(readdirSync(dir).filter((f) => f.endsWith(".tmp"))).toEqual([])
  })

  it("replaces an existing file completely", async () => {
    const target = join(dir, "replace.csv")
    writeFileSync(target, "old old old old")
    await writeText(target, "new")
    expect(readFileSync(target, "utf8")).toBe("new")
  })

  it("refuses text over the limit without touching the target", async () => {
    const target = join(dir, "big.csv")
    writeFileSync(target, "keep")
    expect(await code(writeText(target, "x".repeat(11), 10))).toBe("FILE_TOO_LARGE")
    expect(readFileSync(target, "utf8")).toBe("keep")
  })

  it("reports an unwritable location and leaves nothing behind", async () => {
    const target = join(dir, "no-such-folder", "x.csv")
    expect(await code(writeText(target, "data"))).toBe("INTERNAL")
    expect(existsSync(join(dir, "no-such-folder"))).toBe(false)
  })
})
