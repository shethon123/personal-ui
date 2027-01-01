/**
 * What `install` may and may not do to an app. These tests look at the app's bytes, not at the calls. The stand-in for shadcn writes
 * into the staging folder what the real 4.24.1 was measured to write there; tests/install does the same with the real one.
 */
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { checkArgs, isFreshTheme, newerChanges, run, sameSource } from "../../scripts/ui.mjs"

const fixture = (name: string) => fs.readFileSync(path.join(import.meta.dirname, "fixtures", name), "utf8")
/** Both exactly as `shadcn init -t vite` writes them. */
const FRESH_CSS = fixture("template-index.css")
const TEMPLATE_PROVIDER = fixture("template-theme-provider.txt")
const TEMPLATE_BUTTON = fixture("template-button.txt")
type Vars = Record<string, string>
const CALM = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "../../registry.json"), "utf8")).items.find((i: { name: string }) => i.name === "calm-theme") as { cssVars: { theme: Vars; light: Vars; dark: Vars } }
const TOKENS = [...new Set([...Object.keys(CALM.cssVars.light), ...Object.keys(CALM.cssVars.dark)])].map((t) => `--${t}`)

// ---------------------------------------------------------------- the registry
type Item = { files: Vars; deps?: string[]; level?: string; status?: string; requires?: string[]; setup?: boolean; customized?: boolean; names?: unknown; version?: string; changes?: unknown; shadcn?: string[]; ships?: string[] }
const ONE = "src/registry/components/one/one.tsx"
const TWO = "src/registry/components/two/two.tsx"
const BUTTON = "src/components/ui/button.tsx"
const TABS = "src/components/ui/tabs.tsx"
const SONNER = "src/components/ui/sonner.tsx"
const HOOK = "src/hooks/use-mobile.ts"
const PROVIDER = "src/components/theme-provider.tsx"
const MANIFEST = "personal-ui.manifest.json"
const LOCK = ".personal-ui-install.lock"
const ONE_TEXT = 'import * as React from "react"\n\nexport const one = 1\n'
const ITEMS: Record<string, Item> = {
  one: { files: { [ONE]: ONE_TEXT } },
  two: { files: { [TWO]: "two\n", [BUTTON]: "button\n" }, deps: ["pkg-two"] },
  three: { files: { "src/registry/components/three/three.tsx": "three\n" }, requires: ["one"] },
  draft: { files: { "src/registry/components/draft/draft.tsx": "draft\n" }, status: "experimental" },
  card: { files: { "src/components/ui/card.tsx": "card\n" }, level: "primitive" },
  button: { files: { [BUTTON]: "button\n" }, level: "primitive" },
  slider: { files: { "src/components/ui/slider.tsx": "slider\n" }, level: "primitive", customized: true },
  tabs: { files: { [TABS]: "our tabs\n" }, level: "primitive", customized: true, names: ["@personal-ui/tabs"] },
  sidebar: { files: { "src/components/ui/sidebar.tsx": "sidebar\n", [HOOK]: "our hook\n" }, level: "primitive", names: ["sidebar", "@personal-ui/use-mobile"] },
  sheet: { files: { "src/components/ui/sheet.tsx": "sheet\n", [HOOK]: "our hook\n" }, level: "primitive", names: ["sheet", "@personal-ui/use-mobile"] },
  sonner: { files: { [SONNER]: "our sonner\n" }, level: "primitive", customized: true, names: ["@personal-ui/app-providers"] },
  "flag-name": { files: {}, level: "primitive", names: ["card", "--cwd"] },
  "path-name": { files: {}, level: "primitive", names: ["../x"] },
  "other-name": { files: {}, level: "primitive", names: ["@other/card"] },
  "no-name": { files: {}, level: "primitive", names: [] },
  "text-name": { files: {}, level: "primitive", names: "card" },
  ranged: { files: { "src/registry/components/ranged/ranged.tsx": "ranged\n" }, deps: ["@scope/pkg@^1.2.0"] },
  secret: { files: { ".env": "KEY=theirs\n" } },
  sneaky: { files: { "src/registry/components/sneaky/a.tsx": "a\n" }, requires: ["../../x"] },
  "calm-theme": { files: {}, setup: true },
  "app-providers": { files: { [PROVIDER]: "our provider\n", [SONNER]: "our sonner\n" }, deps: ["pkg-toast"], setup: true },
}
const REGISTRY = "http://registry.test/r/"
/** What the registry at any address answers for a name, or undefined for 404. */
function answer(name: string): unknown {
  if (name === "calm-theme") return { ...CALM, meta: { version: "2.0.0" } }
  if (name === "app-providers") return { name, meta: { version: "1.0.0" }, files: Object.keys(ITEMS[name].files).map((f) => ({ path: f, target: f })) }
  if (name === "index") {
    const items = Object.entries(ITEMS).filter(([, i]) => !i.setup).map(([id, i]) => ({ id, title: id, category: "data", status: i.status ?? "approved", version: i.version ?? "1.0.0", summary: id, tags: [], keywords: [], platforms: ["web"], states: i.level ? [] : ["loading"], exports: [], level: i.level ?? "composite" }))
    return { version: 2, namespace: "@personal-ui", themeItem: "calm-theme", categories: [{ category: "data", count: items.length }], levels: [], items }
  }
  const id = name.replace(/^docs\//, "")
  if (id === name || !Object.hasOwn(ITEMS, id) || ITEMS[id].setup) return undefined
  const i = ITEMS[id]
  return { id, title: id, level: i.level ?? "composite", customized: i.customized, version: i.version ?? "1.0.0", changes: i.changes, status: i.status ?? "approved", summary: id, platforms: ["web"], exports: [], api: {}, example: null, previews: [], files: Object.keys(i.files).map((p) => ({ path: p, lines: 1 })), dependencies: { npm: i.deps ?? [], shadcn: i.shadcn ?? [], requires: i.requires ?? [], ships: i.ships ?? [] }, install: { command: "", names: i.names } }
}
let fetched: string[]
const serve = (respond: (url: string) => Response | undefined = () => undefined) =>
  vi.stubGlobal("fetch", async (input: string | URL) => {
    const url = String(input)
    fetched.push(url)
    const own = respond(url)
    if (own) return own
    const json = answer(url.replace(/^https?:\/\/[^/]+\/r\//, "").replace(/\.json$/, ""))
    return json ? Response.json(json) : new Response("not found", { status: 404 })
  })

// ---------------------------------------------------------------- the app
let app: string
const at = (file: string) => path.join(app, file)
function put(file: string, content: string | Buffer, dir = app) {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
  fs.writeFileSync(path.join(dir, file), content)
}
const get = (file: string) => fs.readFileSync(at(file), "utf8")
const json = (file: string) => JSON.parse(get(file))
/** Everything in the app except node_modules: files with their mode and bytes, links and folders too. */
const tree = () =>
  Object.fromEntries(
    fs.readdirSync(app, { withFileTypes: true, recursive: true }).map((e) => {
      const p = path.join(e.parentPath, e.name)
      return [path.relative(app, p), e.isSymbolicLink() ? `link ${fs.readlinkSync(p)}` : e.isDirectory() ? "folder" : `${fs.statSync(p).mode.toString(8)} ${fs.readFileSync(p, "base64")}`] as const
    }).filter(([f]) => !/^node_modules(\/|$)/.test(f)),
  )
type Tree = ReturnType<typeof tree>
/** Paths that differ. A file that appears brings its folders along, so those are left out unless asked for. */
const changes = (a: Tree, b: Tree = tree()) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((f) => a[f] !== b[f]).sort()
const changedFiles = (a: Tree, b: Tree = tree()) => changes(a, b).filter((f) => (a[f] ?? b[f]) !== "folder")

// ---------------------------------------------------------------- shadcn and the package manager
/** `--name: value` in the plain, top-level rule `selector`: add what is missing, replace what is there only when told to. */
function setVars(css: string, selector: string, vars: Vars, replace: boolean) {
  const start = css.startsWith(`${selector} {`) ? 0 : css.indexOf(`\n${selector} {`) + 1
  if (start === 0 && !css.startsWith(`${selector} {`)) return `${css}\n${selector} {\n${Object.entries(vars).map(([n, v]) => `    --${n}: ${v};\n`).join("")}}\n`
  const end = css.indexOf("\n}", start)
  let rule = css.slice(start, end)
  for (const [n, v] of Object.entries(vars)) {
    const there = new RegExp(`(\\s--${n}:\\s*)[^;]+;`)
    if (!there.test(rule)) rule += `\n    --${n}: ${v};`
    else if (replace) rule = rule.replace(there, `$1${v};`)
  }
  return css.slice(0, start) + rule + css.slice(end)
}
/** The theme as shadcn applies it. Named, it replaces the colours; as a dependency it only adds. Density and color-scheme it always replaces. */
function applyTheme(css: string, named: boolean) {
  let out = setVars(css, "@theme inline", CALM.cssVars.theme, named)
  out = setVars(setVars(out, ":root", CALM.cssVars.light, named), ".dark", CALM.cssVars.dark, named)
  for (const [selector, declaration] of [[":where(:root)", "color-scheme: light;"], [":where(.dark)", "color-scheme: dark;"], ['html[data-density="comfortable"]', "--spacing: 0.25rem;"], ['html[data-density="compact"]', "--spacing: 0.21875rem;"]]) {
    const [prop] = declaration.split(":")
    const i = out.indexOf(`${selector} {`)
    if (i < 0) out += `\n${prop === "--spacing" ? `${selector} { ${declaration} }` : `@layer base { ${selector} { ${declaration} } }`}\n`
    else out = out.slice(0, i) + out.slice(i).replace(new RegExp(`${prop}:[^;]+;`), declaration)
  }
  return out
}
/** Writes into the staging folder, and records the package command the way the stand-in for npm does. */
function fakeShadcn(args: string[], dir: string) {
  const names = args.slice(1).filter((a) => !a.startsWith("-"))
  const ids = names.map((n) => n.replace("@personal-ui/", ""))
  for (const id of ids) for (const [f, text] of Object.entries(ITEMS[id]?.files ?? {})) put(f, f === HOOK ? "shadcn's hook\n" : text, dir)
  // shadcn's sidebar brings shadcn's hook. Our item depends on that one, so the real CLI writes ours after it, in any order of names.
  if (ids.includes("use-mobile")) put(HOOK, "our hook\n", dir)
  const css = path.join(dir, "src/index.css")
  const usesTheme = names.some((n) => n.startsWith("@personal-ui/") && ITEMS[n.slice(13)] && ITEMS[n.slice(13)].level !== "primitive")
  if (usesTheme && !fs.existsSync(css)) return { status: 1, output: `ENOENT: no such file or directory, open '${css}'`, commands: [] }
  if (usesTheme) fs.writeFileSync(css, applyTheme(fs.readFileSync(css, "utf8"), ids.includes("calm-theme")))
  const deps = [...new Set(ids.flatMap((id) => ITEMS[id]?.deps ?? []))]
  return { status: 0, output: "✔ Done\n", commands: deps.length ? [["npm", "install", "--", ...deps]] : [] }
}
function fakePackages(command: string[], cwd: string) {
  const pkg = JSON.parse(fs.readFileSync(path.join(cwd, "package.json"), "utf8"))
  for (const spec of command.slice(command.indexOf("--") + 1)) {
    const [, name, range = "^1.0.0"] = /^(@?[^@]+)(?:@(.+))?$/.exec(spec) ?? []
    pkg.dependencies[name] = range
    put(`node_modules/${name}/package.json`, JSON.stringify({ name, version: range.slice(1) }), cwd)
  }
  fs.writeFileSync(path.join(cwd, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`)
  fs.writeFileSync(path.join(cwd, "package-lock.json"), `${JSON.stringify({ lockfileVersion: 3, packages: pkg.dependencies }, null, 2)}\n`)
  return { status: 0, output: "added 1 package" }
}

type Io = NonNullable<Parameters<typeof run>[1]>
let staged: { args: string[]; registry: unknown }[]
let packaged: string[][]
/** Run the CLI. `packages` runs in the middle of the install: after the comparison, before the first file is written. */
async function ui(argv: string[], { packages, ...over }: Partial<Io> & { packages?: () => void | { status: number; output: string } } = {}) {
  let text = ""
  const code = await run(argv, {
    out: (s) => (text += `${s}\n`),
    err: (s) => (text += `${s}\n`),
    cwd: app,
    env: { PERSONAL_UI_REGISTRY: REGISTRY },
    today: () => "2026-12-27",
    runShadcn: async (args, dir) => {
      staged.push({ args, registry: JSON.parse(fs.readFileSync(path.join(dir, "components.json"), "utf8")).registries?.["@personal-ui"] })
      await new Promise((done) => setTimeout(done, 1)) // like the real one, it gives another install time to start
      return fakeShadcn(args, dir)
    },
    runPackages: (command, cwd) => {
      packaged.push(command)
      const result = fakePackages(command, cwd)
      return packages?.() ?? result
    },
    ...over,
  })
  return { code, text }
}
/** Run it, and expect a refusal that left the app exactly as it was. Every text must be in the message. */
async function refused(argv: string[], ...texts: string[]) {
  const before = tree()
  const r = await ui(argv)
  expect(r.code, r.text).toBe(1)
  for (const t of texts) expect(r.text).toContain(t)
  expect(changes(before)).toEqual([])
  expect(packaged).toEqual([])
  return r.text
}
async function installs(argv: string[], over?: Parameters<typeof ui>[1]) {
  const r = await ui(argv, over)
  expect(r.code, r.text).toBe(0)
  return r.text
}

let temp: string
beforeEach(() => {
  temp = fs.mkdtempSync(path.join(os.tmpdir(), "ui-safety-"))
  app = path.join(temp, "app")
  ;[fetched, staged, packaged] = [[], [], []]
  put("components.json", `${JSON.stringify({ rsc: false, tailwind: { css: "src/index.css" }, registries: {} }, null, 2)}\n`)
  put("package.json", `${JSON.stringify({ name: "app", scripts: {}, dependencies: {} }, null, 2)}\n`)
  put("package-lock.json", "{}\n")
  put("src/index.css", FRESH_CSS)
  put("src/mine.ts", "mine\n")
  serve()
})
afterEach(() => {
  vi.unstubAllGlobals()
  fs.rmSync(temp, { recursive: true, force: true })
})

// ================================================================ arguments
describe("arguments are checked before anything is read", () => {
  it.each<[string, string[], string[]]>([
    ["an unknown flag", ["one", "--force"], ["--force"]],
    ["a mistyped --dry-run", ["one", "--dryrun"], ["--dryrun", "Did you mean --dry-run?"]],
    ["another mistyped --dry-run", ["one", "--dry-rum"], ["--dry-rum", "Did you mean --dry-run?"]],
    ["a mistyped --overwrite", ["one", "--overwite"], ["Did you mean --overwrite?"]],
    ["a single dash", ["one", "-dry-run"], ["-dry-run"]],
    ["a short flag", ["one", "-f"], ["-f"]],
    ["a value on a switch", ["one", "--dry-run=false"], ["--dry-run"]],
    ["a flag of another command", ["one", "--limit", "3"], ["--limit"]],
    ["a value flag without its value", ["one", "--registry"], ["--registry"]],
    ["a value flag with an empty value", ["one", "--registry="], ["--registry"]],
    ["a value flag followed by a flag", ["one", "--manifest", "--dry-run"], ["--manifest"]],
    ["a repeated value flag", ["one", "--registry", "http://a/r", "--registry", "http://b/r"], ["--registry"]],
    ["a repeated switch", ["one", "--dry-run", "--dry-run"], ["--dry-run"]],
    ["a flag called like a property of every object", ["one", "--constructor"], ["--constructor"]],
    ["several mistakes, all named", ["one", "--dryrun", "-x", "--level", "layout"], ["--dryrun", "-x", "--level"]],
  ])("install refuses %s", async (_name, argv, texts) => {
    await refused(["install", ...argv], ...texts, "Nothing was changed.")
    expect(fetched).toEqual([])
  })
  it("the last thing it says is that nothing was changed", async () => {
    expect((await refused(["install", "one", "--dryrun"])).trimEnd()).toMatch(/Nothing was changed\.$/)
  })
  it.each([
    ["categories", "data"],
    ["report", "src"],
    ["info", "one", "two"],
    ["patterns", "one", "two"],
    ["info", "one", "--dry-run"],
    ["search", "table", "--overwrite"],
    ["search", "table", "--json=yes"],
  ])("%s %s %s is refused too", async (...argv) => {
    await refused(argv.filter((a) => typeof a === "string"))
    expect(fetched).toEqual([])
  })
  it("accepts every documented form", () => {
    for (const line of [
      "install one two --dry-run --overwrite --skip-theme --include-experimental --verbose --registry http://h/r --cwd . --stats",
      "install --manifest=c.json",
      "--registry http://h/r search table --level composite --category data --state loading --platform web --limit 3 --json",
      "info one --full --no-example --json",
      "patterns one --no-example",
      "patterns --json",
      "categories --json",
      "manifest create one two --name x --out c.json",
      "manifest check c.json",
      "report --only src/features --json",
    ])
      expect(checkArgs(line.split(" ")), line).toEqual([])
  })
  it("prints help for -h, and drops the -- that pnpm passes on", async () => {
    const before = tree()
    expect(await installs(["-h"])).toContain("find and install")
    expect(await installs(["install", "one", "-h"])).toContain("find and install")
    expect(await installs(["--", "install", "one", "--dry-run"])).toContain("Nothing was changed.")
    expect(changes(before)).toEqual([])
  })
})

describe("search filters", () => {
  it.each([
    ["--platform", "desktop", "web"],
    ["--state", "loadin", "loading"],
    ["--category", "dta", "data"],
    ["--level", "widget", "composite"],
    ["--limit", "0", "1"],
    ["--limit", "-1", "--limit"],
    ["--limit", "2.5", "whole"],
    ["--limit", "many", "whole"],
  ])("%s %s is refused, with the values that exist", async (flag, value, known) => {
    await refused(["search", "one", flag, value], flag, known)
  })
  it("a valid value that matches nothing is an ordinary empty result", async () => {
    expect(await installs(["search", "card", "--state", "loading"])).toContain("No approved items match")
  })
})

// ================================================================ refusals
describe("the whole request is checked before the first change", () => {
  it("lists every wrong id at once, also behind valid ones", async () => {
    await refused(["install", "app-providers", "one", "card", "onne", "draft", "slider"], '"onne"', "draft is experimental", "slider")
    expect(staged).toEqual([])
  })
  it.each(["constructor", "__proto__", "toString", "../x", "a/b", "@personal-ui/one", "One", "one.json", "http://h/one.json", " "])("refuses the id %j", async (id) => {
    await refused(["install", "one", id])
    expect(staged).toEqual([])
    for (const url of fetched) expect(url).toMatch(/^http:\/\/registry\.test\/r\/(docs\/)?[a-z0-9-]+\.json$/)
  })
  it("refuses an unsafe id in a collection, and one that the registry itself asks for", async () => {
    put("c.json", JSON.stringify({ schema: "personal-ui/collection@1", items: [{ id: "one" }, { id: "../x" }] }))
    await refused(["install", "--manifest", "c.json"], "../x")
    await refused(["install", "sneaky"], "../../x")
    expect(fetched.filter((u) => u.includes(".."))).toEqual([])
    expect(staged).toEqual([])
  })
})

describe("primitives that come with files of ours", () => {
  const names = () => staged.map((s) => s.args.slice(1, -2))
  it("a customised one is installed through the registry, and leaves the stylesheet alone", async () => {
    const before = tree()
    await installs(["install", "tabs"])
    expect(names()).toEqual([["@personal-ui/tabs"]])
    expect(get(TABS)).toBe("our tabs\n")
    expect(json(MANIFEST).items.tabs.files).toEqual([TABS])
    expect(changedFiles(before)).toEqual([MANIFEST, "components.json", TABS].sort())
  })
  it("shadcn gets every name once, and our file is the one that arrives", async () => {
    await installs(["install", "sidebar", "sheet", "card"])
    expect(names()).toEqual([["sidebar", "@personal-ui/use-mobile", "sheet", "card"]])
    expect(get(HOOK)).toBe("our hook\n")
    expect(json(MANIFEST).items.sidebar.files).toContain(HOOK)
  })
  it("one without an item of its own is refused, with what to install instead", async () => {
    await refused(["install", "card", "sonner"], "sonner is a customised primitive", "app-providers")
    expect(staged).toEqual([])
  })
  it("a registry from before the names: a plain one installs as it did, a customised one is refused", async () => {
    await refused(["install", "slider"], "slider is a customised primitive", "install an item that uses it")
    expect(staged).toEqual([])
    await installs(["install", "card"])
    expect(names()).toEqual([["card"]])
  })
  it.each(["flag-name", "path-name", "other-name", "no-name", "text-name"])("a damaged list of names is refused before shadcn runs: %s", async (id) => {
    await refused(["install", "card", id], id, "damaged")
    expect(staged).toEqual([])
  })
  it("the app's own copy of such a file is a conflict: kept, and named by the dry run", async () => {
    put(HOOK, "shadcn's hook\n")
    const before = tree()
    expect(await installs(["install", "sidebar", "--dry-run"])).toContain(`in conflict: ${HOOK}`)
    expect(changes(before)).toEqual([])
    await refused(["install", "sidebar"], "Nothing was installed.", HOOK)
  })
})

describe("files somebody edited", () => {
  const edited = () => put(BUTTON, "my button\n")
  it.each<[string, string[]]>([
    ["in a later item", ["one", "two"]],
    ["in a primitive after a free one", ["card", "button"]],
    ["in an item beside a primitive", ["card", "two"]],
    ["beside setup items", ["app-providers", "two"]],
  ])("stop the install when the conflict is %s", async (_name, ids) => {
    edited()
    await refused(["install", ...ids], "Nothing was installed.", BUTTON, `install ${ids.join(" ")} --overwrite`)
  })
  it("are all named, and the command to re-run keeps the other flags", async () => {
    edited()
    put(ONE, "mine\n")
    await refused(["install", "one", "draft", "two", "--include-experimental", "--skip-theme"], BUTTON, ONE, "--overwrite", "--include-experimental", "--skip-theme")
  })
  it("are replaced with --overwrite, and nothing else is", async () => {
    edited()
    put("src/registry/components/one/notes.ts", "mine\n")
    const before = tree()
    expect(await installs(["install", "two", "--overwrite", "--skip-theme"])).toMatch(/1 files? created, 1 replaced/)
    expect(get(BUTTON)).toBe("button\n")
    expect(changedFiles(before)).toEqual([MANIFEST, "components.json", "package-lock.json", "package.json", BUTTON, TWO].sort())
  })
  it("the provider of the shadcn template is replaced freely, an edited one is not", async () => {
    put(PROVIDER, TEMPLATE_PROVIDER.replace('"theme"', '"my-theme"'))
    await refused(["install", "app-providers"], PROVIDER)
    put(PROVIDER, TEMPLATE_PROVIDER.replaceAll("\n", "\r\n"))
    await installs(["install", "app-providers"])
    expect(get(PROVIDER)).toBe("our provider\n")
  })
  it.each<[string, (text: string) => string]>([
    ['a "use client" line', (t) => `"use client"\n\n${t}`],
    ["CRLF line endings", (t) => t.replaceAll("\n", "\r\n")],
    ["no final newline", (t) => t.trim()],
    ["all of these", (t) => `'use client';\r\n${t.trim().replaceAll("\n", "\r\n")}\r\n\r\n`],
  ])("%s is not an edit, and is not written over, even with --overwrite", async (_name, noise) => {
    await installs(["install", "two"]) // so that the theme and components.json are done
    put(ONE, noise(ONE_TEXT))
    const mine = get(ONE)
    expect(await installs(["install", "one"])).toContain("No files changed")
    await installs(["install", "one", "--overwrite"])
    expect(get(ONE)).toBe(mine)
  })
  it.each([
    ["from the cn package", TEMPLATE_BUTTON],
    ["from lib/utils", TEMPLATE_BUTTON.replace('from "cn"', 'from "@/lib/utils"')],
  ])("the button of shadcn init (%s) is replaced freely, an edited one is not", async (_name, template) => {
    put(BUTTON, template)
    const plan = await installs(["install", "two", "--dry-run"])
    expect(plan).toContain(`overwritten: ${BUTTON}`)
    await installs(["install", "two"])
    expect(get(BUTTON)).toBe("button\n")
    put(BUTTON, template.replace("h-8", "h-9"))
    packaged = []
    await refused(["install", "two"], BUTTON)
  })
  it("one character is an edit, and so is the directive where server components are on", async () => {
    put(ONE, `"use client"\n\n${ONE_TEXT.replace("1", "2")}`)
    await refused(["install", "one"], ONE)
    put(ONE, `"use client"\n\n${ONE_TEXT}`)
    put("components.json", JSON.stringify({ ...json("components.json"), rsc: true }))
    await refused(["install", "one"], ONE)
  })
  const X = ONE_TEXT
  const USE = '"use client"\n\n'
  it.each<[string, string, string, boolean, boolean]>([
    ["the same bytes", X, X, true, true],
    ["the directive on one side", USE + X, X, false, true],
    ["the directive on the other side", X, USE + X, false, true],
    ["the directive with rsc on", USE + X, X, true, false],
    ["the directive twice", USE + USE + X, X, false, false],
    ["the directive lower down", X + USE, X, false, false],
    ["a comment above the directive", `// mine\n${USE}${X}`, X, false, false],
    ['"use server"', `"use server"\n\n${X}`, X, false, false],
    ["other quotes", X.replaceAll('"', "'"), X, false, false],
    ["other indentation", X.replace("export", "  export"), X, false, false],
    ["a comment", `${X}// note\n`, X, false, false],
    ["an empty file", "", X, false, false],
  ])("sameSource: %s", (_name, a, b, rsc, same) => expect(sameSource(a, b, rsc)).toBe(same))
})

describe("paths", () => {
  const outside = () => path.join(temp, "outside")
  it("refuses to write through a link that leaves the app", async () => {
    put("button.tsx", "not the app's\n", outside())
    fs.mkdirSync(at("src/components"), { recursive: true })
    fs.symlinkSync(outside(), at("src/components/ui"))
    await refused(["install", "one", "two", "--overwrite"], BUTTON)
    fs.rmSync(at("src/components/ui"))
    fs.mkdirSync(at("src/components/ui"))
    fs.symlinkSync(path.join(outside(), "button.tsx"), at(BUTTON))
    await refused(["install", "one", "two", "--overwrite"], BUTTON)
    expect(fs.readdirSync(outside())).toEqual(["button.tsx"])
    expect(fs.readFileSync(path.join(outside(), "button.tsx"), "utf8")).toBe("not the app's\n")
  })
  it("refuses a link that points to a file that does not exist yet", async () => {
    fs.mkdirSync(at("src/components/ui"), { recursive: true })
    fs.symlinkSync(path.join(temp, "later.tsx"), at(BUTTON))
    await refused(["install", "two", "--overwrite"], BUTTON)
    expect(fs.existsSync(path.join(temp, "later.tsx"))).toBe(false)
  })
  it("refuses a .env from the registry, there or not", async () => {
    await refused(["install", "one", "secret"], ".env")
    put(".env", "KEY=mine\n")
    await refused(["install", "secret", "--overwrite"], ".env")
  })
  it.each([["../beside.tsx"], ["../../../far.tsx"], ["src/../../beside.tsx"]])("refuses %s, which shadcn put outside the app", async (file) => {
    const before = tree()
    const r = await ui(["install", "one", "two", "--overwrite"], { runShadcn: (args, dir) => { put(file, "theirs\n", dir); return fakeShadcn(args, dir) } })
    expect(r.code).toBe(1)
    expect(r.text).toContain(path.basename(file))
    expect(changes(before)).toEqual([])
    expect(packaged).toEqual([])
    expect(fs.readdirSync(temp)).toEqual(["app"])
  })
  it("stages the settings that a tsconfig extends, however far, and nothing that is not there", async () => {
    put("tsconfig.json", '{ // comments are fine\n  "extends": ["./config/app", "./config/gone.json", "@brand/tsconfig"] }')
    put("config/app.json", '{ "extends": "./base.json" }')
    put("config/base.json", '{ "compilerOptions": { "paths": { "@/*": ["../src/*"] } } }')
    put("config/other.json", "{}")
    let seen: string[] = []
    await installs(["install", "one"], { runShadcn: (args, dir) => { seen = fs.readdirSync(path.join(dir, "config")).sort(); return fakeShadcn(args, dir) } })
    expect(seen).toEqual(["app.json", "base.json"])
    expect(Object.keys(json(MANIFEST).items)).toEqual(["calm-theme", "one"])
  })
  it("refuses an absolute path in a tsconfig that another one extends, too", async () => {
    put("tsconfig.json", '{ "extends": "./config/app.json" }')
    put("config/app.json", '{ "compilerOptions": { "baseUrl": "/somewhere" } }')
    await refused(["install", "one"], "config/app.json points to /somewhere")
  })
  it("refuses files that shadcn put in a folder called @, because it could not tell what that stands for", async () => {
    const before = tree()
    const r = await ui(["install", "one"], { runShadcn: (args, dir) => { put("@/components/ui/button.tsx", "button\n", dir); return fakeShadcn(args, dir) } })
    expect(r.code).toBe(1)
    expect(r.text).toContain('"@/"')
    expect(changes(before)).toEqual([])
  })
  it.skipIf(process.getuid?.() === 0).each([[MANIFEST], ["components.json"]])("refuses before the packages when it may not write %s, but only when that would change", async (file) => {
    put(MANIFEST, '{ "registry": "", "items": {} }\n')
    fs.chmodSync(at(file), 0o444)
    await refused(["install", "two"], file)
    fs.chmodSync(at(file), 0o644)
    await installs(["install", "two"])
    fs.chmodSync(at(file), 0o444)
    await installs(["install", "two"])
  })
  it("refuses a folder where a file belongs, and a file where a folder belongs", async () => {
    fs.mkdirSync(at(TWO), { recursive: true })
    await refused(["install", "one", "two", "--overwrite"], TWO)
    fs.rmSync(at("src/registry"), { recursive: true })
    put("src/registry", "a file\n")
    await refused(["install", "one", "--overwrite"], "src/registry")
  })
  it.skipIf(process.getuid?.() === 0)("refuses a file it may not write", async () => {
    put(BUTTON, "my button\n")
    fs.chmodSync(at(BUTTON), 0o444)
    await refused(["install", "one", "two", "--overwrite"], BUTTON)
  })
})

// ================================================================ the app's own JSON files
describe("personal-ui.manifest.json", () => {
  it.each([
    ["not JSON", '{ "items": {,} }'],
    ["empty", ""],
    ["cut off", '{ "registry": "", "items": { "one": {'],
    ["with merge markers", '<<<<<<< HEAD\n{ "items": {} }\n=======\n{}\n>>>>>>> b\n'],
    ["null", "null"],
    ["a list", "[]"],
    ["without items", "{}"],
    ["with a list of items", '{ "items": [] }'],
    ["with an item that is null", '{ "items": { "one": null } }'],
    ["with an item without files", '{ "items": { "one": { "version": "1.0.0" } } }'],
    ["with a file that is no path", '{ "items": { "one": { "files": [1] } } }'],
    ["with a list of hashes", '{ "items": {}, "files": [] }'],
    ["with null for the hashes", '{ "items": {}, "files": null }'],
    ["with a hash that is no text", '{ "items": {}, "files": { "src/a.tsx": 1 } }'],
  ])("stops install and report when it is %s", async (_name, text) => {
    put(MANIFEST, text)
    await refused(["install", "one"], MANIFEST)
    await refused(["install", "one", "--overwrite"], MANIFEST)
    await refused(["report"], MANIFEST)
    expect(get(MANIFEST)).toBe(text)
  })
  it("a folder of that name does not count as a missing manifest", async () => {
    fs.mkdirSync(at(MANIFEST))
    await refused(["install", "one"], MANIFEST)
  })
  it("keeps the items and fields it does not know", async () => {
    const old = { registry: "http://old/{name}.json", team: "ui", items: { gone: { version: "0.1.0", status: "approved", installedAt: "2025-01-01", files: ["src/gone.tsx"], note: "keep" } } }
    put(MANIFEST, JSON.stringify(old))
    await installs(["install", "one", "--skip-theme"])
    expect(json(MANIFEST)).toEqual({ ...old, items: { ...old.items, one: { version: "1.0.0", status: "approved", installedAt: "2026-12-27", files: [ONE] } }, files: { [ONE]: expect.stringMatching(/^[0-9a-f]{16}$/) } })
  })
})

describe("what the manifest records", () => {
  const entry = (files: string[], version = "1.0.0", status = "approved", installedAt = "2026-12-27") => ({ version, status, installedAt, files })
  const later = { today: () => "2027-01-01" }
  const items = () => json(MANIFEST).items
  /** One of our items that also brings primitives, as shadcn does for its registryDependencies. */
  const bringing = (files: Vars) => ({ runShadcn: (args: string[], dir: string) => { for (const [f, text] of Object.entries(files)) put(f, text, dir); return fakeShadcn(args, dir) } })
  const SIDEBAR = "src/components/ui/sidebar.tsx"

  it("the setup items, and a hash of every file but the stylesheet and the settings", async () => {
    await installs(["install", "app-providers", "one"])
    expect(items()).toEqual({ "calm-theme": entry([], "2.0.0", "setup"), "app-providers": entry([PROVIDER, SONNER], "1.0.0", "setup"), one: entry([ONE]) })
    expect(Object.keys(json(MANIFEST).files).sort()).toEqual([PROVIDER, SONNER, ONE].sort())
    const first = tree()
    await installs(["install", "app-providers", "one"], later)
    await installs(["install", "app-providers", "one", "--overwrite"], later)
    expect(changes(first)).toEqual([])
  })
  it("a setup item of a registry without versions as unknown, and refuses a damaged or missing one", async () => {
    const providers = (respond: () => Response) => serve((url) => (url.endsWith("/app-providers.json") ? respond() : undefined))
    for (const body of [{}, { files: "x" }, { files: [null] }, { files: [{ target: 1 }] }]) {
      providers(() => Response.json(body))
      await refused(["install", "app-providers"], "app-providers in the registry is damaged", "Nothing was changed.")
    }
    providers(() => new Response("", { status: 404 }))
    await refused(["install", "app-providers"], "404", "Nothing was changed.")
    expect(staged).toEqual([])
    await installs(["install", "one"]) // which does not need it
    providers(() => Response.json({ files: [{ path: PROVIDER }] }))
    await installs(["install", "app-providers"])
    expect(items()["app-providers"]).toEqual(entry([PROVIDER], "unknown", "setup"))
  })
  it("the theme only when its colours were applied", async () => {
    await installs(["install", "one", "--skip-theme"])
    await installs(["install", "card"])
    expect(Object.keys(items())).toEqual(["one", "card"])
    put("src/index.css", OWN_CSS.replace(/ *--success: .*\n/g, ""))
    expect(await installs(["install", "one"])).toContain("missing token")
    expect(Object.keys(items())).toEqual(["one", "card"])
    await refused(["install", "calm-theme"], "--overwrite")
    expect(await installs(["install", "calm-theme", "--overwrite"])).toContain(`Recorded in ${MANIFEST}`)
    expect(items()["calm-theme"]).toEqual(entry([], "2.0.0", "setup"))
    const first = tree()
    await installs(["install", "calm-theme"], later)
    expect(changes(first)).toEqual([])
  })
  it("the theme asked for on its own, with no list of hashes", async () => {
    await installs(["install", "calm-theme"])
    expect(json(MANIFEST)).toEqual({ registry: `${REGISTRY}{name}.json`, items: { "calm-theme": entry([], "2.0.0", "setup") } })
  })
  it("the primitives that came along, once, and renews one only when its file was written", async () => {
    await installs(["install", "two"])
    expect(items().button).toEqual(entry([BUTTON]))
    expect(fetched.filter((u) => u.includes("docs/button"))).toEqual([])
    const first = tree()
    await installs(["install", "two"], later)
    expect(changes(first)).toEqual([])
    put(BUTTON, "my button\n")
    await installs(["install", "two", "--overwrite"], later)
    expect(items().button.installedAt).toBe("2027-01-01")
    // A file in that folder that the registry does not know is no item, but it has a hash.
    await installs(["install", "one"], bringing({ "src/components/ui/unknown.tsx": "x\n" }))
    expect(items()).not.toHaveProperty("unknown")
    expect(json(MANIFEST).files).toHaveProperty(["src/components/ui/unknown.tsx"])
  })
  it("the primitives of an app that keeps them in another ui folder, and nothing there that is an item", async () => {
    await installs(["install", "one"], bringing({ "src/ui/button.tsx": "button\n", "src/ui/two.tsx": "x\n" }))
    expect(items().button.files).toEqual(["src/ui/button.tsx"])
    expect(items()).not.toHaveProperty("two")
  })
  it("a setup item only when shadcn made its files", async () => {
    const all = ITEMS["app-providers"].files
    serve((url) => (url.endsWith("/app-providers.json") ? Response.json({ meta: { version: "1.0.0" }, files: Object.keys(all).map((target) => ({ target })) }) : undefined))
    ITEMS["app-providers"].files = { [PROVIDER]: all[PROVIDER] }
    try {
      await refused(["install", "app-providers"], "Install incomplete", SONNER)
    } finally {
      ITEMS["app-providers"].files = all
    }
  })
  it("one that was installed with more files keeps them when it comes along later", async () => {
    await installs(["install", "sidebar"])
    const sidebar = items().sidebar
    expect(sidebar).toEqual(entry([SIDEBAR, HOOK]))
    await installs(["install", "one"], { ...bringing({ [SIDEBAR]: "sidebar\n" }), ...later })
    expect(items().sidebar).toEqual(sidebar)
    await installs(["install", "one", "--overwrite"], { ...bringing({ [SIDEBAR]: "newer sidebar\n" }), ...later })
    expect(items().sidebar).toEqual({ ...sidebar, installedAt: "2027-01-01" })
  })
  it("without hashes from before: what it says stays, and hashes are added", async () => {
    await installs(["install", "two"])
    const { files, ...old } = json(MANIFEST)
    put(MANIFEST, JSON.stringify(old))
    await installs(["install", "two"], later)
    expect(json(MANIFEST)).toEqual({ ...old, files })
  })
  it("nothing in a dry run, a refusal or an install that failed", async () => {
    await installs(["install", "one"])
    put(BUTTON, "my button\n")
    const before = tree()
    await installs(["install", "app-providers", "two", "--dry-run"])
    await installs(["install", "app-providers", "two", "--dry-run", "--overwrite"])
    await refused(["install", "app-providers", "two"], BUTTON)
    expect((await ui(["install", "app-providers", "two", "--overwrite"], { packages: () => ({ status: 1, output: "npm error" }) })).text).toContain("are back as they were")
    expect(changes(before)).toEqual([])
  })
})

describe("why a file differs", () => {
  const OLDER = "Not edited since they were installed; the registry has another version: "
  const EDITED = "Edited in this app, or installed before this was recorded: "
  const LOSE = "and lose what was edited there"
  const HAND = "only do that if nobody edited them by hand"
  const published = structuredClone(ITEMS)
  afterEach(() => void Object.assign(ITEMS, structuredClone(published)))
  /** The registry now has a newer version of these. */
  const publish = () => {
    ITEMS.one.files[ONE] = "one, newer\n"
    ITEMS.two.files[TWO] = "two, newer\n"
  }

  it("an edited file and one that is only older both stop the install, each in its own line", async () => {
    await installs(["install", "one", "two"])
    publish()
    put(TWO, "two, mine\n")
    packaged = []
    const text = await refused(["install", "one", "two"], "Nothing was installed.", `${OLDER}${ONE}.\n`, `${EDITED}${TWO}.\n`, LOSE)
    expect(text).toContain(`differ from the registry's version: ${ONE}, ${TWO}.`)
    const dry = await installs(["install", "one", "two", "--dry-run"])
    for (const part of [`  ${OLDER}${ONE}.\n`, `  ${EDITED}${TWO}.\n`, HAND]) expect(dry).toContain(part)
  })
  it("only older: it still stops, but does not warn of lost edits; --overwrite renews the hash", async () => {
    await installs(["install", "one"])
    const old = json(MANIFEST).files[ONE]
    publish()
    const text = await refused(["install", "one"], `${OLDER}${ONE}.`, "--overwrite")
    for (const part of [EDITED, LOSE]) expect(text).not.toContain(part)
    const dry = await installs(["install", "one", "--dry-run"])
    for (const part of [EDITED, HAND]) expect(dry).not.toContain(part)
    await installs(["install", "one", "--overwrite"])
    expect(json(MANIFEST).files[ONE]).not.toBe(old)
    ITEMS.one.files[ONE] = "one, newer still\n"
    await refused(["install", "one"], `${OLDER}${ONE}.`)
  })
  it.each<[string, (text: string) => string]>([
    ["use client", (t) => `"use client"\n\n${t}`],
    ["line endings and blank space", (t) => `\r\n${t.replaceAll("\n", "\r\n")}\r\n`],
  ])("%s is no edit", async (_name, noise) => {
    await installs(["install", "one"])
    put(ONE, noise(ONE_TEXT))
    publish()
    expect(await refused(["install", "one"], `${OLDER}${ONE}.`)).not.toContain(EDITED)
  })
  it("with rsc on, a removed directive is an edit", async () => {
    put("components.json", JSON.stringify({ ...json("components.json"), rsc: true }))
    ITEMS.one.files[ONE] = `"use client"\n\n${ONE_TEXT}`
    await installs(["install", "one"])
    put(ONE, ONE_TEXT)
    publish()
    expect(await refused(["install", "one"], `${EDITED}${ONE}.`, LOSE)).not.toContain(OLDER)
  })
  it("colours of the app's own still count as something to lose", async () => {
    await installs(["install", "one"])
    publish()
    put("src/index.css", OWN_CSS)
    await refused(["install", "one", "calm-theme"], `${OLDER}${ONE}.`, "are not Calm's", LOSE)
  })
  it("a file without a hash is never called unedited", async () => {
    await installs(["install", "one"])
    const old = json(MANIFEST)
    delete old.files
    put(MANIFEST, JSON.stringify(old))
    publish()
    expect(await refused(["install", "one"], `${EDITED}${ONE}.`, LOSE)).not.toContain(OLDER)
  })
})

describe("components.json", () => {
  it.each([["not JSON", "{ // mine\n"], ["empty", ""], ["a list", "[]"], ["null", "null"]])("stops the install when it is %s", async (_name, text) => {
    put("components.json", text)
    await refused(["install", "one"], "components.json")
    await refused(["install", "app-providers", "--overwrite"], "components.json")
  })
  it("a folder of that name does not count as a missing file", async () => {
    fs.rmSync(at("components.json"))
    fs.mkdirSync(at("components.json"))
    expect(await refused(["install", "one"], "components.json")).not.toContain("No components.json")
  })
  it("must exist", async () => {
    fs.rmSync(at("components.json"))
    await refused(["install", "one"], "No components.json")
  })
  it("keeps what it holds when the registry is added", async () => {
    put("components.json", JSON.stringify({ ...json("components.json"), mine: { a: 1 }, registries: { "@other": "http://other/{name}.json" } }))
    await installs(["install", "one"])
    expect(json("components.json")).toMatchObject({ rsc: false, mine: { a: 1 }, registries: { "@other": "http://other/{name}.json", "@personal-ui": `${REGISTRY}{name}.json` } })
  })
})

// ================================================================ the registry
describe("the registry", () => {
  const only = (part: string, make: () => Response) => serve((url) => (url.includes(part) ? make() : undefined))
  it("a web page instead of data: says the address usually ends in /r", async () => {
    serve(() => new Response("<!doctype html><title>Catalog</title>", { headers: { "content-type": "text/html" } }))
    await refused(["install", "one", "--registry", "http://registry.test"], "http://registry.test", "/r")
  })
  it("a 404 for the index says the same", async () => {
    serve(() => new Response("nope", { status: 404 }))
    await refused(["install", "one", "--registry", "http://registry.test"], "404", "/r")
  })
  it.each<[string, string, () => Response]>([
    ["an index of another shape", "index.json", () => Response.json({ hello: 1 })],
    ["an index with broken items", "index.json", () => Response.json({ items: [{ name: "one" }] })],
    ["docs of another shape", "docs/one.json", () => Response.json({ id: "one" })],
    ["docs that are missing", "docs/one.json", () => new Response("", { status: 404 })],
    ["a theme of another shape", "calm-theme.json", () => Response.json({ name: "calm-theme" })],
  ])("%s stops the install", async (_name, part, make) => {
    only(part, make)
    await refused(["install", "one"])
  })
  it("a folder cannot be installed from", async () => {
    await refused(["install", "one", "--registry", temp], "folder")
    await refused(["install", "one", "--registry", temp, "--dry-run"], "folder")
  })
  it.each([["headers", { Authorization: "x" }], ["params", { v: "1" }]])("an entry in components.json with %s is refused", async (field, value) => {
    put("components.json", JSON.stringify({ ...json("components.json"), registries: { "@personal-ui": { url: `${REGISTRY}{name}.json`, [field]: value } } }))
    const before = tree()
    const r = await ui(["install", "one"], { env: {} })
    expect(r.code).toBe(1)
    expect(r.text).toContain(field)
    expect(changes(before)).toEqual([])
  })
  it.each<[string, string[], NodeJS.ProcessEnv]>([
    ["--registry", ["--registry", "http://chosen.test/r"], { PERSONAL_UI_REGISTRY: "http://env.test/r" }],
    ["the environment", [], { PERSONAL_UI_REGISTRY: "http://chosen.test/r" }],
  ])("the one from %s is used for checking and for staging, and the app's own setting stays", async (_name, flags, env) => {
    put("components.json", JSON.stringify({ ...json("components.json"), registries: { "@personal-ui": "http://configured.test/r/{name}.json" } }))
    const config = get("components.json")
    await installs(["install", "one", ...flags], { env })
    expect(new Set(fetched.map((u) => new URL(u).host))).toEqual(new Set(["chosen.test"]))
    expect(staged.map((s) => s.registry)).toEqual(["http://chosen.test/r/{name}.json"])
    expect(get("components.json")).toBe(config)
  })
})

// ================================================================ the stylesheet
/** Every declaration as [rules around it, property, value]: enough CSS for these files. */
function declarations(css: string) {
  const out: [string, string, string][] = []
  const stack: string[] = []
  for (const [, text, end] of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{};]*)([{};])/g)) {
    const t = text.replace(/\s+/g, " ").trim()
    if (end === "{") stack.push(t)
    else {
      const colon = t.indexOf(":")
      if (stack.length && colon > 0) out.push([stack.join(" > "), t.slice(0, colon).trim(), t.slice(colon + 1).trim()])
      if (end === "}") stack.pop()
    }
  }
  return out
}
const value = (css: string, rule: string, prop: string) => declarations(css).filter(([r, p]) => r === rule && p === prop).map(([, , v]) => v)
/** Nothing the app had is gone or changed, nothing is declared twice in one rule, and the status tokens are there. */
function expectKept(before: string, after: string) {
  const now = declarations(after).map((d) => d.join("|"))
  for (const d of declarations(before)) expect(now).toContain(d.join("|"))
  const places = declarations(after).map(([r, p]) => `${r}|${p}`)
  expect(places.filter((p, i) => places.indexOf(p) !== i)).toEqual([])
  expect(value(after, ":root", "--success")).toHaveLength(1)
}
const recolour = (css: string, token: string, to: string) => css.replace(new RegExp(`(--${token}:\\s*)[^;]+;`), `$1${to};`)
const OWN_CSS = recolour(FRESH_CSS, "primary", "oklch(0.6 0.2 145)")
const CALM_CSS = applyTheme(FRESH_CSS, true)
const LAYERED = OWN_CSS.replace(/:root \{([\s\S]*?)\n\}\s*\.dark \{([\s\S]*?)\n\}/, "@layer base {\n  :root {$1\n  }\n  .dark {$2\n  }\n}")

