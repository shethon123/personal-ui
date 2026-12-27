import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  buildCollection,
  buildReport,
  checkCollection,
  discoverRegistry,
  formatInfo,
  formatReport,
  loadJson,
  normalizeRegistry,
  parseArgs,
  run,
  search,
  tokenize,
  withRegistry,
} from "../../scripts/ui.mjs"

// ---------------------------------------------------------------- a tiny fake registry on disk
const doc = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  title: id.toUpperCase(),
  status: "approved",
  version: "1.2.0",
  summary: `${id} summary`,
  platforms: ["web"],
  exports: ["Thing"],
  api: { Thing: [{ name: "label", type: "string", required: true, description: "Shown text" }, { name: "dense", type: "boolean | undefined", required: false, description: "" }] },
  example: `export function Example() { return null }`,
  dependencies: { npm: [], shadcn: ["button"], requires: [] as string[], ships: [] },
  previews: [{ label: "Default", route: id }],
  files: [{ path: `src/registry/blocks/${id}/index.ts`, lines: 3 }, { path: `src/registry/blocks/${id}/thing.tsx`, lines: 40 }],
  install: { command: `npx shadcn@latest add @personal-ui/${id}` },
  ...over,
})
const indexItem = (id: string, status = "approved", over: Record<string, unknown> = {}) => ({
  id,
  title: id,
  category: "data",
  status,
  version: "1.2.0",
  summary: `${id} summary`,
  tags: ["table"],
  keywords: [],
  platforms: ["web"],
  exports: ["Thing"],
  ...over,
})

/** The stylesheet as `shadcn init` writes it, and the real theme. */
const FRESH_CSS = readFileSync(join(import.meta.dirname, "fixtures", "template-index.css"), "utf8")
const CALM = JSON.parse(readFileSync(join(import.meta.dirname, "../../registry.json"), "utf8")).items.find((i: { name: string }) => i.name === "calm-theme")
/** An app with every token, and colours of its own. */
const OWN_CSS = `:root {\n${Object.keys(CALM.cssVars.light).map((t) => `  --${t}: red;\n`).join("")}}\n.dark {\n${Object.keys(CALM.cssVars.dark).map((t) => `  --${t}: blue;\n`).join("")}}\n`

/** Stands in for the shadcn CLI: records its arguments and puts the files of every item in the staging folder. Its theme sets every token: what the real one does is in install-safety.test.ts. */
function fakeShadcn(status = 0, extra: Record<string, string> = {}) {
  const calls: string[][] = []
  const write = (file: string, text: string) => {
    mkdirSync(join(file, ".."), { recursive: true })
    writeFileSync(file, text)
  }
  const runShadcn = (args: string[], dir: string) => {
    calls.push(args)
    if (status) return { status, output: "boom\nsomething failed", commands: [] }
    for (const a of args.slice(1).filter((x) => !x.startsWith("-"))) {
      // The setup items have no docs in the fixture; only components do.
      const docs = join(registryDir, "docs", `${a.replace("@personal-ui/", "")}.json`)
      if (existsSync(docs)) for (const f of JSON.parse(readFileSync(docs, "utf8")).files) write(join(dir, f.path), "export {}\n")
    }
    if (args.includes("@personal-ui/calm-theme")) write(join(dir, "src/index.css"), OWN_CSS)
    for (const [f, text] of Object.entries(extra)) write(join(dir, f), text)
    return { status: 0, output: "✔ Done\n", commands: [] }
  }
  return { calls, runShadcn }
}

let root: string
let registryDir: string
let project: string

function writeRegistry(items: { id: string; status?: string; requires?: string[] }[]) {
  mkdirSync(join(registryDir, "docs"), { recursive: true })
  writeFileSync(
    join(registryDir, "index.json"),
    JSON.stringify({ version: 1, namespace: "@personal-ui", themeItem: "calm-theme", categories: [{ category: "data", count: items.length }], items: items.map((i) => indexItem(i.id, i.status ?? "approved")) }),
  )
  writeFileSync(join(registryDir, "calm-theme.json"), JSON.stringify(CALM))
  writeFileSync(join(registryDir, "app-providers.json"), JSON.stringify({ name: "app-providers", files: [] }))
  for (const i of items) writeFileSync(join(registryDir, "docs", `${i.id}.json`), JSON.stringify(doc(i.id, { status: i.status ?? "approved", dependencies: { npm: [], shadcn: ["button"], requires: i.requires ?? [], ships: [] } })))
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "ui-cli-"))
  registryDir = join(root, "registry")
  project = join(root, "project")
  mkdirSync(join(project, "src"), { recursive: true })
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

/** Run the CLI with captured output. */
async function ui(argv: string[], over: Parameters<typeof run>[1] = {}) {
  const out: string[] = []
  const err: string[] = []
  const code = await run(argv, { out: (s) => out.push(s), err: (s) => err.push(s), cwd: project, env: {}, today: () => "2026-12-20", ...over })
  return { code, out: out.join("\n"), err: err.join("\n") }
}

// ---------------------------------------------------------------- pure helpers
describe("parseArgs", () => {
  it("handles positionals, --flag, --flag=value and --flag value", () => {
    expect(parseArgs(["search", "a", "b", "--limit", "3", "--category=data", "--json"])).toEqual({ _: ["search", "a", "b"], flags: { limit: "3", category: "data", json: true } })
  })
  it("never lets a boolean flag swallow the next word", () => {
    expect(parseArgs(["install", "--dry-run", "data-view-01"])).toEqual({ _: ["install", "data-view-01"], flags: { "dry-run": true } })
  })
  it("treats a value flag with nothing after it as true", () => {
    expect(parseArgs(["x", "--registry"]).flags.registry).toBe(true)
  })
})

