import fs from "node:fs"
import path from "node:path"
import ts from "typescript"
import { describe, expect, it } from "vitest"

import { brokenOnInstall, itemOf, moduleUses } from "../../scripts/import-rules.ts"

// What an app receives, checked without a network. `npm run test:install` repeats it with real installs.
type RegistryItem = { name: string; type: string; dependencies?: string[]; files?: { path: string }[]; registryDependencies?: string[]; css?: Record<string, Record<string, unknown>> }
const read = (file: string) => fs.readFileSync(file, "utf8")
const registry = JSON.parse(read("registry.json")) as { items: RegistryItem[] }
const items = new Map(registry.items.map((i) => [i.name, i]))
const sources = (item: RegistryItem) => (item.files ?? []).map((f) => f.path).filter((f) => /\.tsx?$/.test(f))

/** Every module a file names, and whether it does so in a plain `import` statement. */
function modules(file: string) {
  const found: { spec: string; plainImport: boolean }[] = []
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) found.push({ spec: node.moduleSpecifier.text, plainImport: true })
    else if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) found.push({ spec: node.moduleSpecifier.text, plainImport: false })
    else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) found.push({ spec: node.argument.literal.text, plainImport: false })
    else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && ts.isStringLiteral(node.arguments[0])) found.push({ spec: node.arguments[0].text, plainImport: false })
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS))
  return found
}

/** The item, and everything of ours that shadcn installs with it. */
function closure(name: string, seen = new Set<string>()): Set<string> {
  if (seen.has(name)) return seen
  seen.add(name)
  for (const dep of items.get(name)?.registryDependencies ?? []) if (dep.startsWith("@personal-ui/")) closure(dep.replace("@personal-ui/", ""), seen)
  return seen
}

describe("the files an app receives", () => {
  it("name another item by its alias only in an import: the shadcn CLI breaks that path in a re-export", () => {
    const broken = registry.items.flatMap((item) => sources(item).flatMap((file) => modules(file).filter((m) => !m.plainImport && m.spec.startsWith("@/registry/")).map((m) => `${file}: ${m.spec}`)))
    expect(broken).toEqual([])
  })

  it("arrive with every file they import, also through a relative path", () => {
    const missing: string[] = []
    for (const item of registry.items) {
      const arrives = new Set([...closure(item.name)].flatMap((name) => sources(items.get(name)!)))
      for (const file of sources(item).filter((f) => f.startsWith("src/registry/"))) {
        for (const { spec } of modules(file)) {
          const target = spec.startsWith("@/registry/") ? spec.replace("@/", "src/") : spec.startsWith(".") ? path.posix.join(path.posix.dirname(file), spec) : null
          if (target && ![".ts", ".tsx", "/index.ts"].some((end) => arrives.has(target + end))) missing.push(`${item.name}: ${file} needs ${spec}`)
        }
      }
    }
    expect(missing).toEqual([])
  })
})