describe("the stylesheet", () => {
  it("an untouched template gets Calm, once", async () => {
    expect(await installs(["install", "one"])).toContain("Applied the Calm theme")
    const css = get("src/index.css")
    for (const [t, v] of Object.entries(CALM.cssVars.light)) expect(value(css, ":root", `--${t}`)).toEqual([v])
    for (const [t, v] of Object.entries(CALM.cssVars.dark)) expect(value(css, ".dark", `--${t}`)).toEqual([v])
    expect(await installs(["install", "three"])).not.toContain("Calm theme")
    expect(get("src/index.css")).toBe(css)
  })
  it.each<[string, string]>([
    ["an accent of its own", OWN_CSS],
    ["a radius of its own", recolour(FRESH_CSS, "radius", "0")],
    ["a dark colour of its own", FRESH_CSS.replace(/(\.dark \{\s*--background:\s*)[^;]+;/, "$1#101510;")],
    ["a status colour of its own", FRESH_CSS.replace(":root {", ":root {\n    --success: green;")],
    ["Calm with another accent", recolour(CALM_CSS, "primary", "oklch(0.55 0.2 145)")],
    ["Calm with another density", CALM_CSS.replace("0.21875rem", "0.2rem")],
    ["Calm with another color-scheme", CALM_CSS.replace("color-scheme: light", "color-scheme: only light")],
    ["a density rule of its own", `${OWN_CSS}\nhtml[data-density="compact"] {\n  --spacing: 0.2rem;\n}\n`],
    ["a second theme in another rule", `${FRESH_CSS}\n[data-theme="forest"] {\n  --primary: green;\n}\n`],
    ["colours in a file it imports", FRESH_CSS.replace('@import "shadcn/tailwind.css";', '@import "shadcn/tailwind.css";\n@import "./palette.css";')],
  ])("%s stays; only what is missing is added", async (_name, css) => {
    put("src/index.css", css)
    const text = await installs(["install", "one"])
    expect(text).not.toContain("Applied the Calm theme")
    expectKept(css, get("src/index.css"))
    expect(/Kept this app's colours; added \d+ missing tokens?/.test(text)).toBe(get("src/index.css") !== css)
    const once = get("src/index.css")
    await installs(["install", "three", "--overwrite"])
    expect(get("src/index.css")).toBe(once)
  })
  it.each<[string, () => string]>([
    ["in a rule of its own", () => `${OWN_CSS}\n[data-theme] {\n    --success: green;\n}\n`],
    ["in a stylesheet it imports", () => (put("src/status.css", ":root { --success: green; }\n"), `@import "./status.css";\n${OWN_CSS}`)],
  ])("a token that the app sets %s is not missing", async (_name, css) => {
    put("src/index.css", css())
    const mine = get("src/index.css")
    await installs(["install", "one"])
    const now = get("src/index.css")
    for (const rule of [":root", ".dark"]) {
      expect(value(now, rule, "--success")).toEqual([])
      expect(value(now, rule, "--warning")).toHaveLength(1)
    }
    for (const d of declarations(mine)) expect(declarations(now)).toContainEqual(d)
  })
  it.each<[string, string, string]>([
    ["by alias", "@/colors.css", "src/colors.css"],
    ["by a path", "./styles/colors.css", "src/styles/colors.css"],
    ["from a package", "brand/colors.css", "node_modules/brand/colors.css"],
    ["through another stylesheet", "./all.css", "src/deep/colors.css"],
  ])("a palette imported %s does not get a second one", async (_name, name, file) => {
    put("src/all.css", '@import "./deep/colors.css";\n')
    put(file, `:root { ${TOKENS.map((t) => `${t}: red;`).join(" ")} }\n`)
    const css = `@import "tailwindcss";\n@import "${name}";\n`
    put("src/index.css", css)
    const text = await installs(["install", "one"])
    expect(text).not.toContain("Applied the Calm theme")
    for (const rule of [":root", ".dark"]) for (const t of ["--background", "--primary", "--radius"]) expect(value(get("src/index.css"), rule, t)).toEqual([])
    expect(get("src/index.css")).toContain(css.trim())
  })
  it("an import that cannot be found stops the install, unless the colours are in :root", async () => {
    put("src/index.css", '@import "tailwindcss";\n@import "@brand/nowhere.css";\n')
    await refused(["install", "one"], "@brand/nowhere.css", "--skip-theme")
    await installs(["install", "one", "--skip-theme"])
    const css = `@import "@brand/nowhere.css";\n${OWN_CSS}`
    put("src/index.css", css)
    await installs(["install", "three"])
    expectKept(css, get("src/index.css"))
  })
  it.each([["in :root", OWN_CSS.replace(":root {", ":root {\n    --spacing: 0.3rem;")], ["in @theme", `${OWN_CSS}\n@theme {\n    --spacing: 0.3rem;\n}\n`]])("a spacing that the app sets %s gets no density rules, which would win over it", async (_name, css) => {
    put("src/index.css", css)
    expect(await installs(["install", "one"])).toContain("no density rules")
    expectKept(css, get("src/index.css"))
    expect(declarations(get("src/index.css")).filter(([, p]) => p === "--spacing").map(([, , v]) => v)).toEqual(["0.3rem"])
  })
  it.each([[""], ["\n  \n"]])("an empty one (%j) is named, and nothing is installed", async (css) => {
    put("src/index.css", css)
    await refused(["install", "one"], "missing or empty")
  })
  it("a palette in a layer does not get a second one that wins", async () => {
    put("src/index.css", LAYERED)
    await installs(["install", "one"])
    expectKept(LAYERED, get("src/index.css"))
    for (const t of ["--background", "--primary", "--radius"]) for (const rule of [":root", ".dark"]) expect(value(get("src/index.css"), rule, t)).toEqual([])
  })
  it.each([["install", "one", "--skip-theme"], ["install", "app-providers", "--skip-theme"], ["install", "app-providers", "two", "--skip-theme", "--overwrite"]])("--skip-theme leaves it alone: %s %s %s", async (...argv) => {
    for (const css of [FRESH_CSS, OWN_CSS, CALM_CSS.replace("0.21875rem", "0.2rem")]) {
      put("src/index.css", css)
      await installs(argv.filter((a) => typeof a === "string"))
      expect(get("src/index.css")).toBe(css)
    }
  })
  it("calm-theme with --skip-theme is a contradiction", async () => {
    await refused(["install", "calm-theme", "--skip-theme"], "--skip-theme")
  })
  it("app-providers never replaces colours, also with --overwrite", async () => {
    put("src/index.css", OWN_CSS)
    await installs(["install", "app-providers"])
    await installs(["install", "app-providers", "--overwrite"])
    expectKept(OWN_CSS, get("src/index.css"))
  })
  it("calm-theme stops at other colours and names them; with --overwrite it replaces them and nothing else", async () => {
    put("src/index.css", OWN_CSS)
    await refused(["install", "calm-theme"], "--primary", "--overwrite")
    put("src/index.css", recolour(recolour(CALM_CSS, "primary", "green"), "ring", "#abcdef").replace(":root {", ":root {\n    --brand: red;"))
    const text = await refused(["install", "calm-theme"], ":root --primary", ":root --ring", "--overwrite")
    for (const same of ["--brand", "--background", ".dark --ring"]) expect(text).not.toContain(same)
    await installs(["install", "calm-theme", "--overwrite"])
    const now = get("src/index.css")
    expect(value(now, ":root", "--primary")).toEqual([CALM.cssVars.light.primary])
    expect(value(now, ":root", "--ring")).toEqual([CALM.cssVars.light.ring])
    expect(value(now, ":root", "--brand")).toEqual(["red"])
  })
  it("calm-theme on Calm, or on the untouched template, needs no --overwrite", async () => {
    await installs(["install", "calm-theme"])
    const css = get("src/index.css")
    expect(value(css, ":root", "--primary")).toEqual([CALM.cssVars.light.primary])
    await installs(["install", "calm-theme"])
    expect(get("src/index.css")).toBe(css)
  })
  it("calm-theme is refused where it cannot replace the palette, even with --overwrite", async () => {
    for (const css of [LAYERED, OWN_CSS.replace(":root {", ':root, [data-theme="light"] {')]) {
      put("src/index.css", css)
      await refused(["install", "calm-theme", "--overwrite"])
    }
  })
  it.each<[string, string]>([
    ["an attribute", '[data-theme="dark"] {\n    --primary: green;\n}'],
    ["a media query", "@media (prefers-color-scheme: dark) {\n  :root {\n    --primary: green;\n  }\n}"],
    ["a second :root", ":root {\n    --primary: green;\n}"],
    ["@theme", "@theme {\n    --color-primary: green;\n}"],
  ])("nor where a colour is also set in %s", async (_name, rule) => {
    put("src/index.css", `${OWN_CSS}\n${rule}\n`)
    await refused(["install", "calm-theme"], "primary")
    await refused(["install", "calm-theme", "--overwrite"], "primary")
  })
  it("calm-theme --overwrite gives an app with only light colours the dark ones too", async () => {
    put("src/index.css", OWN_CSS.replace(/\.dark \{[\s\S]*?\n\}\n/, ""))
    expect(declarations(get("src/index.css")).some(([rule]) => rule === ".dark")).toBe(false)
    await installs(["install", "calm-theme", "--overwrite"])
    for (const [t, v] of Object.entries(CALM.cssVars.dark)) expect(value(get("src/index.css"), ".dark", `--${t}`)).toEqual([v])
    for (const [t, v] of Object.entries(CALM.cssVars.light)) expect(value(get("src/index.css"), ":root", `--${t}`)).toEqual([v])
  })
  it("an app without one gets primitives, and an item that needs the theme is refused", async () => {
    fs.rmSync(at("src/index.css"))
    await refused(["install", "one"], "src/index.css")
    await refused(["install", "calm-theme", "--overwrite"], "src/index.css")
    await installs(["install", "card"])
    expect(fs.existsSync(at("src/index.css"))).toBe(false)
  })
  it("a primitive on its own brings no theme, and --skip-theme needs no stylesheet", async () => {
    const before = get("src/index.css")
    await installs(["install", "card"])
    expect(get("src/index.css")).toBe(before)
    fs.rmSync(at("src/index.css"))
    await installs(["install", "one", "--skip-theme"])
    expect(fs.existsSync(at("src/index.css"))).toBe(false)
  })
  it("isFreshTheme: comments and layout do not count, a value does", () => {
    expect(isFreshTheme(FRESH_CSS, TOKENS)).toBe(true)
    expect(isFreshTheme(FRESH_CSS.replaceAll("\n    ", "\n\t").replace(":root {", ":root { /* a: b; } */"), TOKENS)).toBe(true)
    for (const css of [OWN_CSS, CALM_CSS, LAYERED, "", ":root {}"]) expect(isFreshTheme(css, TOKENS)).toBe(false)
  })
})

// ================================================================ dry run and order
describe("--dry-run", () => {
  const namedFiles = (text: string) => [...new Set(text.match(/[\w./@-]+\.(?:tsx?|json|css)\b/g))].sort()
  it.each<[string, string[], (() => void)?]>([
    ["one item", ["one"]],
    ["an item with packages", ["two"]],
    ["the setup items", ["app-providers"], () => put(PROVIDER, TEMPLATE_PROVIDER)],
    ["a primitive", ["card", "--skip-theme"]],
    ["everything at once", ["card", "three", "two", "app-providers"]],
    ["an app with its own colours", ["one"], () => put("src/index.css", OWN_CSS)],
    ["an overwrite", ["two", "--overwrite"], () => put(BUTTON, "my button\n")],
  ])("of %s changes nothing, and names exactly the files that change", async (_name, argv, edit) => {
    edit?.()
    const before = tree()
    const dry = await installs(["install", ...argv, "--dry-run"])
    expect(changes(before)).toEqual([])
    expect(packaged).toEqual([])
    expect(dry.trimEnd()).toMatch(/Nothing was changed\.$/)
    await installs(["install", ...argv])
    expect(namedFiles(dry)).toEqual(changedFiles(before))
  })
  it("shows conflicts, and is no failure", async () => {
    put(BUTTON, "my button\n")
    const before = tree()
    expect(await installs(["install", "two", "--dry-run"])).toMatch(/conflict|differ/i)
    expect(await installs(["install", "two", "--dry-run"])).toContain(BUTTON)
    expect(changes(before)).toEqual([])
  })
  it("still refuses a wrong request, and does not wait for another install", async () => {
    await refused(["install", "onne", "--dry-run"], "onne")
    put(LOCK, JSON.stringify({ pid: process.ppid, host: os.hostname(), token: "t", at: "2026-12-27T00:00:00Z" }))
    const before = tree()
    await installs(["install", "one", "--dry-run"])
    expect(changes(before)).toEqual([])
  })
})

describe("repeating and order", () => {
  it("installing again changes no byte and runs no package command", async () => {
    await installs(["install", "app-providers", "three", "two", "card"])
    const first = tree()
    packaged = []
    for (const ids of [["app-providers"], ["three"], ["two"], ["card"], ["card", "two", "three", "app-providers"], ["two", "--overwrite"]]) await installs(["install", ...ids])
    expect(changes(first)).toEqual([])
    expect(packaged).toEqual([])
  })
  it("runs the package command again only when the package is not there, or is too old", async () => {
    const installed = (version: string) => put("node_modules/@scope/pkg/package.json", JSON.stringify({ version }))
    const runsPackages = async () => {
      packaged = []
      await installs(["install", "ranged"])
      return packaged.length > 0
    }
    expect(await runsPackages()).toBe(true)
    expect(await runsPackages()).toBe(false)
    installed("1.10.0")
    expect(await runsPackages()).toBe(false)
    fs.rmSync(at("node_modules"), { recursive: true })
    expect(await runsPackages()).toBe(true)
    put("package.json", JSON.stringify({ name: "app", dependencies: {} }))
    expect(await runsPackages()).toBe(true)
    installed("1.1.9")
    expect(await runsPackages()).toBe(true)
  })
  it("a package that shadcn asks for in one exact version is there when that version is, whatever range npm wrote down", async () => {
    const runShadcn = (args: string[], dir: string) => ({ ...fakeShadcn(args, dir), commands: [["npm", "install", "--", "charts@3.8.0"]] })
    put("package.json", JSON.stringify({ name: "app", dependencies: { charts: "^3.8.0" } }))
    put("node_modules/charts/package.json", '{ "version": "3.8.0" }')
    await installs(["install", "one"], { runShadcn })
    expect(packaged).toEqual([])
    put("node_modules/charts/package.json", '{ "version": "3.9.0" }')
    await installs(["install", "one"], { runShadcn })
    expect(packaged.length).toBe(1)
  })
  it("the manifest keeps the date of an item that did not change, and renews it when its files were replaced", async () => {
    const date = () => json(MANIFEST).items.two.installedAt
    await installs(["install", "two"])
    await installs(["install", "two"], { today: () => "2027-01-01" })
    expect(date()).toBe("2026-12-27")
    put(BUTTON, "my button\n")
    await installs(["install", "two", "--overwrite"], { today: () => "2027-01-01" })
    expect(date()).toBe("2027-01-01")
  })
  it("the order does not matter, except for the order of the manifest's items", async () => {
    const results: Tree[] = []
    const clean = path.join(temp, "clean")
    fs.cpSync(app, clean, { recursive: true })
    for (const order of [["one", "two", "card", "app-providers"], ["app-providers", "card", "two", "one"]]) {
      fs.rmSync(app, { recursive: true })
      fs.cpSync(clean, app, { recursive: true })
      for (const id of order) await installs(["install", id])
      results.push({ ...tree(), [MANIFEST]: JSON.stringify(Object.entries(json(MANIFEST).items).sort()), "package.json": JSON.stringify(Object.keys(json("package.json").dependencies).sort()), "package-lock.json": "" })
    }
    expect(changes(results[0], results[1])).toEqual([])
  })
  it("an id given twice, or also as a dependency, is installed once", async () => {
    const text = await installs(["install", "one", "three", "one", "three"])
    expect(text).toContain("Installed one, three.")
    expect(staged.map((s) => s.args)).toEqual([["add", "@personal-ui/calm-theme", "@personal-ui/one", "@personal-ui/three", "--overwrite", "-y"]])
  })
})

// ================================================================ failures
describe("a failed install is undone", () => {
  const LEFT = "Not restored"
  const RESTORED = "The files this command changed are back as they were."
  /** Install, expect a failure, and return its text. */
  async function fails(argv: string[], over: Parameters<typeof ui>[1]) {
    const r = await ui(["install", ...argv], over)
    expect(r.code, r.text).toBe(1)
    expect(r.text).not.toMatch(/fully restored/i)
    return r.text
  }
  /** A folder where the manifest, the last file, belongs: everything else is written by then. */
  const blockTheEnd = () => fs.mkdirSync(at(MANIFEST))
  const all = ["app-providers", "card", "three", "two"]

  it("before the packages: nothing was changed", async () => {
    const before = tree()
    const text = await fails(all, { runShadcn: () => ({ status: 1, output: "Something went wrong at the registry", commands: [] }) })
    expect(text).toContain("Something went wrong at the registry")
    expect(text).toContain("Nothing was changed.")
    expect(changes(before)).toEqual([])
  })
  it("when shadcn or the package manager cannot even start", async () => {
    const broken = () => { throw new Error("spawn npx ENOENT") }
    const before = tree()
    expect(await fails(["two"], { runShadcn: broken })).toContain("ENOENT")
    expect(await fails(["two"], { runPackages: broken })).toContain("ENOENT")
    expect(changes(before)).toEqual([])
  })
  it("when a package cannot be installed, also halfway", async () => {
    const before = tree()
    const text = await fails(all, { packages: () => ({ status: 1, output: "npm error 404 pkg-two" }) })
    for (const part of ["Install failed:", "npm error 404 pkg-two", RESTORED, "node_modules may still differ", "npm install"]) expect(text).toContain(part)
    expect(changes(before)).toEqual([])
  })
  it("when a later file cannot be written", async () => {
    const before = tree()
    const text = await fails(all, { packages: () => void fs.mkdirSync(at(TWO), { recursive: true }) })
    expect(text).toContain("Install failed:")
    expect(changedFiles(before)).toEqual([])
    expect(changes(before)).toEqual(["src/registry", "src/registry/components", "src/registry/components/two", TWO]) // the folder made meanwhile, and those around it
  })
  it("when the very last file cannot be written: bytes, mode and links are as before", async () => {
    put(BUTTON, Buffer.from([0x63, 0x61, 0x66, 0xe9, 0x0d, 0x0a, 0xff, 0x00])) // not UTF-8
    fs.chmodSync(at(BUTTON), 0o750)
    fs.chmodSync(at("src/index.css"), 0o600)
    fs.symlinkSync("mine.ts", at("src/link.ts"))
    fs.mkdirSync(at("src/empty"))
    fs.mkdirSync(at("src/registry/components/two"), { recursive: true }) // empty, but the app's own
    const before = tree()
    const text = await fails([...all, "--overwrite"], { packages: blockTheEnd })
    expect(text).toContain("Install failed:")
    expect(changes(before)).toEqual([MANIFEST])
  })
  it.each<[string, string]>([
    [BUTTON, "edited meanwhile\n"],
    [TWO, "made meanwhile\n"],
    ["src/index.css", `${OWN_CSS}/* edited meanwhile */\n`],
    ["components.json", '{ "edited": "meanwhile" }\n'],
    [MANIFEST, '{ "registry": "", "items": {}, "edited": "meanwhile" }\n'],
  ])("%s edited during the install is kept and named", async (file, text) => {
    put(BUTTON, "my button\n")
    const before = tree()
    expect(await fails([...all, "--overwrite"], { packages: () => put(file, text) })).toContain(file)
    expect(get(file)).toBe(text)
    expect(changedFiles(before)).toEqual([file])
  })
  it("a file deleted during the install stays deleted, and is named", async () => {
    put(BUTTON, "my button\n")
    const before = tree()
    expect(await fails(["two", "--overwrite"], { packages: () => fs.rmSync(at(BUTTON)) })).toContain(BUTTON)
    expect(changedFiles(before)).toEqual([BUTTON])
  })
  it("when the package manager says it is done but added nothing", async () => {
    const before = tree()
    expect(await fails(["one", "two"], { runPackages: () => ({ status: 0, output: "" }) })).toContain("pkg-two")
    expect(changes(before)).toEqual([])
  })
  it("a file that has nothing to do with the install may change meanwhile", async () => {
    await installs(["install", "two"], { packages: () => put("src/mine.ts", "still mine\n") })
    expect(get("src/mine.ts")).toBe("still mine\n")
  })
  it("package files are left, and named, when somebody else changed package.json too", async () => {
    const before = tree()
    const text = await fails(all, {
      packages: () => {
        put("package.json", JSON.stringify({ ...json("package.json"), scripts: { mine: "x" } }))
        return { status: 1, output: "npm error" }
      },
    })
    expect(text).toContain(LEFT)
    expect(text.slice(text.indexOf(LEFT))).toContain("package.json")
    expect(text.slice(text.indexOf(LEFT))).toContain("package-lock.json")
    expect(text).not.toContain(RESTORED)
    expect(json("package.json").scripts).toEqual({ mine: "x" })
    expect(changes(before)).toEqual(["package-lock.json", "package.json"])
  })
  it("a package that somebody else added meanwhile is not taken out again", async () => {
    await fails(all, {
      packages: () => {
        const pkg = json("package.json")
        put("package.json", JSON.stringify({ ...pkg, dependencies: { ...pkg.dependencies, theirs: "1" } }))
        blockTheEnd()
      },
    })
    expect(json("package.json").dependencies.theirs).toBe("1")
  })
  it("the same install works afterwards", async () => {
    await fails(all, { packages: () => ({ status: 1, output: "npm error" }) })
    expect(await installs(["install", ...all])).toContain(`Recorded in ${MANIFEST}`)
  })
})

// ================================================================ the lock
describe("the lock", () => {
  const lock = (over: object = {}) => JSON.stringify({ pid: process.ppid, host: os.hostname(), token: "theirs", at: "2026-12-27T00:00:00.000Z", ...over })
  const deadPid = () => spawnSync(process.execPath, ["--version"]).pid
  it.each<[string, () => string]>([
    ["a live process", () => lock()],
    ["another computer", () => lock({ host: "elsewhere", pid: deadPid() })],
    ["nobody can tell", () => "half a lo"],
    ["nobody can tell, empty", () => ""],
  ])("held by %s: nothing is read or changed", async (_name, text) => {
    put(LOCK, text())
    await refused(["install", "one"], "Another install is running", LOCK)
    expect(fetched).toEqual([])
    expect(staged).toEqual([])
  })
  it("left by a process that is gone: taken over, and removed at the end", async () => {
    put(LOCK, lock({ pid: deadPid() }))
    expect(await installs(["install", "one"])).toMatch(/warning: .*(lock|install)/i)
    expect(fs.existsSync(at(LOCK))).toBe(false)
  })
  it("left in another process space, where the same id is another process: not taken over; in the same space it is", async () => {
    let space = ""
    await installs(["install", "two"], { packages: () => void (space = JSON.parse(get(LOCK)).space) })
    put(LOCK, lock({ pid: deadPid(), space: `${space} elsewhere` }))
    packaged = []
    await refused(["install", "one"], "Another install is running", LOCK)
    put(LOCK, lock({ pid: deadPid(), space }))
    await installs(["install", "one"])
  })
  it("lies beside the lockfile, so one app of a workspace waits for another", async () => {
    fs.rmSync(at("package-lock.json"))
    put("pnpm-lock.yaml", "lockfileVersion: '9.0'\n", temp)
    const other = path.join(temp, "other")
    fs.cpSync(app, other, { recursive: true })
    const both = await Promise.all([ui(["install", "one"]), ui(["install", "one"], { cwd: other })])
    expect(both.map((r) => r.code).sort()).toEqual([0, 1])
    const [late, text] = both[0].code === 1 ? [app, both[0].text] : [other, both[1].text]
    expect(text).toContain("Another install is running")
    expect(text).toContain(path.join(temp, LOCK))
    expect(fs.existsSync(path.join(late, ONE))).toBe(false)
    expect(fs.readdirSync(temp).sort()).toEqual(["app", "other", "pnpm-lock.yaml"])
    await installs(["install", "one"], { cwd: late })
  })
  it.each([["pnpm-workspace.yaml", "packages: [app]\n"], ["package.json", '{ "workspaces": ["app"] }']])("lies in the workspace root, known by its %s, before there is a lockfile, and a new lockfile there is removed again", async (file, text) => {
    fs.rmSync(at("package-lock.json"))
    put(file, text, temp)
    let during: string[] = []
    const r = await ui(["install", "two"], { packages: () => { during = fs.readdirSync(temp); put("pnpm-lock.yaml", "new\n", temp); return { status: 1, output: "npm error" } } })
    expect(r.code).toBe(1)
    expect(during).toContain(LOCK)
    expect(fs.readdirSync(temp).sort()).toEqual(["app", file])
  })
  it("is there during the install, says whose it is, and is gone after success, failure and refusal", async () => {
    let during = ""
    await installs(["install", "two"], { packages: () => void (during = get(LOCK)) })
    expect(JSON.parse(during)).toMatchObject({ pid: process.pid, host: os.hostname(), token: expect.any(String), at: expect.any(String) })
    expect(fs.existsSync(at(LOCK))).toBe(false)
    expect((await ui(["install", "app-providers"], { packages: () => ({ status: 1, output: "npm error" }) })).code).toBe(1)
    expect(fs.existsSync(at(LOCK))).toBe(false)
    expect((await ui(["install", "onne"])).code).toBe(1)
    expect(fs.existsSync(at(LOCK))).toBe(false)
  })
  it.each([["succeeds", 0], ["fails", 1]])("is not removed when it belongs to another by the time the install %s", async (_name, status) => {
    await ui(["install", "two"], { packages: () => { put(LOCK, lock()); return { status, output: "" } } })
    expect(get(LOCK)).toBe(lock())
  })
  it.each([["no lock", false], ["a stale lock", true]])("of two installs at once, starting from %s, one runs and the other changes nothing", async (_name, stale) => {
    if (stale) put(LOCK, lock({ pid: deadPid() }))
    const both = await Promise.all([ui(["install", "one"]), ui(["install", "card"])])
    expect(both.map((r) => r.code).sort()).toEqual([0, 1])
    expect(both.find((r) => r.code === 1)?.text).toContain("Another install is running")
    expect(Object.keys(json(MANIFEST).items).filter((id) => id !== "calm-theme")).toEqual([both[0].code === 0 ? "one" : "card"])
    expect(fs.existsSync(at(ONE)) !== fs.existsSync(at("src/components/ui/card.tsx"))).toBe(true)
    expect(fs.existsSync(at(LOCK))).toBe(false)
    // The one that was refused can go now, and builds on what the first one did.
    await installs(["install", both[0].code === 0 ? "card" : "one"])
    expect(Object.keys(json(MANIFEST).items).sort()).toEqual(["calm-theme", "card", "one"])
  })
})

// ================================================================ updates
describe("updating what is installed", () => {
  const original = structuredClone(ITEMS)
  afterEach(() => {
    for (const id of Object.keys(ITEMS)) delete ITEMS[id]
    Object.assign(ITEMS, structuredClone(original))
  })
  const HELPER = "src/registry/components/one/helper.ts"
  /** A newer registry: `one` gets another file of its own, a note, and a new version. */
  const release = (extra: Partial<Item> = {}) => {
    ITEMS.one = { files: { [ONE]: "export const one = 2\n", [HELPER]: "helper\n" }, version: "1.1.0", changes: [{ version: "1.0.0", note: "old news" }, { version: "1.1.0", note: "pass the new prop" }], ...extra }
  }
  /** `two` has a file of its own and the shared button. */
  const releaseTwo = () => {
    ITEMS.two = { files: { [TWO]: "two, newer\n", [BUTTON]: "button, newer\n" }, deps: ["pkg-two"], version: "1.2.0" }
    ITEMS.button = { files: { [BUTTON]: "button, newer\n" }, level: "primitive" }
  }

  it("updates: says what is newer, what was edited and what is missing, and changes nothing", async () => {
    await installs(["install", "one", "two", "card"])
    release()
    put(BUTTON, "my button\n")
    fs.rmSync(at("src/components/ui/card.tsx"))
    put(LOCK, "somebody's") // a report does not wait for an install
    const before = tree()
    packaged = []
    const text = await installs(["updates"])
    expect(changes(before)).toEqual([])
    expect(packaged).toEqual([])
    expect(text).toContain("v1.0.0 -> v1.1.0")
    expect(text).toContain(`${ONE}  not edited here, the registry has a newer one`)
    expect(text).toContain(`${HELPER}  missing here`)
    expect(text).toContain(`${BUTTON}  edited here, the registry has not changed it`)
    expect(text).toMatch(/card[^\n]*\n\s+src\/components\/ui\/card\.tsx {2}missing/)
    expect(text).toContain("one 1.1.0: pass the new prop")
    expect(text).not.toContain("old news")
    expect(text).toContain("update card one --dry-run")
    expect(text).toContain("Nothing was changed.")
  })

  it("updates: everything current", async () => {
    await installs(["install", "one", "two"])
    const text = await installs(["updates"])
    expect(text).toContain("Up to date: calm-theme, one, two, button.")
    expect(text).toContain("Nothing to update.")
  })

  it("update replaces the files nobody edited, adds the new ones, and records them; a dry run changes nothing", async () => {
    await installs(["install", "one", "two"])
    release()
    put("src/mine.ts", "my app\n")
    const before = tree()
    const plan = await installs(["update", "one", "--dry-run"])
    expect(changes(before)).toEqual([])
    expect(plan).toContain(`${ONE}  not edited here`)
    expect(plan).toContain(HELPER)
    expect(plan).toContain("pass the new prop")
    const text = await installs(["update", "one"])
    expect(changedFiles(before)).toEqual([MANIFEST, HELPER, ONE].sort())
    expect(get(ONE)).toBe("export const one = 2\n")
    expect(json(MANIFEST).items.one.version).toBe("1.1.0")
    expect(text).toContain("Updated one")
    expect(await installs(["updates"])).toContain("Nothing to update.")
  })

  it("an edited file that the registry did not change is kept, also with --overwrite, and the rest is updated", async () => {
    await installs(["install", "two"])
    ITEMS.two = { ...ITEMS.two, files: { [TWO]: "two, newer\n", [BUTTON]: "button\n" }, version: "1.2.0" }
    put(BUTTON, "my button\n")
    for (const flags of [[], ["--overwrite"]]) {
      const text = await installs(["update", "two", ...flags])
      expect(get(BUTTON)).toBe("my button\n")
      expect(text).toContain(`${BUTTON}  edited here, the registry has not changed it: kept`)
    }
    expect(get(TWO)).toBe("two, newer\n")
  })

  it("a file edited here and changed there stops the whole update and leaves every byte", async () => {
    await installs(["install", "one", "two"])
    release()
    releaseTwo()
    put(BUTTON, "my button\n")
    packaged = []
    const text = await refused(["update", "one", "two"], "Nothing was updated.", `${BUTTON}  edited here AND changed`, "needed by: two", "--keep " + BUTTON, "--overwrite", "update one")
    expect(text).not.toContain("Nothing was changed.\nNothing")
    // The dry run says the same, without failing.
    const before = tree()
    expect(await installs(["update", "two", "--dry-run"])).toContain("Not replaced, 1 file")
    expect(changes(before)).toEqual([])
    // What does not need the file can be updated alone, and the other stays where it was.
    await installs(["update", "one"])
    expect(get(BUTTON)).toBe("my button\n")
    expect(get(TWO)).toBe("two\n")
    expect(await installs(["updates"])).toContain(`${BUTTON}  edited here AND changed`)
  })

  it("an item that only needs the edited file through a dependency is held back too", async () => {
    ITEMS.three.shadcn = ["button"]
    await installs(["install", "three", "two"])
    releaseTwo()
    put(BUTTON, "my button\n")
    packaged = []
    const text = await refused(["update", "three", "two"], "needed by: three, two")
    expect(text).not.toContain("Update only what does not need them")
  })

  it("an item that ships the edited file is held back too", async () => {
    ITEMS.one.ships = [BUTTON]
    await installs(["install", "one", "two"])
    releaseTwo()
    put(BUTTON, "my button\n")
    packaged = []
    await refused(["update", "one", "two"], "needed by: one, two")
  })

  it("--keep leaves that file, updates the rest, and does not ask again", async () => {
    await installs(["install", "two"])
    releaseTwo()
    put(BUTTON, "my merged button\n")
    await installs(["update", "two", "--keep", BUTTON])
    expect(get(BUTTON)).toBe("my merged button\n")
    expect(get(TWO)).toBe("two, newer\n")
    expect(json(MANIFEST).items.two.version).toBe("1.2.0")
    expect(await installs(["updates"])).toContain(`${BUTTON}  kept with --keep at an update from v1.0.0`)
    packaged = []
    await refused(["update", "two", "--keep", TWO], "--keep", TWO)
  })

  it("--overwrite takes the registry's version of an edited file", async () => {
    await installs(["install", "two"])
    releaseTwo()
    put(BUTTON, "my button\n")
    await installs(["update", "two", "--overwrite"])
    expect(get(BUTTON)).toBe("button, newer\n")
    expect(get("src/mine.ts")).toBe("mine\n")
  })

  it("without a recorded hash a differing file counts as possibly edited", async () => {
    await installs(["install", "one"])
    const manifest = json(MANIFEST)
    delete manifest.files
    put(MANIFEST, JSON.stringify(manifest))
    release()
    packaged = []
    await refused(["update", "one"], "no record of what was installed")
    expect(await installs(["updates"])).toContain("Need your decision")
    await installs(["update", "one", "--overwrite"])
    expect(json(MANIFEST).files[ONE]).toBeDefined()
    expect(await installs(["updates"])).toContain("Nothing to update.")
  })

  it("the button of shadcn init counts as not edited, also without a recorded hash", async () => {
    await installs(["install", "two"])
    const manifest = json(MANIFEST)
    delete manifest.files
    put(MANIFEST, JSON.stringify(manifest))
    releaseTwo()
    put(BUTTON, TEMPLATE_BUTTON)
    expect(await installs(["updates"])).toContain(`${BUTTON}  not edited here`)
    await installs(["update", "two", "--keep", TWO])
    expect(get(BUTTON)).toBe("button, newer\n")
  })

  it("a failed update puts everything back", async () => {
    await installs(["install", "one", "two"])
    release()
    releaseTwo()
    ITEMS.two.deps = ["pkg-two", "pkg-new"]
    const before = tree()
    const r = await ui(["update", "one", "two"], { packages: () => ({ status: 1, output: "npm error" }) })
    expect(r.code).toBe(1)
    expect(r.text).toContain("Update failed:")
    expect(changes(before)).toEqual([])
    expect(fs.existsSync(at(LOCK))).toBe(false)
  })

  it("takes only ids that are installed, and needs a record", async () => {
    await refused(["update", "one"], "Nothing is recorded")
    await refused(["updates"], "Nothing is recorded")
    await installs(["install", "one"])
    packaged = []
    await refused(["update", "two"], "two is not recorded as installed here")
    await refused(["update"], "Give the ids")
    await refused(["update", "one", "--replace"], "Unknown flag")
  })

  it("an installed item can be updated whatever its status is now, and a removed one is named", async () => {
    await installs(["install", "draft", "one", "--include-experimental"])
    ITEMS.draft = { files: { "src/registry/components/draft/draft.tsx": "draft, newer\n" }, status: "deprecated", version: "1.1.0" }
    await installs(["update", "draft"])
    delete ITEMS.one
    expect(await installs(["updates"])).toContain("No longer in the registry, so not checked: one.")
    await refused(["update", "one"], "no longer in the registry")
    expect(get(ONE)).toBe(ONE_TEXT)
  })

  it("never repaints an app", async () => {
    await installs(["install", "app-providers"])
    await installs(["install", "calm-theme"])
    const mine = get("src/index.css").replace(/--primary:[^;]+;/g, "--primary: red;")
    put("src/index.css", mine)
    await installs(["update", "calm-theme", "app-providers"])
    expect(get("src/index.css")).toBe(mine)
    await installs(["update", "calm-theme", "--overwrite"])
    expect(get("src/index.css")).toBe(mine)
  })

  it("an older registry is called older, and replaces nothing without --overwrite", async () => {
    release()
    await installs(["install", "one", "two"])
    ITEMS.one = structuredClone(original.one)
    const report = await installs(["updates"])
    expect(report).toContain("OLDER")
    expect(report).toContain("installed v1.1.0, here v1.0.0")
    expect(report).not.toContain("has a newer one")
    expect(report).not.toMatch(/update [^\n]*\bone\b[^\n]*--dry-run/)
    packaged = []
    await refused(["update", "one", "two"], "OLDER", "installed v1.1.0, here v1.0.0", "--overwrite", "update two")
    const before = tree()
    expect(await installs(["update", "one", "--dry-run"])).toContain("OLDER")
    expect(changes(before)).toEqual([])
    await installs(["update", "two"])
    expect(json(MANIFEST).items.one.version).toBe("1.1.0")
    expect(await installs(["update", "one", "--overwrite"])).toContain("Downgraded")
    expect(get(ONE)).toBe(ONE_TEXT)
    expect(json(MANIFEST).items.one.version).toBe("1.0.0")
  })

  it("an older version with the very same files is not recorded either", async () => {
    ITEMS.one.version = "1.1.0"
    await installs(["install", "one"])
    ITEMS.one.version = "1.0.0"
    packaged = []
    await refused(["update", "one"], "OLDER")
  })

  it("every suggested command keeps --cwd, --registry and the other flags", async () => {
    await installs(["install", "one", "two", "draft", "--include-experimental"])
    release()
    releaseTwo()
    put(BUTTON, "my button\n")
    const flags = ["--cwd", app, "--registry", "http://other.test/r", "--include-experimental"]
    const commands = (text: string) => text.match(/node \S*ui\.mjs (update|install) [^\n]*/g) ?? []
    for (const argv of [["updates"], ["update", "one", "two", "--dry-run"], ["install", "two", "--dry-run"]]) {
      const r = await ui([...argv, ...flags], { cwd: temp })
      const found = commands(r.text)
      if (argv[0] !== "install") expect(found.length, r.text).toBeGreaterThan(0)
      for (const line of found) for (const part of [`--cwd ${app}`, "--registry http://other.test/r", "--include-experimental"]) expect(line).toContain(part)
    }
    const r = await ui(["install", "two", ...flags], { cwd: temp })
    expect(commands(r.text)[0]).toContain(`--cwd ${app}`)
  })

  it("a kept file stays on record with its change notes, until it matches the registry", async () => {
    await installs(["install", "one"])
    release()
    put(ONE, "my merged one\n")
    await installs(["update", "one", "--keep", ONE])
    const report = await installs(["updates"])
    expect(report).toContain("kept with --keep at an update from v1.0.0")
    expect(report).toContain("one 1.1.0: pass the new prop")
    await installs(["update", "one"])
    expect(await installs(["updates"])).toContain("pass the new prop")
    put(ONE, "export const one = 2\n")
    expect(await installs(["updates"])).not.toContain("pass the new prop")
    await installs(["update", "one"])
    expect(json(MANIFEST).kept).toBeUndefined()
  })

  it("a file that is not in the app's record is not added, nor its package, while the item has the same version", async () => {
    await installs(["install", "app-providers"])
    const manifest = json(MANIFEST)
    manifest.items["app-providers"].files = [PROVIDER]
    delete manifest.files[SONNER]
    put(MANIFEST, JSON.stringify(manifest))
    fs.rmSync(at(SONNER))
    put("package.json", JSON.stringify({ name: "app", dependencies: {} }))
    ITEMS["app-providers"].files = { [PROVIDER]: "our provider\n", [SONNER]: 'import "pkg-toast"\n' }
    packaged = []
    const report = await installs(["updates"])
    expect(report).toContain("Not in this app's record")
    expect(report).toContain(SONNER)
    expect(report).not.toContain("pkg-toast")
    expect(report).toContain("Nothing to update.")
    await installs(["update", "app-providers"])
    expect(fs.existsSync(at(SONNER))).toBe(false)
    expect(packaged).toEqual([])
    expect(json(MANIFEST).items["app-providers"].files).toEqual([PROVIDER])
  })

  it("a new file of a newer version is added with its package", async () => {
    await installs(["install", "one"])
    release({ files: { [ONE]: 'import "./helper"\n', [HELPER]: 'import "pkg-new"\n' }, deps: ["pkg-new"] })
    packaged = []
    await installs(["update", "one"])
    expect(fs.existsSync(at(HELPER))).toBe(true)
    expect(packaged.flat()).toContain("pkg-new")
  })

  it("a primitive's note counts from the day it was installed", () => {
    const at = { version: "base-nova", installedAt: "2026-12-10" }
    expect(newerChanges([{ version: "2026-12-09", note: "a" }, { version: "2026-12-10", note: "b" }], at).map((c) => c.note)).toEqual(["b"])
    expect(newerChanges([{ version: "1.9.0", note: "a" }, { version: "1.10.0", note: "b" }], { version: "1.9.0", installedAt: "" }).map((c) => c.note)).toEqual(["b"])
    expect(newerChanges(undefined, at)).toEqual([])
  })
})

// ================================================================ --json
describe("output without --json stays exactly as it was", () => {
  const original = structuredClone(ITEMS)
  afterEach(() => {
    for (const id of Object.keys(ITEMS)) delete ITEMS[id]
    Object.assign(ITEMS, structuredClone(original))
  })
  /** stdout, stderr and the exit code, apart. */
  async function exact(argv: string[], over: Parameters<typeof ui>[1] = {}) {
    let out = ""
    let err = ""
    const { code } = await ui(argv, { out: (s) => (out += `${s}\n`), err: (s) => (err += `${s}\n`), ...over })
    return { code, out, err }
  }
  const release = () => {
    ITEMS.one = { files: { [ONE]: "export const one = 2\n" }, version: "1.1.0", changes: [{ version: "1.1.0", note: "pass the new prop" }] }
    ITEMS.two = { files: { [TWO]: "two, newer\n", [BUTTON]: "button\n" }, deps: ["pkg-two"], version: "1.2.0" }
  }

  it("install: dry run, success, refusal, usage error and a failed install", async () => {
    expect(await exact(["install", "two", "--dry-run"])).toMatchInlineSnapshot(`
      {
        "code": 0,
        "err": "",
        "out": "Would install two:
        files: 2 new, 0 would be overwritten, 0 in conflict, 0 unchanged
        new: src/components/ui/button.tsx, src/registry/components/two/two.tsx
        stylesheet: src/index.css. Would apply the Calm theme over shadcn's default colours.
        components.json: add the @personal-ui registry (http://registry.test/r/{name}.json)
        record: personal-ui.manifest.json
        packages: npm install -- pkg-two (may change package.json, package-lock.json and node_modules; not tried here)
      Nothing was changed.
      ",
      }
    `)
    expect(await exact(["install", "two"], { packages: () => ({ status: 1, output: "npm error 404" }) })).toMatchInlineSnapshot(`
      {
        "code": 1,
        "err": "ui: Install failed: npm install -- pkg-two failed:
      npm error 404
      The files this command changed are back as they were.
      node_modules may still differ, and package scripts that ran are not undone: run npm install.
      ",
        "out": "",
      }
    `)
    expect(await exact(["install", "two"])).toMatchInlineSnapshot(`
      {
        "code": 0,
        "err": "",
        "out": "Installed two.
      2 files created, 0 replaced. Recorded in personal-ui.manifest.json.
      Applied the Calm theme (this app still had shadcn's default colours).
      Next: node scripts/ui.mjs info two
      ",
      }
    `)
    put(BUTTON, "my button\n")
    expect(await exact(["install", "two", "--dry-run"])).toMatchInlineSnapshot(`
      {
        "code": 0,
        "err": "",
        "out": "Would install two:
        files: 0 new, 0 would be overwritten, 1 in conflict, 1 unchanged
        in conflict: src/components/ui/button.tsx
        (they differ from the registry's version, and installing needs --overwrite for these; only do that if nobody edited them by hand)
        Edited in this app, or installed before this was recorded: src/components/ui/button.tsx.
      Nothing was changed.
      ",
      }
    `)
    expect(await exact(["install", "two"])).toMatchInlineSnapshot(`
      {
        "code": 1,
        "err": "ui: Nothing was installed.
      These existing files differ from the registry's version: src/components/ui/button.tsx.
      Edited in this app, or installed before this was recorded: src/components/ui/button.tsx.
      Compare them (for example: npx shadcn@4.24.1 add @personal-ui/<id> --diff <path>). To replace them, and lose what was edited there, re-run: node scripts/ui.mjs install two --overwrite
      ",
        "out": "",
      }
    `)
    expect(await exact(["install", "two", "--dryrun"])).toMatchInlineSnapshot(`
      {
        "code": 1,
        "err": "ui: Unknown flag --dryrun. Did you mean --dry-run?
      See: node scripts/ui.mjs help
      Nothing was changed.
      ",
        "out": "",
      }
    `)
  })

  it("updates and update: report, dry run, refusal and success", async () => {
    await installs(["install", "one", "two"])
    release()
    put(BUTTON, "my button\n")
    ITEMS.two.files[BUTTON] = "button, newer\n"
    expect(await exact(["updates"])).toMatchInlineSnapshot(`
      {
        "code": 0,
        "err": "",
        "out": "Compared 4 installed items with http://registry.test/r/{name}.json.

      Can be updated (nothing edited here would be touched):
        one  v1.0.0 -> v1.1.0
            src/registry/components/one/one.tsx  not edited here, the registry has a newer one: safe to replace

      Need your decision (edited here, or not known to be unedited):
        two  v1.0.0 -> v1.2.0
            src/registry/components/two/two.tsx  not edited here, the registry has a newer one: safe to replace
            src/components/ui/button.tsx  edited here AND changed in the registry
        button  v1.0.0
            src/components/ui/button.tsx  edited here AND changed in the registry

      Change notes to read (newer than what is installed, or than a file you kept):
        one 1.1.0: pass the new prop

      Up to date: calm-theme.

      Next: node scripts/ui.mjs update one two button --dry-run
      Nothing was changed.
      ",
      }
    `)
    expect(await exact(["update", "one", "two", "--dry-run"])).toMatchInlineSnapshot(`
      {
        "code": 0,
        "err": "",
        "out": "Dry run: node scripts/ui.mjs update one two
      Would replace:
        src/registry/components/one/one.tsx  not edited here, the registry has a newer one: safe to replace
        src/registry/components/two/two.tsx  not edited here, the registry has a newer one: safe to replace
      Not replaced, 1 file:
        src/components/ui/button.tsx  edited here AND changed in the registry
      They are part of, or needed by: two.
      Updating the rest of an item without them could break it, so nothing is updated. Choose:
        1. Look at the difference: npx shadcn@4.24.1 add <name> --diff <file>. Merge by hand what you want, then keep your file: node scripts/ui.mjs update one two --keep src/components/ui/button.tsx
        2. Take the registry's version and lose the edits (check git log and git status first): node scripts/ui.mjs update one two --overwrite
        3. Update only what does not need them: node scripts/ui.mjs update one
      Record: personal-ui.manifest.json
      Change notes:
        one 1.1.0: pass the new prop
      Nothing was changed.
      ",
      }
    `)
    expect(await exact(["update", "one", "two"])).toMatchInlineSnapshot(`
      {
        "code": 1,
        "err": "ui: Nothing was updated.
      Not replaced, 1 file:
        src/components/ui/button.tsx  edited here AND changed in the registry
      They are part of, or needed by: two.
      Updating the rest of an item without them could break it, so nothing is updated. Choose:
        1. Look at the difference: npx shadcn@4.24.1 add <name> --diff <file>. Merge by hand what you want, then keep your file: node scripts/ui.mjs update one two --keep src/components/ui/button.tsx
        2. Take the registry's version and lose the edits (check git log and git status first): node scripts/ui.mjs update one two --overwrite
        3. Update only what does not need them: node scripts/ui.mjs update one
      Change notes:
        one 1.1.0: pass the new prop
      ",
        "out": "",
      }
    `)
    expect(await exact(["update", "one"])).toMatchInlineSnapshot(`
      {
        "code": 0,
        "err": "",
        "out": "Updated one.
      0 files created, 1 replaced (src/registry/components/one/one.tsx). Recorded in personal-ui.manifest.json.
      Kept files and change notes:
        one 1.1.0: pass the new prop
      Now run this app's build and tests, and read git diff.
      ",
      }
    `)
  })
})

describe("--json", () => {
  const original = structuredClone(ITEMS)
  afterEach(() => {
    for (const id of Object.keys(ITEMS)) delete ITEMS[id]
    Object.assign(ITEMS, structuredClone(original))
  })
  const HELPER = "src/registry/components/one/helper.ts"
  /** Run with --json: stdout must be exactly one document, and the exit code the same as without. */
  async function doc(argv: string[], over: Parameters<typeof ui>[1] = {}) {
    let out = ""
    let err = ""
    const { code } = await ui([...argv, "--json"], { out: (s) => (out += `${s}\n`), err: (s) => (err += `${s}\n`), ...over })
    const result = JSON.parse(out)
    expect(result).toMatchObject({ schema: "personal-ui/result@1", command: argv[0] })
    return { code, err, result }
  }
  const release = () => {
    ITEMS.one = { files: { [ONE]: "export const one = 2\n", [HELPER]: "helper\n" }, version: "1.1.0", changes: [{ version: "1.1.0", note: "pass the new prop" }] }
    ITEMS.two = { files: { [TWO]: "two, newer\n", [BUTTON]: "button, newer\n" }, deps: ["pkg-two"], version: "1.2.0" }
    ITEMS.button = { files: { [BUTTON]: "button, newer\n" }, level: "primitive" }
  }

  it("install: a dry run and a success, with versions, files and packages", async () => {
    const before = tree()
    const dry = await doc(["install", "two", "--dry-run"])
    expect(changes(before)).toEqual([])
    expect(dry.code).toBe(0)
    expect(dry.err).toBe("")
    expect(dry.result).toMatchObject({
      outcome: "dry-run",
      changed: false,
      registry: `${REGISTRY}{name}.json`,
      ids: ["two"],
      replace: [],
      conflicts: [],
      wouldRefuse: null,
      packages: [{ manager: "npm", name: "pkg-two", range: null }],
      componentsJson: true,
      record: true,
    })
    // The theme and the primitive that come along are items of the install too.
    expect(dry.result.items).toEqual([
      { id: "calm-theme", status: "setup", installed: null, available: "2.0.0", requested: false },
      { id: "two", status: "approved", installed: null, available: "1.0.0", requested: true },
      { id: "button", status: "approved", installed: null, available: "1.0.0", requested: false },
    ])
    expect([...dry.result.create].sort()).toEqual([BUTTON, TWO])
    const done = await doc(["install", "two"])
    expect(done.code).toBe(0)
    expect(done.result).toMatchObject({ outcome: "ok", changed: true, create: dry.result.create })
    expect(get(TWO)).toBe("two\n")
    expect((await doc(["install", "two"])).result).toMatchObject({ outcome: "ok", changed: false, unchanged: 2, items: [{ id: "two", installed: "1.0.0", available: "1.0.0" }, { id: "button" }] })
  })

  it("--expect writes only what the dry run named, even when the registry has changed under the same version", async () => {
    const { digest } = (await doc(["install", "two", "--dry-run"])).result
    expect(digest).toMatch(/^[0-9a-f]{64}$/)
    ITEMS.two = { ...ITEMS.two, files: { ...ITEMS.two.files, [TWO]: "two, swapped\n" } }
    const before = tree()
    const refused = await doc(["install", "two", "--expect", digest])
    expect(refused.code).toBe(1)
    expect(refused.result).toMatchObject({ reason: "changed", changed: false })
    expect(changes(before)).toEqual([])
    const again = (await doc(["install", "two", "--dry-run"])).result.digest
    expect((await doc(["install", "two", "--expect", again])).result).toMatchObject({ outcome: "ok", changed: true })
    expect(get(TWO)).toBe("two, swapped\n")
  })

  /** `one` installed, and a newer one in the registry: what `update --expect` starts from. */
  const updatable = async (...flags: string[]) => {
    await installs(["install", "one"])
    ITEMS.one = { files: { [ONE]: "export const one = 2\n" }, version: "1.1.0" }
    return (await doc(["update", "one", "--dry-run", ...flags])).result.digest as string
  }
  /** An update that must be refused for `reason`, and leave every byte. */
  async function notUpdated(argv: string[], reason: string) {
    const before = tree()
    const { code, result } = await doc(["update", "one", ...argv])
    expect(code).toBe(1)
    expect(result).toMatchObject({ outcome: "refused", reason, changed: false })
    expect(changes(before)).toEqual([])
  }

  it("update --expect applies what the dry run named, also on a later day", async () => {
    const digest = await updatable()
    const { result } = await doc(["update", "one", "--expect", digest], { today: () => "2026-12-28" })
    expect(result).toMatchObject({ outcome: "ok", changed: true })
    expect(json(MANIFEST).items.one).toMatchObject({ version: "1.1.0", installedAt: "2026-12-28" })
  })

  it.each<[string, () => void]>([
    ["a file", () => (ITEMS.one.files[ONE] = "export const one = 3\n")],
    ["only a version", () => (ITEMS.one.version = "1.2.0")],
    ["only a status", () => (ITEMS.one.status = "experimental")],
  ])("update --expect refuses a registry that changed %s after the dry run", async (_name, change) => {
    const digest = await updatable()
    change()
    await notUpdated(["--expect", digest], "changed")
  })

  it("update --expect refuses a version-only release that changes again, where no file is written", async () => {
    await installs(["install", "one"])
    ITEMS.one = { ...ITEMS.one, version: "1.1.0" }
    const { digest } = (await doc(["update", "one", "--dry-run"])).result
    ITEMS.one.version = "1.2.0"
    await notUpdated(["--expect", digest], "changed")
    expect(json(MANIFEST).items.one.version).toBe("1.0.0")
  })

  it("update --expect does not overwrite an edit made after the dry run", async () => {
    const digest = await updatable()
    put(ONE, "my one\n")
    await notUpdated(["--expect", digest], "conflicts")
  })

  it.each([
    ["a file the dry run would have replaced as unedited", "my one\n"],
    ["a file that was edited already at the dry run", "my one, edited again\n"],
  ])("update --overwrite --expect does not overwrite a later edit: %s", async (name, later) => {
    await installs(["install", "one"])
    if (name.includes("already")) put(ONE, "my one\n")
    ITEMS.one = { files: { [ONE]: "export const one = 2\n" }, version: "1.1.0" }
    const { digest } = (await doc(["update", "one", "--overwrite", "--dry-run"])).result
    put(ONE, later)
    await notUpdated(["--overwrite", "--expect", digest], "changed")
    expect(get(ONE)).toBe(later)
  })

  it("update --expect still protects a conflict that the dry run showed", async () => {
    await installs(["install", "one"])
    put(ONE, "my one\n")
    ITEMS.one = { files: { [ONE]: "export const one = 2\n" }, version: "1.1.0" }
    const { digest } = (await doc(["update", "one", "--dry-run"])).result
    await notUpdated(["--expect", digest], "conflicts")
  })

  it("update --expect still blocks a downgrade", async () => {
    ITEMS.one = { ...ITEMS.one, version: "1.1.0" }
    await installs(["install", "one"])
    ITEMS.one = { files: { [ONE]: "older\n" }, version: "1.0.0" }
    const { digest } = (await doc(["update", "one", "--dry-run"])).result
    await notUpdated(["--expect", digest], "downgrade")
  })

  it.each<[string, () => void | { status: number; output: string }]>([
    ["fails", () => ({ status: 1, output: "npm error 404" })],
    // The signal that the terminal closed, as the process would get it.
    ["is interrupted", () => void process.emit("SIGHUP", "SIGHUP")],
  ])("update --expect that %s in the middle puts every file back", async (_name, packages) => {
    await installs(["install", "one"])
    ITEMS.one = { files: { [ONE]: "export const one = 2\n" }, deps: ["pkg-new"], version: "1.1.0" }
    const { digest } = (await doc(["update", "one", "--dry-run"])).result
    const before = tree()
    const { code, result } = await doc(["update", "one", "--expect", digest], { packages })
    expect(code).toBe(1)
    expect(result).toMatchObject({ outcome: "failed", changed: false, notRestored: [], packagesStarted: true })
    expect(changedFiles(before).filter((f) => !f.startsWith("node_modules"))).toEqual([])
    expect(fs.existsSync(at(LOCK))).toBe(false)
  })

  it("update --expect keeps an edit made while it runs, and takes back what it had written", async () => {
    await installs(["install", "one"])
    const HELP = "src/registry/components/one/helper.ts"
    ITEMS.one = { files: { [ONE]: "export const one = 2\n", [HELP]: "helper\n" }, deps: ["pkg-new"], version: "1.1.0" }
    const { digest } = (await doc(["update", "one", "--dry-run"])).result
    const pkg = get("package.json")
    // The new file is written first, then the edited one is found to have changed.
    const { code, result } = await doc(["update", "one", "--expect", digest], { packages: () => put(ONE, "my one\n") })
    expect(code).toBe(1)
    expect(result).toMatchObject({ outcome: "failed", changed: false, notRestored: [] })
    expect(result.message).toContain(`${ONE} was changed by something else`)
    expect(get(ONE)).toBe("my one\n")
    expect(fs.existsSync(at(HELP))).toBe(false)
    expect(get("package.json")).toBe(pkg)
    expect(json(MANIFEST).items.one.version).toBe("1.0.0")
  })

  it("install: a conflict is reported by the dry run and refused by the install, which changes nothing", async () => {
    put(BUTTON, "my button\n")
    const before = tree()
    const conflict = { file: BUTTON, state: "unknown", editedSinceInstall: null, keptSince: null }
    const dry = await doc(["install", "two", "--dry-run"])
    expect(dry.code).toBe(0)
    expect(dry.result).toMatchObject({ outcome: "dry-run", conflicts: [conflict], wouldRefuse: "conflicts" })
    const real = await doc(["install", "two"])
    expect(real.code).toBe(1)
    expect(real.result).toMatchObject({ outcome: "refused", reason: "conflicts", changed: false, conflicts: [conflict] })
    expect(real.result.message).toContain("Nothing was installed.")
    expect(real.err).toBe(`ui: ${real.result.message}\n`)
    expect(changes(before)).toEqual([])
  })

  it("updates: every item with its group, status, versions, files and change notes", async () => {
    await installs(["install", "one", "two", "draft", "--include-experimental"])
    release()
    put(TWO, "my two\n")
    const before = tree()
    const { code, result } = await doc(["updates"])
    expect(changes(before)).toEqual([])
    expect(code).toBe(0)
    expect(result).toMatchObject({ outcome: "ok", changed: false, notes: [{ id: "one", version: "1.1.0", note: "pass the new prop" }], notRecorded: [], leftovers: [], dropped: [], added: [] })
    const item = (id: string) => result.items.find((i: { id: string }) => i.id === id)
    expect(item("one")).toEqual({
      id: "one",
      group: "update",
      status: "approved",
      installed: "1.0.0",
      available: "1.1.0",
      files: [
        { file: ONE, state: "update", editedSinceInstall: false, keptSince: null },
        { file: HELPER, state: "missing", editedSinceInstall: null, keptSince: null },
      ],
    })
    expect(item("two")).toMatchObject({ group: "decide", files: [{ file: TWO, state: "both", editedSinceInstall: true }, { file: BUTTON, state: "update" }] })
    expect(item("draft")).toMatchObject({ group: "current", status: "experimental", files: [] })
  })

  it("update: the dry run, the refusal, and the success with a kept file", async () => {
    await installs(["install", "one", "two"])
    release()
    put(TWO, "my two\n")
    const before = tree()
    const dry = await doc(["update", "one", "two", "--dry-run"])
    expect(dry.code).toBe(0)
    expect(dry.result).toMatchObject({ outcome: "dry-run", wouldRefuse: "conflicts", conflicts: [{ file: TWO, state: "both" }], blocked: ["two"], free: ["one"], create: [HELPER] })
    const real = await doc(["update", "one", "two"])
    expect(real.code).toBe(1)
    expect(real.result).toMatchObject({ outcome: "refused", reason: "conflicts", changed: false, blocked: ["two"], conflicts: [{ file: TWO }] })
    expect(changes(before)).toEqual([])
    const done = await doc(["update", "one", "two", "--keep", TWO])
    expect(done.code).toBe(0)
    expect(done.result).toMatchObject({ outcome: "ok", changed: true, conflicts: [], skipped: [{ file: TWO, why: "keep", state: "both" }], create: [HELPER] })
    expect(done.result.replace.map((f: { file: string }) => f.file).sort()).toEqual([BUTTON, ONE].sort())
    expect(get(TWO)).toBe("my two\n")
  })

  it("an older registry is refused as a downgrade, with the versions", async () => {
    release()
    await installs(["install", "one"])
    ITEMS.one = structuredClone(original.one)
    const before = tree()
    const { code, result } = await doc(["update", "one"])
    expect(code).toBe(1)
    expect(result).toMatchObject({ outcome: "refused", reason: "downgrade", downgrades: [{ id: "one", installed: "1.1.0", available: "1.0.0" }] })
    expect(changes(before)).toEqual([])
    expect((await doc(["updates"])).result.items.find((i: { id: string }) => i.id === "one")).toMatchObject({ group: "older" })
  })

  it("a failed package step is undone, and says so", async () => {
    const before = tree()
    const { code, result } = await doc(["install", "two"], { packages: () => ({ status: 1, output: "npm error 404" }) })
    expect(code).toBe(1)
    expect(result).toMatchObject({ outcome: "failed", reason: "other", changed: false, notRestored: [], packagesStarted: true, ids: ["two"] })
    expect(result.message).toContain("Install failed:")
    expect(changes(before)).toEqual([])
  })

  it.each<[string, string[], string, string]>([
    ["a mistyped flag", ["install", "one", "--dryrun"], "refused", "usage"],
    ["no ids", ["update"], "refused", "usage"],
    ["an unknown item", ["install", "onne"], "refused", "other"],
    ["nothing recorded", ["updates"], "refused", "other"],
    ["a registry that answers 404", ["install", "one", "--registry", "http://registry.test/nothing"], "error", "registry"],
  ])("%s is one document too", async (_name, argv, outcome, reason) => {
    const before = tree()
    const { code, err, result } = await doc(argv)
    expect(code).toBe(1)
    expect(result).toMatchObject({ outcome, reason, changed: false })
    expect(err).toContain(result.message)
    expect(changes(before)).toEqual([])
  })

  it("a lock held by another install is said to be that", async () => {
    put(LOCK, "somebody else's\n")
    expect((await doc(["install", "one"])).result).toMatchObject({ outcome: "refused", reason: "locked" })
  })

  it("--verbose and --stats go to stderr", async () => {
    const { err } = await doc(["install", "two", "--verbose", "--stats"])
    expect(err).toContain("✔ Done")
    expect(err).toContain("an estimate")
  })

  it("more than 64 KB through a pipe arrives whole", () => {
    // The real entry point, which ends with process.exit. A long usage error is the cheapest large document.
    const long = "x".repeat(60_000)
    const r = spawnSync(process.execPath, [path.join(import.meta.dirname, "../../scripts/ui.mjs"), "install", "--json", `--a${long}`, `--b${long}`], { encoding: "utf8", cwd: app })
    expect(r.status).toBe(1)
    expect(r.stdout.length).toBeGreaterThan(120_000)
    expect(JSON.parse(r.stdout)).toMatchObject({ outcome: "refused", reason: "usage" })
  })
})