describe("tokenize", () => {
  it("splits camelCase and punctuation, and treats plurals and -ing forms as the same word", () => {
    expect(tokenize("ConfirmDialog")).toHaveLength(2)
    expect(tokenize("ConfirmDialog")).toEqual(tokenize("confirm dialog"))
    expect(tokenize("Tables, filters & sorting")).toEqual(tokenize("table filter sort"))
    expect(tokenize("tables")).toEqual(tokenize("table"))
  })
  it("makes minimize, minimized and minimizing meet", () => {
    expect(new Set(["minimize", "minimized", "minimizing"].map((w) => tokenize(w)[0])).size).toBe(1)
  })
})

describe("search", () => {
  const items = [
    indexItem("approved-table", "approved", { title: "Data table", tags: ["table", "sort"] }),
    indexItem("draft-table", "experimental", { title: "Draft table", tags: ["table"] }),
    indexItem("old-table", "deprecated", { title: "Old table", tags: ["table"] }),
    indexItem("web-chart", "approved", { title: "Chart", category: "dashboard", tags: ["chart"], platforms: ["web"] }),
    indexItem("desk-chart", "approved", { title: "Desktop chart", category: "dashboard", tags: ["chart"], platforms: ["electron"] }),
  ] as unknown as Parameters<typeof search>[0]

  it("only returns approved items unless told otherwise, and never deprecated ones", () => {
    expect(search(items, "table").map((h) => h.item.id)).toEqual(["approved-table"])
    expect(search(items, "table", { statuses: ["approved", "experimental"] }).map((h) => h.item.id)).toEqual(["approved-table", "draft-table"])
    expect(search(items, "table", { statuses: ["approved", "experimental"] }).some((h) => h.item.id === "old-table")).toBe(false)
  })
  it("filters by category and platform, and honours the limit", () => {
    expect(search(items, "chart", { category: "dashboard" }).length).toBe(2)
    expect(search(items, "chart", { platform: "electron" }).map((h) => h.item.id)).toEqual(["desk-chart"])
    expect(search(items, "chart", { limit: 1 }).length).toBe(1)
  })
  it("returns nothing for empty, stopword-only and unrelated queries", () => {
    for (const q of ["", "the and of", "zzzz"]) expect(search(items, q)).toEqual([])
  })
  it("is deterministic: equal scores order by id", () => {
    const a = search(items, "chart").map((h) => h.item.id)
    expect(a).toEqual([...a].sort())
  })
})

describe("registry discovery", () => {
  const cwd = () => project
  it("accepts a URL template, a base URL or a folder", () => {
    expect(normalizeRegistry("http://h/r/{name}.json")).toEqual({ kind: "url", template: "http://h/r/{name}.json" })
    expect(normalizeRegistry("http://h/r/")).toEqual({ kind: "url", template: "http://h/r/{name}.json" })
    expect(normalizeRegistry(registryDir)).toEqual({ kind: "dir", dir: registryDir })
  })
  it("prefers --registry, then the environment, then components.json, then ./public/r", () => {
    writeFileSync(join(project, "components.json"), JSON.stringify({ registries: { "@personal-ui": "http://cfg/{name}.json" } }))
    mkdirSync(join(project, "public", "r"), { recursive: true })
    writeFileSync(join(project, "public", "r", "index.json"), "{}")
    const pick = (flags: Record<string, string | boolean>, env: NodeJS.ProcessEnv) => discoverRegistry({ flags, cwd: cwd(), env })
    expect(pick({ registry: "http://flag/" }, { PERSONAL_UI_REGISTRY: "http://env/" })).toMatchObject({ template: "http://flag/{name}.json" })
    expect(pick({}, { PERSONAL_UI_REGISTRY: "http://env/" })).toMatchObject({ template: "http://env/{name}.json" })
    expect(pick({}, {})).toMatchObject({ template: "http://cfg/{name}.json" })
    rmSync(join(project, "components.json"))
    expect(pick({}, {})).toMatchObject({ kind: "dir" })
    rmSync(join(project, "public"), { recursive: true })
    expect(pick({}, {})).toBeNull()
  })
  it("reads json from a folder and reports a missing file clearly", async () => {
    writeRegistry([{ id: "a" }])
    expect((await loadJson({ kind: "dir", dir: registryDir }, "index")).items).toHaveLength(1)
    await expect(loadJson({ kind: "dir", dir: registryDir }, "docs/nope")).rejects.toThrow(/Not found/)
  })
  it("explains an unreachable server", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new Error("ECONNREFUSED")
    })
    await expect(loadJson({ kind: "url", template: "http://127.0.0.1:1/{name}.json" }, "index")).rejects.toThrow(/Is it running/)
    vi.unstubAllGlobals()
  })
})