describe("our own shared files", () => {
  const owners = registry.items.filter((i) => i.type === "registry:ui" || i.type === "registry:hook")

  it("are each delivered by one item, and no file by two", () => {
    const files = registry.items.flatMap((i) => (i.files ?? []).map((f) => f.path))
    expect(files.filter((f, n) => files.indexOf(f) !== n)).toEqual([])
    expect(owners.map((i) => i.name)).toEqual(["button", "checkbox", "command", "input", "input-group", "radio-group", "scroll-area", "select", "slider", "switch", "tabs", "textarea", "toggle", "use-element-width", "use-mobile", "use-modal-guard"])
    expect(items.get("app-providers")?.files?.map((f) => f.path)).toContain("src/components/ui/sonner.tsx")
    expect(files.filter((f) => f.startsWith("src/hooks/")).sort()).toEqual(fs.readdirSync("src/hooks").map((f) => `src/hooks/${f}`).sort())
  })

  it("arrive as they are here, in public/r too", () => {
    for (const { name, files } of owners) {
      expect(files, name).toHaveLength(1)
      const built = `public/r/${name}.json` // Not tracked: there only after a registry build.
      if (fs.existsSync(built)) expect((JSON.parse(read(built)) as { files: { content: string }[] }).files[0].content, name).toBe(read(files![0].path))
    }
  })

  it("come with every item that uses them, also through a primitive such as sidebar", () => {
    const missing: string[] = []
    /** Follows primitives and hooks the way an app's imports do. */
    const needs = (file: string, seen = new Set<string>()): Set<string> => {
      for (const { spec } of modules(file)) {
        const target = [".ts", ".tsx"].map((end) => spec.replace("@/", "src/") + end).find((f) => /^src\/(hooks|components\/ui)\//.test(f) && fs.existsSync(f))
        if (target && !seen.has(target)) needs(target, seen.add(target))
      }
      return seen
    }
    const ownerOf = new Map(registry.items.flatMap((i) => (i.files ?? []).map((f) => [f.path, i.name] as const)))
    for (const item of registry.items) {
      const arrives = closure(item.name)
      for (const file of sources(item).filter((f) => f.startsWith("src/"))) for (const need of needs(file)) if (ownerOf.has(need) && !arrives.has(ownerOf.get(need)!)) missing.push(`${item.name}: ${need}`)
    }
    expect(missing).toEqual([])
    for (const id of ["site-header", "sidebar-07", "data-table"]) expect([...closure(id)], id).toContain("use-mobile")
  })

  it("bring what they import, and never the theme: a primitive leaves the app's stylesheet alone", () => {
    for (const { name } of owners) expect([...closure(name)], name).not.toContain("calm-theme")
    expect(items.get("command")?.registryDependencies).toEqual(expect.arrayContaining(["dialog", "@personal-ui/input-group"]))
    expect(items.get("command")?.dependencies?.some((d) => d.startsWith("cmdk@"))).toBe(true)
  })

  it("depend on shadcn's file of the same name where shadcn's own items bring it to the same path: so ours is written last", () => {
    for (const id of ["use-mobile", "button", "input", "textarea", "toggle"]) expect(items.get(id)?.registryDependencies, id).toEqual([id])
  })

  it("never ask for shadcn's input-group, nor for what brings it: it needs button, so it would be written after ours", () => {
    const asking = registry.items.filter((i) => i.registryDependencies?.some((name) => ["input-group", "command", "combobox"].includes(name)))
    expect(asking.map((i) => i.name)).toEqual([])
  })

  it("bring our button with whatever brings shadcn's: an item that uses it, also through a primitive", () => {
    for (const id of ["command", "confirm-dialog", "data-table", "sidebar-07", "command-palette", "app-toolbar"]) expect([...closure(id)], id).toContain("button")
    for (const id of ["data-table"]) expect([...closure(id)], id).toContain("checkbox")
    for (const [id, own] of [["filter-bar", "toggle"], ["filter-bar", "input"], ["segmented-control", "toggle"], ["path-input", "input"]]) expect([...closure(id)], id).toContain(own)
  })
})

describe("the registry build's rule for naming another item", () => {
  const file = "src/registry/blocks/sample-01/index.ts"
  const problems = (text: string) => moduleUses(file, text).map((use) => brokenOnInstall(file, use)).filter(Boolean)

  it("refuses every form the shadcn CLI breaks, and says what to write instead", () => {
    const part = "@/registry/components/part/part"
    for (const text of [`export * from "${part}"`, `export type { Part } from "${part}"`, `export { Part as Piece } from "${part}"`, `const lazy = () => import("${part}")`, `type Part = import("${part}").Part`]) {
      expect(problems(text), text).toHaveLength(1)
      expect(problems(text)[0]).toContain('use the relative path "../../components/part/part"')
    }
    expect(problems('import { Part } from "@/registry/components/part"')[0]).toContain("must name a file")
  })

  it("accepts imports by file, relative paths and everything that is not an item", () => {
    expect(problems(`
      import { Part } from "@/registry/components/part/part"
      import type { Piece } from "@/registry/components/part/part-types"
      import { Button } from "@/components/ui/button"
      export * from "../../components/part/part"
      export * from "./sample"
      export { cn } from "@/lib/utils"
    `)).toEqual([])
  })

  it("knows the item behind a path, so that it is installed along", () => {
    expect(itemOf(file, "@/registry/components/part/part")).toBe("part")
    expect(itemOf(file, "../../components/part/part")).toBe("part")
    expect(itemOf(file, "../../layouts/frame-01")).toBe("frame-01")
    expect(itemOf(file, "./sample")).toBe("sample-01")
    expect(itemOf(file, "@/components/ui/button")).toBeNull()
    expect(itemOf(file, "react")).toBeNull()
  })
})

describe("color-scheme", () => {
  /** What a stylesheet says for light and for dark, in whichever selector it says it. */
  const schemes = (css: string) => [...css.matchAll(/([^{}\n]+)\{[^{}]*?color-scheme:\s*(\w+)/g)].map((m) => `${m[1].trim().replace(/^:where\((.+)\)$/, "$1")} ${m[2]}`)

  it("comes with the theme, so native controls and scrollbars are dark in dark mode, as in the catalog", () => {
    expect(schemes(read("src/index.css"))).toEqual([":root light", ".dark dark"])
    expect(items.get("calm-theme")?.css?.["@layer base"]).toEqual({ ":where(:root)": { "color-scheme": "light" }, ":where(.dark)": { "color-scheme": "dark" } })
  })

  it("never sits in the app's own :root or .dark: every item brings the theme along, and shadcn would replace the app's value there", () => {
    for (const selector of [":root", ".dark", "html"]) expect(items.get("calm-theme")?.css, selector).not.toHaveProperty([selector])
  })

  it("is in the starter too", () => {
    expect(schemes(read("starters/electron/src/index.css"))).toEqual([":root light", ".dark dark"])
  })
})

describe("the shadcn version", () => {
  const locked = (JSON.parse(read("package-lock.json")) as { packages: Record<string, { version: string }> }).packages["node_modules/shadcn"].version

  it("is the locked one in the CLI, in this repository and in the starter", async () => {
    const cli = (await import("../../scripts/ui.mjs")) as unknown as { SHADCN?: string }
    expect(cli.SHADCN).toBe(`shadcn@${locked}`)
    expect(read("starters/electron/scripts/ui.mjs")).toContain(`"shadcn@${locked}"`)
    expect(read("starters/electron/pnpm-lock.yaml")).toMatch(new RegExp(`^ {2}shadcn@${locked.replaceAll(".", "\\.")}:$`, "m"))
    // The version these files were taken from and last tested with.
    expect(read("licenses/THIRD_PARTY.md")).toContain(`| CLI version | shadcn ${locked} |`)
  })

  it("is the only one that commands name: in the CLI, the registry, the catalog and the guides", () => {
    const files = [
      "scripts/ui.mjs", "scripts/build-registry.ts", "src/catalog/registry-index.generated.json", "src/catalog/app/ItemPage.tsx", "src/catalog/app/OverviewPage.tsx",
      "README.md", "AGENTS.md", "docs/ai-integration.md", "docs/contributing.md", "docs/design/system.md",
      "starters/electron/README.md", "starters/electron/AGENTS.md", "starters/electron/docs/agent-workflow.md", "starters/electron/scripts/ui.mjs",
    ]
    const other = files.flatMap((file) => [...read(file).matchAll(/\bshadcn@([\w.^~-]*\w)/g)].filter((m) => m[1] !== locked).map((m) => `${file}: ${m[0]}`))
    expect(other).toEqual([])
  })

  it("is pinned knowingly: the guides say that it does not pin what upstream serves", () => {
    for (const file of ["docs/ai-integration.md", "docs/contributing.md"]) expect(read(file).replace(/\s+/g, " "), file).toMatch(/does not pin (?:the )?(?:content of )?shadcn's own (?:components|primitives)/)
  })
})

describe("the recharts version", () => {
  // What shadcn's own `chart` asks for, at https://ui.shadcn.com/r/styles/base-nova/chart.json. It wins in an app, and nothing
  // offline can tell when shadcn changes it: look there before you change this.
  const PINNED_BY_SHADCN = "3.8.0"

  it("is one: the one shadcn's chart pins is declared by our items, and locked and installed here", () => {
    const declared = registry.items.flatMap((i) => (i.dependencies ?? []).filter((d) => /^recharts(@|$)/.test(d)).map((d) => [i.name, d]))
    expect(declared).toEqual(["chart-area-interactive", "data-chart"].map((name) => [name, `recharts@${PINNED_BY_SHADCN}`]))
    const lock = JSON.parse(read("package-lock.json")) as { packages: Record<string, { version?: string; dependencies?: Record<string, string> }> }
    expect((JSON.parse(read("package.json")) as { dependencies: Record<string, string> }).dependencies.recharts).toBe(PINNED_BY_SHADCN)
    expect(lock.packages[""].dependencies?.recharts).toBe(PINNED_BY_SHADCN)
    expect(lock.packages["node_modules/recharts"].version).toBe(PINNED_BY_SHADCN)
    expect((JSON.parse(read("node_modules/recharts/package.json")) as { version: string }).version).toBe(PINNED_BY_SHADCN)
  })
})
