import { spawnSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { createApp, idFrom, titleFrom } from "../../scripts/new-app.mjs"

const REPO = resolve(import.meta.dirname, "../..")
let tmp: string
beforeEach(() => void (tmp = mkdtempSync(join(tmpdir(), "new-app-"))))
afterEach(() => rmSync(tmp, { recursive: true, force: true }))

const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]))
const read = (...p: string[]) => readFileSync(join(tmp, ...p), "utf8")
/** The app's own copy of the CLI, run in the app. */
function report(cwd: string) {
  const r = spawnSync(process.execPath, ["scripts/ui.mjs", "report"], { cwd, encoding: "utf8" })
  return { code: r.status, text: r.stdout + r.stderr }
}

describe("new-app", () => {
  it("names the app everywhere and leaves no trace of the starter's name", () => {
    const app = createApp({ folder: "invoice-tool", cwd: tmp })
    expect(app).toMatchObject({ name: "Invoice Tool", id: "invoice-tool" })
    const pkg = JSON.parse(read("invoice-tool", "package.json"))
    expect(pkg).toMatchObject({ name: "invoice-tool", productName: "Invoice Tool" })
    expect(read("invoice-tool", "index.html")).toContain("<title>Invoice Tool</title>")
    const leftovers = walk(app.dir).filter((f) => /desktop[ -]starter/i.test(readFileSync(f, "utf8")))
    expect(leftovers).toEqual([])
  })

  it("brings the skills, the plan and the way back to the catalog", () => {
    const { dir } = createApp({ folder: "my-app", cwd: tmp })
    for (const s of ["app-plan", "app-build", "app-review", "usability-review"]) expect(existsSync(join(dir, ".claude/skills", s, "SKILL.md")), s).toBe(true)
    for (const f of ["skills/app-build/all.md", "agents/app-implementer.md"]) expect(existsSync(join(dir, ".claude", f)), f).toBe(true)
    const catalog = /\*\*Catalog:\*\* (.+)/.exec(read("my-app", "PLAN.md"))![1]
    expect(resolve(dir, catalog)).toBe(REPO)
    expect(read("my-app", "PLAN.md")).toContain("**Approved:** no")
    expect(existsSync(join(dir, "node_modules"))).toBe(false)
  })

  it("installs with pnpm from the shared store, with no npm lockfile beside it", () => {
    const { dir } = createApp({ folder: "my-app", cwd: tmp })
    expect(JSON.parse(read("my-app", "package.json")).packageManager).toMatch(/^pnpm@/)
    expect(read("my-app", "pnpm-workspace.yaml")).toContain("enableGlobalVirtualStore: true")
    expect(read("my-app", "pnpm-workspace.yaml"), "Electron Forge will not package without it").toContain("hoistPattern:")
    expect(existsSync(join(dir, "pnpm-lock.yaml"))).toBe(true)
    expect(existsSync(join(dir, "package-lock.json"))).toBe(false)
  })

  it("brings the record of the starter's catalog items, so that the CLI knows them", () => {
    createApp({ folder: "my-app", cwd: tmp })
    const manifest = read("my-app", "personal-ui.manifest.json")
    expect(manifest).toBe(readFileSync(join(REPO, "starters/electron/personal-ui.manifest.json"), "utf8"))
    expect(Object.keys(JSON.parse(manifest).items)).toContain("app-providers")
    const { code, text } = report(join(tmp, "my-app"))
    expect(code, text).toBe(0)
    expect(text).toContain("app-providers")
    expect(text).not.toContain("files are gone")
  })

  it("uses the spec exactly as given, or a template", () => {
    writeFileSync(join(tmp, "spec.md"), "Track invoices. <App name> $& stays.\n")
    createApp({ folder: "a", spec: "spec.md", cwd: tmp })
    expect(read("a", "APP_SPEC.md")).toBe("Track invoices. <App name> $& stays.\n")
    createApp({ folder: "b", name: "Second", cwd: tmp })
    expect(read("b", "APP_SPEC.md")).toContain("# Second: specification")
  })

  it("refuses, without writing, a folder in use, personal-ui itself, a missing spec and unusable names", () => {
    mkdirSync(join(tmp, "used"))
    writeFileSync(join(tmp, "used", "mine.txt"), "keep")
    expect(() => createApp({ folder: "used", cwd: tmp })).toThrow(/not empty/)
    expect(readdirSync(join(tmp, "used"))).toEqual(["mine.txt"])
    expect(() => createApp({ folder: join(REPO, "my-app") })).toThrow(/inside personal-ui/)
    expect(() => createApp({ folder: "x", spec: "nope.md", cwd: tmp })).toThrow(/No spec/)
    for (const name of ['Bad"name', "a\nb", "../up", "日本"]) expect(() => createApp({ folder: "x", name, cwd: tmp }), name).toThrow()
    expect(existsSync(join(tmp, "x"))).toBe(false)
  })

  it("makes names and ids", () => {
    expect(titleFrom("invoice-tool_two")).toBe("Invoice Tool Two")
    expect(idFrom("Café Orders 2.0")).toBe("cafe-orders-2-0")
  })

  it("gives apps the same CLI as this repository", () => {
    expect(readFileSync(join(REPO, "starters/electron/scripts/ui.mjs"), "utf8")).toBe(readFileSync(join(REPO, "scripts/ui.mjs"), "utf8"))
  })
})