describe("formatInfo", () => {
  const text = formatInfo(doc("data-view-01") as never)
  it("marks required props and trims `| undefined` from optional ones", () => {
    expect(text).toContain("label*: string")
    expect(text).toContain("dense: boolean")
    expect(text).not.toContain("| undefined")
  })
  it("derives the import path, includes the example and the install command", () => {
    expect(text).toContain('from "@/registry/blocks/data-view-01"')
    expect(text).toContain("Example:")
    expect(text).toContain("npx shadcn@latest add @personal-ui/data-view-01")
  })
  it("can leave out the example", () => {
    expect(formatInfo(doc("x") as never, { example: false })).not.toContain("Example:")
  })
})

describe("project checks", () => {
  it("adds the registry only when it is missing", () => {
    expect(withRegistry({ registries: {} }, "http://h/{name}.json")).toEqual({ config: { registries: { "@personal-ui": "http://h/{name}.json" } }, changed: true })
    expect(withRegistry({ registries: { "@personal-ui": "x" } }, "y").changed).toBe(false)
    expect(withRegistry({}, "y").config.registries).toEqual({ "@personal-ui": "y" })
  })
})

// ---------------------------------------------------------------- commands
describe("commands", () => {
  beforeEach(() => writeRegistry([{ id: "alpha-table" }, { id: "beta-form", status: "experimental" }, { id: "gamma-layout", requires: ["beta-form"] }]))
  const reg = () => ({ env: { PERSONAL_UI_REGISTRY: registryDir } })

  it("prints help and fails on an unknown command", async () => {
    expect((await ui([])).code).toBe(1)
    expect((await ui(["--help"])).out).toContain("find and install")
    const r = await ui(["frobnicate"], reg())
    expect(r.code).toBe(1)
    expect(r.err).toContain('Unknown command "frobnicate"')
  })
  it("patterns lists the starting points, and prints one with its example", async () => {
    const pattern = { id: "one-by-one", title: "One by one", summary: "Handle items in turn.", useWhen: ["There is a queue"], considerInstead: ["A table"], behavior: ["Undo works"], flexible: ["The layout"], uses: { items: ["alpha-table"], primitives: ["button"] }, preview: "preview/pattern-one-by-one", example: "export function Example() { return null }" }
    writeFileSync(join(registryDir, "patterns.json"), JSON.stringify({ version: 1, patterns: [pattern] }))
    const list = await ui(["patterns"], reg())
    expect(list.code).toBe(0)
    for (const text of ["one-by-one  Handle items in turn.", "There is a queue", "design your own layout"]) expect(list.out).toContain(text)
    expect(list.out).not.toContain("export function Example")
    const one = await ui(["patterns", "one-by-one"], reg())
    for (const text of ["Undo works", "The layout", "A table", "install alpha-table", "export function Example"]) expect(one.out).toContain(text)
    expect((await ui(["patterns", "one-by-one", "--no-example"], reg())).out).not.toContain("export function Example")
    expect(JSON.parse((await ui(["patterns", "--json"], reg())).out)).toEqual([{ ...pattern, example: undefined }].map((p) => JSON.parse(JSON.stringify(p))))
    const missing = await ui(["patterns", "nope"], reg())
    expect(missing.code).toBe(1)
    expect(missing.err).toContain("Patterns: one-by-one")
  })
  it("patterns says so when the registry was built before there were any, and when it cannot be reached", async () => {
    const old = await ui(["patterns"], reg())
    expect(old.code).toBe(1)
    expect(old.err).toContain("has no patterns")
    expect(old.err).toContain("--level layout")
    expect((await ui(["patterns"], { env: { PERSONAL_UI_REGISTRY: join(root, "nowhere") } })).err).not.toContain("has no patterns")
  })
  it("explains how to point at a registry when none is found", async () => {
    const r = await ui(["categories"])
    expect(r.code).toBe(1)
    expect(r.err).toContain("No registry found")
  })
  it("search finds approved items and says what it is holding back", async () => {
    const r = await ui(["search", "table"], reg())
    expect(r.out).toContain("alpha-table")
    const held = await ui(["search", "summary beta"], reg())
    expect(held.out).toContain("--include-experimental")
    expect(held.out).toContain("beta-form")
  })
  it("search --json is machine readable", async () => {
    const r = await ui(["search", "table", "--json"], reg())
    expect(JSON.parse(r.out).hits[0]).toMatchObject({ id: "alpha-table", status: "approved" })
  })
  it("info suggests a close name for a typo", async () => {
    const r = await ui(["info", "alpha"], reg())
    expect(r.code).toBe(1)
    expect(r.err).toContain("alpha-table")
  })
  it("--stats prints a labelled token estimate", async () => {
    expect((await ui(["info", "alpha-table", "--stats"], reg())).err).toMatch(/\(~\d+ tokens, \d+ characters; an estimate\)/)
  })

  it("does not blame the item name when the registry itself fails", async () => {
    vi.stubGlobal("fetch", async (input: string) => {
      if (String(input).includes("/docs/")) throw new Error("socket hang up")
      const name = String(input).replace("http://registry.test/r/", "").replace(/\.json$/, "")
      return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(join(registryDir, `${name}.json`), "utf8")) }
    })
    const r = await ui(["info", "alpha-table"], { env: { PERSONAL_UI_REGISTRY: "http://registry.test/r/" } })
    vi.unstubAllGlobals()
    expect(r.code).toBe(1)
    expect(r.err).toContain("Could not reach the registry")
    expect(r.err).not.toContain("No item called")
  })

  it("retries a registry fetch once, so a connection closed during a long install does not fail it", async () => {
    let calls = 0
    vi.stubGlobal("fetch", async (input: string) => {
      if (++calls === 1) throw new Error("other side closed")
      const name = String(input).replace("http://registry.test/r/", "").replace(/\.json$/, "")
      return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(join(registryDir, `${name}.json`), "utf8")) }
    })
    const r = await ui(["info", "alpha-table"], { env: { PERSONAL_UI_REGISTRY: "http://registry.test/r/" } })
    vi.unstubAllGlobals()
    expect(r.code).toBe(0)
    expect(calls).toBeGreaterThan(1)
  })

  describe("install", () => {
    const setupProject = () => {
      writeFileSync(join(project, "components.json"), JSON.stringify({ tailwind: { css: "src/index.css" }, registries: {} }))
      writeFileSync(join(project, "src", "index.css"), FRESH_CSS)
    }
    const put = (file: string, text: string) => {
      mkdirSync(join(project, file, ".."), { recursive: true })
      writeFileSync(join(project, file), text)
    }
    const url = () => ({ env: { PERSONAL_UI_REGISTRY: "http://registry.test/r/" } })
    // Serve the fixture registry over a stubbed fetch, so these tests never touch the network or a dev server.
    beforeEach(() => {
      vi.stubGlobal("fetch", async (input: string) => {
        const name = String(input).replace("http://registry.test/r/", "").replace(/\.json$/, "")
        const file = join(registryDir, `${name}.json`)
        return existsSync(file) ? { ok: true, status: 200, json: async () => JSON.parse(readFileSync(file, "utf8")) } : { ok: false, status: 404, json: async () => ({}) }
      })
    })
    afterEach(() => vi.unstubAllGlobals())
    it("refuses an unapproved item, and an approved one that would pull in an unapproved dependency", async () => {
      setupProject()
      const f = fakeShadcn()
      const direct = await ui(["install", "beta-form"], { ...url(), runShadcn: f.runShadcn })
      expect(direct.code).toBe(1)
      expect(direct.err).toContain("not approved")
      const indirect = await ui(["install", "gamma-layout"], { ...url(), runShadcn: f.runShadcn })
      expect(indirect.code).toBe(1)
      expect(indirect.err).toContain("unapproved items (beta-form)")
      expect(f.calls).toEqual([])
    })
    it("--dry-run shows the plan and changes nothing", async () => {
      setupProject()
      const f = fakeShadcn()
      const r = await ui(["install", "gamma-layout", "--include-experimental", "--dry-run"], { ...url(), runShadcn: f.runShadcn })
      expect(r.out).toContain("beta-form (dependency), gamma-layout")
      expect(r.out).toContain("Calm theme")
      expect(r.out).toContain("Nothing was changed.")
      expect(JSON.parse(readFileSync(join(project, "components.json"), "utf8")).registries).toEqual({})
      expect(existsSync(join(project, "personal-ui.manifest.json"))).toBe(false)
    })
    it("describes and installs the setup items (calm-theme, app-providers) without them being searchable components", async () => {
      setupProject()
      const f = fakeShadcn()
      const info = await ui(["info", "app-providers"], url())
      expect(info.code).toBe(0)
      expect(info.out).toContain("ThemeProvider")
      expect(info.out).toContain("Toaster")
      const dry = await ui(["install", "app-providers", "--dry-run"], { ...url(), runShadcn: f.runShadcn })
      expect(dry.out).toContain("app-providers")
      expect(dry.out).toContain("Calm theme")
      f.calls.length = 0
      const r = await ui(["install", "app-providers"], { ...url(), runShadcn: f.runShadcn })
      expect(r.code).toBe(0)
      // The template's colours are untouched, so the theme comes along, first and in the same call.
      expect(f.calls).toEqual([["add", "@personal-ui/calm-theme", "@personal-ui/app-providers", "--overwrite", "-y"]])
      expect(JSON.parse(readFileSync(join(project, "components.json"), "utf8")).registries["@personal-ui"]).toBe("http://registry.test/r/{name}.json")
      expect((await ui(["search", "app providers"], url())).out).not.toContain("app-providers  ")
    })
    it("lists dependencies first, once each, and survives a cycle", async () => {
      writeRegistry([{ id: "app", requires: ["lib", "kit"] }, { id: "lib", requires: ["base"] }, { id: "kit", requires: ["base"] }, { id: "base" }, { id: "ring-a", requires: ["ring-b"] }, { id: "ring-b", requires: ["ring-a"] }])
      setupProject()
      const f = fakeShadcn()
      const r = await ui(["install", "app", "--skip-theme"], { ...url(), runShadcn: f.runShadcn })
      expect(r.out).toContain("Installed base (dependency), lib (dependency), kit (dependency), app.")
      await ui(["install", "base", "app", "--skip-theme"], { ...url(), runShadcn: f.runShadcn })
      await ui(["install", "ring-a", "--skip-theme"], { ...url(), runShadcn: f.runShadcn })
      const names = f.calls.map((c) => c.filter((a) => a.startsWith("@")).map((a) => a.replace("@personal-ui/", "")))
      expect(names).toEqual([["base", "lib", "kit", "app"], ["base", "lib", "kit", "app"], ["ring-b", "ring-a"]])
    })
    it("tells the agent exactly what to re-run when existing files differ from the registry's", async () => {
      setupProject()
      put("src/components/ui/tooltip.tsx", "mine\n")
      const f = fakeShadcn(0, { "src/components/ui/tooltip.tsx": "theirs\n" })
      const r = await ui(["install", "gamma-layout", "--include-experimental"], { ...url(), runShadcn: f.runShadcn })
      expect(r.code).toBe(1)
      expect(r.err).toContain("tooltip.tsx")
      expect(r.err).toMatch(/install gamma-layout --overwrite --include-experimental/)
    })
    it("applies the theme first, installs dependencies in order, configures the registry and writes the manifest", async () => {
      setupProject()
      const f = fakeShadcn()
      const r = await ui(["install", "gamma-layout", "--include-experimental"], { ...url(), runShadcn: f.runShadcn })
      expect(r.err).toBe("")
      expect(r.code).toBe(0)
      expect(f.calls).toEqual([["add", "@personal-ui/calm-theme", "@personal-ui/beta-form", "@personal-ui/gamma-layout", "--overwrite", "-y"]])
      expect(JSON.parse(readFileSync(join(project, "components.json"), "utf8")).registries["@personal-ui"]).toBe("http://registry.test/r/{name}.json")
      const manifest = JSON.parse(readFileSync(join(project, "personal-ui.manifest.json"), "utf8"))
      expect(Object.keys(manifest.items)).toEqual(["calm-theme", "beta-form", "gamma-layout"])
      expect(manifest.items["gamma-layout"]).toMatchObject({ version: "1.2.0", status: "approved", installedAt: "2026-12-20" })
      expect(manifest.items["gamma-layout"].files).toContain("src/registry/blocks/gamma-layout/thing.tsx")
      expect(r.out).toContain("Applied the Calm theme")
    })
    it("does not apply the theme over the app's own colours, with or without --overwrite", async () => {
      setupProject()
      put("src/index.css", OWN_CSS)
      const f = fakeShadcn()
      for (const flags of [[], ["--overwrite"]]) expect((await ui(["install", "alpha-table", ...flags], { ...url(), runShadcn: f.runShadcn })).out).not.toContain("Calm theme")
      expect(f.calls).toEqual(Array(2).fill(["add", "@personal-ui/alpha-table", "--overwrite", "-y"]))
    })
    it("reports what changed from the files, not from shadcn's own output", async () => {
      setupProject()
      put("src/components/ui/select.tsx", "mine\n")
      put("src/components/ui/button.tsx", "same\n")
      put("src/registry/blocks/alpha-table/index.ts", "export {}\n")
      const f = fakeShadcn(0, { "src/components/ui/select.tsx": "theirs\n", "src/components/ui/button.tsx": "same\n" })
      const runShadcn = (args: string[], dir: string) => ({ ...f.runShadcn(args, dir), output: "(unrecognised output format)" })
      const r = await ui(["install", "alpha-table", "--overwrite"], { ...url(), runShadcn })
      expect(r.err).toBe("")
      expect(r.out).toMatch(/1 files? created, 1 replaced/)
      expect(r.out).not.toContain("No files changed")
    })
    it("--dry-run reports which existing files would be overwritten", async () => {
      setupProject()
      put("src/components/ui/select.tsx", "mine\n")
      const f = fakeShadcn(0, { "src/components/ui/select.tsx": "theirs\n" })
      const r = await ui(["install", "alpha-table", "--dry-run"], { ...url(), runShadcn: f.runShadcn })
      expect(r.code).toBe(0)
      for (const file of ["src/components/ui/select.tsx", "src/registry/blocks/alpha-table/index.ts", "src/registry/blocks/alpha-table/thing.tsx"]) expect(r.out).toContain(file)
      expect(r.out).toContain("--overwrite")
    })
    it("refuses before writing anything when there are conflicts, so a refusal never leaves a half install", async () => {
      setupProject()
      put("src/components/ui/toggle.tsx", "mine\n")
      const f = fakeShadcn(0, { "src/components/ui/toggle.tsx": "theirs\n" })
      const r = await ui(["install", "alpha-table"], { ...url(), runShadcn: f.runShadcn })
      expect(r.code).toBe(1)
      expect(r.err).toContain("Nothing was installed")
      expect(r.err).toContain("src/components/ui/toggle.tsx")
      expect(existsSync(join(project, "src", "registry", "blocks", "alpha-table"))).toBe(false)
      // With --overwrite the same install goes through.
      const again = await ui(["install", "alpha-table", "--overwrite"], { ...url(), runShadcn: f.runShadcn })
      expect(again.code).toBe(0)
      expect(readFileSync(join(project, "src/components/ui/toggle.tsx"), "utf8")).toBe("theirs\n")
    })
    it("fails when the files an item declares were not written, whatever shadcn said (it exits 0 at a prompt too)", async () => {
      setupProject()
      for (const output of ["✔ Done\n", "? The file toggle.tsx already exists. Would you like to overwrite? (y/N)- Updating files.\n"]) {
        const r = await ui(["install", "alpha-table"], { ...url(), runShadcn: () => ({ status: 0, output, commands: [] }) })
        expect(r.code).toBe(1)
        expect(r.err).toContain("Install incomplete")
        expect(r.err).toContain("src/registry/blocks/alpha-table/index.ts (alpha-table)")
        expect(existsSync(join(project, "personal-ui.manifest.json"))).toBe(false)
      }
    })
    it("reports a failed shadcn run and does not record the install", async () => {
      setupProject()
      const f = fakeShadcn(1)
      const r = await ui(["install", "alpha-table"], { ...url(), runShadcn: f.runShadcn })
      expect(r.code).toBe(1)
      expect(r.err).toContain("The shadcn CLI failed")
      expect(r.err).toContain("something failed")
      expect(existsSync(join(project, "personal-ui.manifest.json"))).toBe(false)
    })
    it("needs a shadcn project, and a served (not folder) registry", async () => {
      expect((await ui(["install", "alpha-table"], url())).err).toContain("No components.json")
      setupProject()
      const r = await ui(["install", "alpha-table"], { ...reg(), runShadcn: fakeShadcn().runShadcn })
      expect(r.code).toBe(1)
      expect(r.err).toContain("folder")
    })
  })

  describe("report", () => {
    it("separates registry code from the app's own code using the manifest", async () => {
      mkdirSync(join(project, "src", "registry", "blocks", "x"), { recursive: true })
      mkdirSync(join(project, "src", "components", "ui"), { recursive: true })
      mkdirSync(join(project, "src", "features"), { recursive: true })
      writeFileSync(join(project, "src", "registry", "blocks", "x", "a.tsx"), "1\n2\n3\n4\n5\n6\n7\n8\n9")
      writeFileSync(join(project, "src", "components", "ui", "button.tsx"), "1\n2\n3\n4\n5")
      writeFileSync(join(project, "src", "features", "page.tsx"), "1\n2\n3\n4\n5")
      writeFileSync(join(project, "src", "env.d.ts"), "ignored")
      writeFileSync(join(project, "personal-ui.manifest.json"), JSON.stringify({ registry: "", items: { x: { version: "1.0.0", status: "approved", installedAt: "2026-12-20", files: ["src/registry/blocks/x/a.tsx"] } } }))
      const r = buildReport(project)
      expect(r).toMatchObject({ reusedLines: 14, ownLines: 5, reusePercent: 74 })
      expect(r.ownFiles).toEqual([{ file: "src/features/page.tsx", lines: 5 }])
      expect(formatReport(r)).toContain("x  v1.0.0  approved")
    })
    it("with --only, reports one feature's lines and exactly which registry items and primitives it imports", () => {
      mkdirSync(join(project, "src", "features", "csv"), { recursive: true })
      mkdirSync(join(project, "src", "features", "other"), { recursive: true })
      writeFileSync(join(project, "src", "features", "csv", "page.tsx"), 'import { DataView } from "@/registry/blocks/data-view-01"\nimport { Button } from "@/components/ui/button"\nimport { EmptyState } from "@/registry/blocks/feedback-01/empty-state"\nexport const x = 1')
      writeFileSync(join(project, "src", "features", "other", "o.tsx"), 'import { Card } from "@/components/ui/card"')
      const r = buildReport(project, { only: "src/features/csv/" })
      expect(r.feature).toEqual({ path: "src/features/csv", files: 1, lines: 4, items: ["data-view-01", "feedback-01"], primitives: ["button"] })
      expect(formatReport(r)).toContain("registry items it imports: data-view-01, feedback-01")
      expect(buildReport(project).feature).toBeNull()
    })
    describe("what is recorded and what is there", () => {
      const put = (file: string, text = "1\n") => {
        mkdirSync(join(project, file, ".."), { recursive: true })
        writeFileSync(join(project, file), text)
      }
      const entry = (files: string[], version = "1.0.0", status = "approved") => ({ version, status, installedAt: "2026-12-20", files })
      const record = (items: Record<string, unknown>, files?: Record<string, string>) => put("personal-ui.manifest.json", JSON.stringify({ registry: "", items, files }))
      const line = (text: string, start: string) => text.split("\n").filter((l) => l.trim().startsWith(start))

      it("lists an item whose files were deleted apart, and says how many of another are missing", () => {
        record({ gone: entry(["src/a/1.tsx", "src/a/2.tsx"]), partly: entry(["src/b/1.tsx", "src/b/2.tsx"]), whole: entry(["src/c/1.tsx"]) })
        for (const f of ["src/b/1.tsx", "src/c/1.tsx"]) put(f)
        const r = buildReport(project)
        expect(r.items.map((i) => [i.id, i.files, i.missing])).toEqual([["partly", 2, 1], ["whole", 1, 0]])
        expect(r.gone).toEqual(["gone"])
        const text = formatReport(r)
        expect(line(text, "Recorded, but its files are gone:")).toEqual(["  Recorded, but its files are gone: gone"])
        expect(line(text, "gone ")).toEqual([])
        expect(line(text, "partly")).toEqual(["  partly  v1.0.0  approved  2 files (1 of 2 missing)  installed 2026-12-20"])
        expect(line(text, "whole")).toEqual(["  whole  v1.0.0  approved  1 file  installed 2026-12-20"])
      })
      it("an item whose own files are gone is gone, also when a file it shares with others is still there", () => {
        const own = "src/registry/components/table-x/table-x.tsx"
        record({ "table-x": entry([own, "src/hooks/use-mobile.ts"]), sidebar: entry(["src/components/ui/sidebar.tsx", "src/hooks/use-mobile.ts"], "base-nova") })
        put("src/hooks/use-mobile.ts")
        expect(buildReport(project)).toMatchObject({ items: [], gone: ["table-x", "sidebar"] })
        put(own)
        expect(buildReport(project)).toMatchObject({ items: [{ id: "table-x", missing: 0 }], gone: ["sidebar"] })
      })
      it("does not say that nothing is recorded when all of it is gone", () => {
        record({ gone: entry(["src/a.tsx"]) })
        expect(formatReport(buildReport(project))).not.toContain("none recorded")
      })
      it("puts the shadcn primitives on one line, and the theme, which has no files, among the installed items", () => {
        record({ "calm-theme": entry([], "unknown", "setup"), button: entry(["src/components/ui/button.tsx"], "base-nova"), sidebar: entry(["src/components/ui/sidebar.tsx", "src/hooks/use-mobile.ts"], "base-nova"), card: entry(["src/components/ui/card.tsx"], "base-nova") })
        for (const f of ["button", "sidebar"]) put(`src/components/ui/${f}.tsx`)
        const text = formatReport(buildReport(project))
        expect(line(text, "2 shadcn primitives")).toEqual(["  2 shadcn primitives: button, sidebar (1 of 2 missing)"])
        expect(line(text, "Recorded, but")).toEqual(["  Recorded, but its files are gone: card"])
        expect(line(text, "calm-theme")).toEqual(["  calm-theme  version unknown  setup  no files of its own  installed 2026-12-20"])
      })
      it("counts the app's own hooks as the app's, and ours and every recorded file as the registry's", () => {
        for (const f of ["src/hooks/use-mobile.ts", "src/hooks/use-orders.ts", "src/lib/utils.ts", "src/lib/mine.ts", "src/components/theme-provider.tsx", "src/components/came-along.tsx"]) put(f)
        record({ "app-providers": entry(["src/components/theme-provider.tsx"], "1.0.0", "setup") }, { "src/components/came-along.tsx": "0123456789abcdef" })
        const r = buildReport(project)
        expect(r.ownFiles.map((f) => f.file).sort()).toEqual(["src/hooks/use-orders.ts", "src/lib/mine.ts"])
        expect(r.reusedFiles).toBe(4)
      })
    })
    it("handles a project with no manifest", () => {
      expect(formatReport(buildReport(project))).toContain("none recorded")
    })
  })
})

// ---------------------------------------------------------------- component-level discovery
describe("components, primitives and collections", () => {
  const levelItem = (id: string, level: string, over: Record<string, unknown> = {}) =>
    indexItem(id, "approved", { level, purpose: `${id} purpose`, scenarios: [`${id} scenario`], states: ["default"], tags: [id], ...over })
  const ITEMS = [
    levelItem("fancy-table", "composite", { states: ["default", "loading"], tags: ["table"] }),
    levelItem("plain-table", "template", { tags: ["table"] }),
    levelItem("button", "primitive", { tags: ["actions", "button"] }),
    levelItem("slider", "primitive", { customized: true, tags: ["slider"] }),
  ]
  beforeEach(() => {
    mkdirSync(join(registryDir, "docs"), { recursive: true })
    writeFileSync(join(registryDir, "index.json"), JSON.stringify({ version: 2, namespace: "@personal-ui", themeItem: "calm-theme", categories: [{ category: "data", count: 4 }], levels: [{ level: "primitive", count: 2 }, { level: "composite", count: 1 }, { level: "layout", count: 0 }, { level: "template", count: 1 }], items: ITEMS }))
    for (const i of ITEMS) {
      const primitive = i.level === "primitive"
      writeFileSync(join(registryDir, "docs", `${i.id}.json`), JSON.stringify(doc(i.id, { ...i, api: {}, customized: Boolean((i as Record<string, unknown>).customized), install: { command: primitive ? `npx shadcn@latest add ${i.id}` : `npx shadcn@latest add @personal-ui/${i.id}` }, files: [{ path: primitive ? `src/components/ui/${i.id}.tsx` : `src/registry/components/${i.id}/index.ts`, lines: 5 }] })))
    }
    writeFileSync(join(project, "components.json"), JSON.stringify({ tailwind: { css: "src/index.css" }, registries: { "@personal-ui": "http://registry.test/r/{name}.json" } }))
    writeFileSync(join(registryDir, "calm-theme.json"), JSON.stringify(CALM))
    writeFileSync(join(project, "src", "index.css"), OWN_CSS)
  })
  const reg = () => ({ env: { PERSONAL_UI_REGISTRY: registryDir } })

  it("search filters by level and by state, and shows the level", async () => {
    const all = await ui(["search", "table"], reg())
    expect(all.out).toContain("(composite; data")
    const composites = JSON.parse((await ui(["search", "table", "--level", "composite", "--json"], reg())).out)
    expect(composites.hits.map((h: { id: string }) => h.id)).toEqual(["fancy-table"])
    const loading = JSON.parse((await ui(["search", "table", "--state", "loading", "--json"], reg())).out)
    expect(loading.hits.map((h: { id: string }) => h.id)).toEqual(["fancy-table"])
    expect((await ui(["search", "table", "--level", "widget"], reg())).err).toContain("--level must be one of")
  })

  it("prefers a composed item over a primitive that matches equally", () => {
    const hits = search([levelItem("a-primitive", "primitive", { tags: ["table"] }), levelItem("b-composite", "composite", { tags: ["table"] })] as never, "table")
    expect(hits.map((h) => h.item.id)).toEqual(["b-composite", "a-primitive"])
  })

  it("info shows purpose, states and the primitive import path", async () => {
    const r = await ui(["info", "button"], reg())
    expect(r.out).toContain("primitive")
    expect(r.out).toContain("Use for: button scenario")
    expect(r.out).toContain('from "@/components/ui/button"')
    expect(r.out).toContain("npx shadcn@latest add button")
  })

  it("info names an install that works, and the files of ours that come along", () => {
    const info = (id: string, customized: boolean, names: string[], ships: string[]) =>
      formatInfo(doc(id, { level: "primitive", customized, api: {}, dependencies: { npm: [], shadcn: [], requires: [], ships }, install: { command: `npx shadcn add ${names.join(" ")}`, names } }) as never)
    expect(info("tabs", true, ["@personal-ui/tabs"], [])).toContain(" install tabs   (= npx shadcn add @personal-ui/tabs)")
    expect(info("sidebar", false, ["sidebar", "@personal-ui/use-mobile"], ["src/hooks/use-mobile.ts"])).toMatch(/ install sidebar {3}\(= npx shadcn add sidebar @personal-ui\/use-mobile\)[^]*Includes our version of: src\/hooks\/use-mobile\.ts\n/)
    expect(info("sonner", true, ["@personal-ui/app-providers"], [])).toContain(" install app-providers   (= npx shadcn add @personal-ui/app-providers)")
  })

  it("categories reports counts by level", async () => {
    expect((await ui(["categories"], reg())).out).toContain("By level: primitive (2), composite (1)")
  })

  it("builds, writes and checks a collection", async () => {
    const out = join(project, "c.json")
    const created = await ui(["manifest", "create", "fancy-table", "button", "--name", "demo", "--out", out], reg())
    expect(created.code).toBe(0)
    const saved = JSON.parse(readFileSync(out, "utf8"))
    expect(saved).toMatchObject({ schema: "personal-ui/collection@1", name: "demo" })
    expect(saved.items).toEqual([
      { id: "fancy-table", version: "1.2.0", level: "composite", status: "approved", config: {} },
      { id: "button", version: "1.2.0", level: "primitive", status: "approved", config: {} },
    ])
    expect((await ui(["manifest", "check", out], reg())).out).toContain("Valid: 2 items")
    writeFileSync(out, JSON.stringify({ schema: "personal-ui/collection@1", items: [{ id: "nope" }, { id: "button", version: "0.1.0" }] }))
    const bad = await ui(["manifest", "check", out], reg())
    expect(bad.code).toBe(1)
    expect(bad.out).toContain("nope is not in the registry")
    expect(bad.out).toContain("button: collection has v0.1.0")
    expect(() => buildCollection({ items: [] } as never, ["x"])).toThrow('No item called "x"')
    expect(checkCollection({ items: [] } as never, { schema: "other", items: [] }).errors[0]).toContain("schema must be")
  })

  describe("install", () => {
    beforeEach(() => {
      vi.stubGlobal("fetch", async (input: string) => {
        const name = String(input).replace("http://registry.test/r/", "").replace(/\.json$/, "")
        const file = join(registryDir, `${name}.json`)
        return existsSync(file) ? { ok: true, status: 200, json: async () => JSON.parse(readFileSync(file, "utf8")) } : { ok: false, status: 404, json: async () => ({}) }
      })
    })
    afterEach(() => vi.unstubAllGlobals())
    const url = () => ({ env: { PERSONAL_UI_REGISTRY: "http://registry.test/r/" } })
    it("installs a primitive with plain shadcn and records it", async () => {
      const f = fakeShadcn()
      const r = await ui(["install", "button"], { ...url(), runShadcn: f.runShadcn })
      expect(r.err).toBe("")
      expect(f.calls).toEqual([["add", "button", "--overwrite", "-y"]])
      expect(r.out).toContain("Installed button.")
      expect(JSON.parse(readFileSync(join(project, "personal-ui.manifest.json"), "utf8")).items.button.files).toEqual(["src/components/ui/button.tsx"])
    })

    it("refuses to run shadcn add for a customised primitive", async () => {
      const f = fakeShadcn()
      const r = await ui(["install", "slider"], { ...url(), runShadcn: f.runShadcn })
      expect(r.code).toBe(1)
      expect(r.err).toContain("customised primitive")
      expect(f.calls).toEqual([])
    })

    it("installs a saved collection: primitives with shadcn, components through the registry", async () => {
      const file = join(project, "c.json")
      writeFileSync(file, JSON.stringify(buildCollection({ items: ITEMS } as never, ["fancy-table", "button"], { name: "demo" })))
      const f = fakeShadcn()
      const r = await ui(["install", "--manifest", "c.json"], { ...url(), runShadcn: f.runShadcn })
      expect(r.err).toBe("")
      expect(f.calls).toEqual([["add", "button", "@personal-ui/fancy-table", "--overwrite", "-y"]])
      const record = JSON.parse(readFileSync(join(project, "personal-ui.manifest.json"), "utf8"))
      expect(Object.keys(record.items).sort()).toEqual(["button", "fancy-table"])
    })

    it("rejects an invalid collection before installing anything", async () => {
      writeFileSync(join(project, "c.json"), JSON.stringify({ schema: "personal-ui/collection@1", items: [{ id: "ghost" }] }))
      const f = fakeShadcn()
      const r = await ui(["install", "--manifest", "c.json"], { ...url(), runShadcn: f.runShadcn })
      expect(r.code).toBe(1)
      expect(r.err).toContain("ghost is not in the registry")
      expect(f.calls).toEqual([])
    })
  })
})
