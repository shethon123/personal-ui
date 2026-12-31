/**
 * Builds the registry from the source tree.
 *
 *   node scripts/build-registry.ts            write registry.json and the catalog index
 *   node scripts/build-registry.ts --check    exit 1 if any health check fails
 *
 * Inputs : src/registry/{components,blocks,layouts}/<id>/meta.json and the item's source files
 *          src/registry/patterns/<id>/pattern.json and example.tsx (recipes: described and shown, never installed)
 * Outputs: registry.json (shadcn schema; `shadcn build` turns it into public/r/*.json)
 *          src/catalog/registry-index.generated.json (compact index + health report)
 *
 * meta.json holds only descriptive fields. Everything mechanical (npm dependencies,
 * shadcn dependencies, dependencies on other items, public props, health) is derived
 * from the source so it cannot drift.
 */
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import ts from "typescript"

import { brokenOnInstall, itemOf, moduleUses } from "./import-rules.ts"
import { PATTERN_LISTS, patternProblems, type PatternText } from "./pattern-rules.ts"
import { SHADCN } from "./ui.mjs"

const ROOT = process.cwd()
const ITEM_ROOTS = ["src/registry/components", "src/registry/blocks", "src/registry/layouts"]
const PATTERNS_DIR = "src/registry/patterns"
const PRIMITIVES_FILE = "src/registry/primitives.json"
const CATEGORIES_FILE = "src/registry/categories.json"
const NAMESPACE = "@personal-ui"
const BASE_URL = process.env.REGISTRY_BASE_URL ?? "http://localhost:5173/r"
const THEME_ITEM = "calm-theme"
const PROVIDERS_ITEM = "app-providers"

/**
 * Our own files that items share, each with the one registry item that delivers it: what uses the file depends on that item.
 * Every hook of ours is here, and every primitive we changed (`customized` in PRIMITIVES_FILE).
 */
const OWNERS: Record<string, string> = {
  "src/components/ui/button.tsx": "button",
  "src/components/ui/checkbox.tsx": "checkbox",
  "src/components/ui/command.tsx": "command",
  "src/components/ui/input.tsx": "input",
  "src/components/ui/input-group.tsx": "input-group",
  "src/components/ui/radio-group.tsx": "radio-group",
  "src/components/ui/scroll-area.tsx": "scroll-area",
  "src/components/ui/select.tsx": "select",
  "src/components/ui/slider.tsx": "slider",
  "src/components/ui/sonner.tsx": PROVIDERS_ITEM, // It needs our theme provider.
  "src/components/ui/switch.tsx": "switch",
  "src/components/ui/tabs.tsx": "tabs",
  "src/components/ui/textarea.tsx": "textarea",
  "src/components/ui/toggle.tsx": "toggle",
  "src/hooks/use-element-width.ts": "use-element-width",
  "src/hooks/use-mobile.ts": "use-mobile",
  "src/hooks/use-modal-guard.ts": "use-modal-guard",
}
/**
 * Those that shadcn's own items bring to the same path: its sidebar brings use-mobile and input, input-group brings input and
 * textarea, toggle-group brings toggle, and many bring button. The last one written stays, so ours depends on shadcn's, which
 * puts it last. Not input-group: shadcn's needs button, so it would be written after ours. Only shadcn's command and combobox
 * bring it, and no item may depend on those (tests/registry/distribution.test.ts).
 */
const ALSO_FROM_SHADCN = new Set(["button", "input", "textarea", "toggle", "use-mobile"])
/** Packages every shadcn project already has, so items need not declare them. */
const TEMPLATE_PACKAGES = new Set(["react", "react-dom", "lucide-react", "class-variance-authority", "clsx", "tailwind-merge", "@base-ui/react"])
const STATUSES = ["experimental", "approved", "deprecated"]
const PLATFORMS = ["web", "electron"]
/** primitive: a shadcn/ui element. composite: primitives combined. layout: shell or structure. template: a complete example. */
const LEVELS = ["primitive", "composite", "layout", "template"]
const STATES = ["default", "loading", "empty", "error", "disabled", "no-results", "selected", "readonly", "open", "invalid"]
const REQUIRED_META = ["id", "title", "category", "level", "summary", "tags", "platforms", "status", "version", "registryItem", "source", "license", "exports"] as const

type Meta = {
  id: string
  title: string
  category: string
  level: string
  /** One sentence: the problem this solves. */
  purpose?: string
  /** When to reach for it. */
  scenarios?: string[]
  /** States the component renders or accepts (see STATES). */
  states?: string[]
  summary: string
  tags: string[]
  keywords?: string[]
  platforms: string[]
  status: string
  version: string
  registryItem: string
  source: string
  license: string
  /** Template and layout items name a full-page preview route. Components get `preview/<id>` from their story. */
  previews?: { label: string; route: string }[]
  exports: string[]
  changes?: Change[]
}
/** What an app must know or do about one version; a primitive has no version, so its `version` is the date. */
type Change = { version: string; note: string }
type Check = { id: string; item: string | null; status: "pass" | "warn" | "fail"; detail: string }
type PropInfo = { name: string; type: string; required: boolean; description: string }

const read = (p: string) => fs.readFileSync(path.join(ROOT, p), "utf8")
const exists = (p: string) => fs.existsSync(path.join(ROOT, p))
const checks: Check[] = []
const record = (id: string, item: string | null, status: Check["status"], detail: string) => checks.push({ id, item, status, detail })

function walk(dir: string): string[] {
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const p = `${dir}/${e.name}`
    return e.isDirectory() ? walk(p) : [p]
  })
}

// Categories are defined once, in CATEGORIES_FILE (also read by the catalog). Foundations hold pages, not items.
type Taxonomy = { groups: { id: string; label: string; pages?: boolean; categories: { id: string; label: string }[] }[] }
const taxonomy = JSON.parse(read(CATEGORIES_FILE)) as Taxonomy
const itemGroups = taxonomy.groups.filter((g) => !g.pages)
const CATEGORY_IDS = itemGroups.flatMap((g) => g.categories.map((c) => c.id))
const groupOf = (category: string) => itemGroups.find((g) => g.categories.some((c) => c.id === category))?.id ?? null
function checkChanges(id: string, changes: unknown, version: RegExp) {
  const ok = Array.isArray(changes) && changes.every((c) => version.test(c?.version) && typeof c?.note === "string" && c.note.trim())
  if (changes !== undefined && !ok) record("metadata-valid", id, "fail", `changes must be a list of { version, note }, with a version like ${version.source}`)
}
const checkCategory = (id: string, category: string) =>
  CATEGORY_IDS.includes(category)
    ? record("category-valid", id, "pass", `category "${category}"`)
    : record("category-valid", id, "fail", `category "${category}" is not defined in ${CATEGORIES_FILE} (known: ${CATEGORY_IDS.join(", ")})`)
/** Categories that hold items, in taxonomy order. */
const orderedCategories = (used: string[]) => CATEGORY_IDS.filter((c) => used.includes(c))

const pkg = JSON.parse(read("package.json")) as { dependencies: Record<string, string>; devDependencies: Record<string, string> }
const versionOf = (name: string) => pkg.dependencies[name] ?? pkg.devDependencies[name]

// ---------------------------------------------------------------- discover
type Item = { dir: string; kind: "component" | "block" | "layout"; meta: Meta; sources: string[] }
const items: Item[] = []
for (const root of ITEM_ROOTS) {
  if (!exists(root)) continue
  for (const entry of fs.readdirSync(path.join(ROOT, root), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    const dir = `${root}/${entry.name}`
    const metaPath = `${dir}/meta.json`
    if (!exists(metaPath)) {
      record("metadata-present", entry.name, "fail", `${metaPath} is missing`)
      continue
    }
    const meta = JSON.parse(read(metaPath)) as Meta
    const sources = walk(dir).filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith("/example.tsx")).sort()
    checkCategory(meta.id ?? entry.name, meta.category)
    items.push({ dir, kind: root.endsWith("layouts") ? "layout" : root.endsWith("components") ? "component" : "block", meta, sources })
  }
}
items.sort((a, b) => a.meta.id.localeCompare(b.meta.id))
// Components are previewed by their story (src/catalog/stories), so their preview route is derived, not written in meta.json.
for (const item of items) if (item.kind === "component") item.meta.previews = [{ label: "Default", route: `preview/${item.meta.id}` }]

// ---------------------------------------------------------------- preview routes
const appSource = read("src/catalog/routes.ts")
const previewBlock = appSource.slice(appSource.indexOf("const PREVIEWS"), appSource.indexOf("}\n", appSource.indexOf("const PREVIEWS")))
const previewRoutes = new Set([...previewBlock.matchAll(/^\s*"?([a-z0-9-]+)"?\s*:/gm)].map((m) => m[1]))

// ---------------------------------------------------------------- stories (component previews)
const STORIES_DIR = "src/catalog/stories"
const storyIds = new Set(walk(STORIES_DIR).filter((f) => f.endsWith(".tsx")).flatMap((f) => [...read(f).matchAll(/\bstory\("([a-z0-9-]+)"/g)].map((m) => m[1])))

// ---------------------------------------------------------------- TypeScript program (for exports and props)
const tsconfigPath = path.join(ROOT, "tsconfig.app.json")
const parsed = ts.parseJsonConfigFileContent(ts.readConfigFile(tsconfigPath, ts.sys.readFile).config, ts.sys, ROOT)
const program = ts.createProgram(parsed.fileNames, { ...parsed.options, noEmit: true })
const checker = program.getTypeChecker()

function exportsOf(barrel: string) {
  const sf = program.getSourceFile(path.join(ROOT, barrel))
  const sym = sf && checker.getSymbolAtLocation(sf)
  return sym ? checker.getExportsOfModule(sym) : []
}

function propsFor(item: Item, name: string): PropInfo[] {
  const barrel = exportsOf(`${item.dir}/index.ts`)
  const propsSymbol = barrel.find((s) => s.name === `${name}Props`)
  if (!propsSymbol) return []
  const resolved = propsSymbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(propsSymbol) : propsSymbol
  const type = checker.getDeclaredTypeOfSymbol(resolved)
  const registryDir = path.join(ROOT, "src", "registry") + path.sep
  const out: PropInfo[] = []
  for (const prop of checker.getPropertiesOfType(type)) {
    const decl = prop.declarations?.[0]
    // Skip inherited DOM or library props. Props re-exported from another registry item (Pick/Omit) are kept.
    if (!decl || !decl.getSourceFile().fileName.startsWith(registryDir)) continue
    const propType = checker.getTypeOfSymbolAtLocation(prop, decl)
    out.push({
      name: prop.name,
      type: checker.typeToString(propType, decl, ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope),
      required: !(prop.flags & ts.SymbolFlags.Optional),
      description: ts.displayPartsToString(prop.getDocumentationComment(checker)).replace(/\s+/g, " ").trim(),
    })
  }
  return out
}

/** A prop's type as short as it stays useful: `info` prints one line for it. */
function briefType(name: string, type: ts.Type, at: ts.Node): string {
  const text = (t: ts.Type) => checker.typeToString(t, at, ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope)
  if (name === "render") return "ReactElement | function"
  const given = checker.getNonNullableType(type)
  if (given.isUnion() && given.types.every((t) => t.isStringLiteral())) return given.types.map(text).join(" | ")
  const call = given.getCallSignatures()[0]
  if (call) {
    // The first argument is the one a handler is written for; the rest is the library's event details.
    const [first] = call.parameters
    const of = first ? text(checker.getTypeOfSymbolAtLocation(first, at)) : ""
    return `(${first ? `${first.name}${of.length > 20 ? "" : `: ${of}`}` : ""}) => ${text(call.getReturnType())}`
  }
  return text(given)
}

/**
 * The props of a primitive's components that shadcn's file declares, its variants among them, and those of the library under
 * it that primitives.json has a note for. Everything else is the DOM's or the library's own.
 */
function primitiveProps(name: string, notes: Record<string, Record<string, string>>): Record<string, PropInfo[]> {
  const file = `src/components/ui/${name}.tsx`
  const uiDir = path.join(ROOT, "src", "components", "ui") + path.sep
  const api: Record<string, PropInfo[]> = {}
  const noted = new Set<string>()
  for (const symbol of exportsOf(file)) {
    if (!/^[A-Z]/.test(symbol.name)) continue
    const resolved = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
    const decl = resolved.valueDeclaration
    const parameter = decl && checker.getTypeOfSymbolAtLocation(resolved, decl).getCallSignatures()[0]?.parameters[0]
    if (!decl || !parameter) continue
    const out: PropInfo[] = []
    for (const prop of checker.getPropertiesOfType(checker.getTypeOfSymbolAtLocation(parameter, decl))) {
      const note = notes[symbol.name]?.[prop.name]
      const at = prop.declarations?.[0]
      if (note !== undefined) noted.add(`${symbol.name}.${prop.name}`)
      // `inset` only lines a row up with rows that have an icon: not worth a line on every menu part.
      else if (!at?.getSourceFile().fileName.startsWith(uiDir) || prop.name === "inset") continue
      out.push({
        name: prop.name,
        type: briefType(prop.name, checker.getTypeOfSymbolAtLocation(prop, decl), decl),
        required: !(prop.flags & ts.SymbolFlags.Optional),
        description: note ?? ts.displayPartsToString(prop.getDocumentationComment(checker)).replace(/\s+/g, " ").trim(),
      })
    }
    if (out.length) api[symbol.name] = out
  }
  for (const [component, props] of Object.entries(notes)) {
    for (const prop of Object.keys(props)) if (!noted.has(`${component}.${prop}`)) record("primitive-metadata", name, "fail", `${PRIMITIVES_FILE} has a note for ${component}.${prop}, which ${file} does not have`)
  }
  return api
}

/** Exported non-Props types (OpenedFile, DesktopAdapter...): what an agent needs to use the props correctly. */
type TypeInfo = { name: string; kind: "alias" | "interface"; text: string | null; members: { name: string; type: string; optional: boolean; description: string }[] }
function typesFor(item: Item): TypeInfo[] {
  const itemDir = path.join(ROOT, item.dir) + path.sep
  const out: TypeInfo[] = []
  for (const symbol of exportsOf(`${item.dir}/index.ts`)) {
    if (symbol.name.endsWith("Props")) continue
    const resolved = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
    const isInterface = Boolean(resolved.flags & ts.SymbolFlags.Interface)
    const isAlias = Boolean(resolved.flags & ts.SymbolFlags.TypeAlias)
    if (!isInterface && !isAlias) continue
    const decl = resolved.declarations?.[0]
    if (!decl || !decl.getSourceFile().fileName.startsWith(itemDir)) continue
    const type = checker.getDeclaredTypeOfSymbol(resolved)
    const flags = ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope
    // Unions and primitives ("light" | "dark") would otherwise report the members of String or Number.
    const objectLike = Boolean(type.flags & ts.TypeFlags.Object) || type.isIntersection()
    const members = (objectLike ? checker.getPropertiesOfType(type) : []).map((prop) => {
      const d = prop.declarations?.[0] ?? decl
      return {
        name: prop.name,
        type: checker.typeToString(checker.getTypeOfSymbolAtLocation(prop, d), d, flags),
        optional: Boolean(prop.flags & ts.SymbolFlags.Optional),
        description: ts.displayPartsToString(prop.getDocumentationComment(checker)).replace(/\s+/g, " ").trim(),
      }
    })
    // A union such as "light" | "dark" has no members; show it as text. Object types and interfaces list their members.
    out.push({ name: symbol.name, kind: isInterface ? "interface" : "alias", text: members.length ? null : checker.typeToString(type, decl, flags | ts.TypeFormatFlags.InTypeAlias), members })
  }
  return out
}

// ---------------------------------------------------------------- per-item analysis
type Analysis = {
  npm: Map<string, string>
  shadcn: Set<string>
  requires: Set<string>
  /** Files of ours (OWNERS) that arrive with it, also through a primitive. */
  ships: Set<string>
}
/** The file behind an import of a ui primitive or a hook. */
const sharedFile = (spec: string) => (/^@\/components\/ui\/[a-z0-9-]+$/.test(spec) ? `src/${spec.slice(2)}.tsx` : /^@\/hooks\/[a-z0-9-]+$/.test(spec) ? `src/${spec.slice(2)}.ts` : null)
/** This file and every primitive and hook it needs. */
function reach(file: string, found = new Set<string>()): Set<string> {
  if (found.has(file) || !exists(file)) return found
  found.add(file)
  for (const { spec } of moduleUses(file, read(file))) {
    const next = sharedFile(spec)
    if (next) reach(next, found)
  }
  return found
}
const sharedType = (file: string) => (file.startsWith("src/hooks/") ? "registry:hook" : "registry:ui")
const ownersOf = (files: Iterable<string>) => [...new Set([...files].map((f) => `${NAMESPACE}/${OWNERS[f]}`))].sort()
const npmList = (a: Analysis) => [...a.npm].map(([n, v]) => `${n}@${v}`).sort()

const COLOR_PATTERNS = [
  /#[0-9a-fA-F]{3,8}\b/,
  /\b(?:oklch|rgba?|hsla?)\(/,
  /\b(?:bg|text|border|ring|fill|stroke|from|to|via)-(?:white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-\d{2,3})?\b/,
]

function analyse(item: Item): Analysis {
  const a: Analysis = { npm: new Map(), shadcn: new Set(), requires: new Set(), ships: new Set() }
  const id = item.meta.id
  for (const file of item.sources) {
    const text = read(file)
    for (const use of moduleUses(file, text)) {
      const { spec } = use
      const owner = itemOf(file, spec)
      if (owner && owner !== id) a.requires.add(owner)
      const broken = brokenOnInstall(file, use)
      if (broken) record("cross-item-imports", id, "fail", broken)
      if (spec.startsWith(".")) {
        const base = path.posix.join(path.posix.dirname(file), spec)
        if (![base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].some(exists)) record("imports-resolve", id, "fail", `${file}: cannot resolve "${spec}"`)
      } else if (spec.startsWith("@/")) {
        const shared = sharedFile(spec)
        if (shared) {
          if (!exists(shared)) record("imports-resolve", id, "fail", `${file}: ${shared} does not exist`)
          else if (shared.startsWith("src/hooks/") && !OWNERS[shared]) record("imports-resolve", id, "fail", `${file}: ${shared} has no owner in OWNERS (scripts/build-registry.ts), so no item would deliver it`)
          else if (!OWNERS[shared]) a.shadcn.add(path.basename(shared, ".tsx"))
          for (const f of reach(shared)) if (OWNERS[f]) a.ships.add(f)
        } else if (!owner && spec !== "@/lib/utils") {
          record("self-contained", id, "fail", `${file}: imports app-level module "${spec}"; registry items may only use ui primitives, hooks, utils and other items`)
        }
      } else if (spec === "electron" || spec.startsWith("node:") || ["fs", "path", "child_process", "os"].includes(spec)) {
        record("renderer-compatible", id, "fail", `${file}: imports "${spec}"; shared UI must not use Electron or Node APIs`)
      } else {
        const name = spec.startsWith("@") ? spec.split("/").slice(0, 2).join("/") : spec.split("/")[0]
        if (TEMPLATE_PACKAGES.has(name)) continue
        const version = versionOf(name)
        if (!version) record("imports-resolve", id, "fail", `${file}: package "${name}" is not in package.json`)
        else a.npm.set(name, version)
      }
    }
    // colour check, comments stripped
    const stripped = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1")
    for (const re of COLOR_PATTERNS) {
      const hit = stripped.match(re)
      if (hit) record("semantic-tokens", id, "warn", `${file}: hardcoded colour "${hit[0]}"; use semantic tokens`)
    }
  }
  return a
}

// ---------------------------------------------------------------- validate meta
const seen = new Set<string>()
for (const item of items) {
  const { meta } = item
  const id = meta.id ?? path.basename(item.dir)
  const missing = REQUIRED_META.filter((k) => meta[k] === undefined || meta[k] === "" || (Array.isArray(meta[k]) && (meta[k] as unknown[]).length === 0))
  if (missing.length) record("metadata-complete", id, "fail", `missing or empty: ${missing.join(", ")}`)
  else record("metadata-complete", id, "pass", "all required fields present")
  if (seen.has(id)) record("unique-id", id, "fail", "duplicate id")
  seen.add(id)
  if (meta.id !== path.basename(item.dir)) record("id-matches-folder", id, "fail", `id "${meta.id}" does not match folder "${path.basename(item.dir)}"`)
  if (meta.registryItem !== meta.id) record("id-matches-folder", id, "fail", `registryItem "${meta.registryItem}" must equal id`)
  if (!STATUSES.includes(meta.status)) record("metadata-valid", id, "fail", `status "${meta.status}" not one of ${STATUSES.join(", ")}`)
  if (meta.level !== undefined && !LEVELS.includes(meta.level)) record("metadata-valid", id, "fail", `level "${meta.level}" not one of ${LEVELS.join(", ")}`)
  if (meta.level === "primitive") record("metadata-valid", id, "fail", "primitives are catalogued in src/registry/primitives.json, not as registry items")
  if (item.kind === "component" && meta.level && !["composite", "layout"].includes(meta.level)) record("metadata-valid", id, "fail", `items under src/registry/components must be composite or layout, not "${meta.level}"`)
  if (item.kind === "block" && meta.level && meta.level !== "template") record("metadata-valid", id, "warn", `items under src/registry/blocks are templates; level is "${meta.level}"`)
  for (const field of ["purpose", "scenarios", "states"] as const) {
    if (meta.level && meta.level !== "primitive" && (meta[field] === undefined || meta[field]!.length === 0)) record("component-metadata", id, "warn", `no ${field}: agents search on purpose, scenarios and states`)
  }
  if (meta.states?.some((s) => !STATES.includes(s))) record("metadata-valid", id, "fail", `states must be from ${STATES.join(", ")}`)
  if (meta.scenarios !== undefined && !(Array.isArray(meta.scenarios) && meta.scenarios.every((k) => typeof k === "string" && k.trim()))) record("metadata-valid", id, "fail", "scenarios must be a list of non-empty strings")
  if (meta.platforms?.some((p) => !PLATFORMS.includes(p))) record("metadata-valid", id, "fail", `platforms must be from ${PLATFORMS.join(", ")}`)
  if (!/^\d+\.\d+\.\d+$/.test(meta.version ?? "")) record("metadata-valid", id, "fail", `version "${meta.version}" is not semver`)
  checkChanges(id, meta.changes, /^\d+\.\d+\.\d+$/)
  const knownRoute = (route: string) => previewRoutes.has(route) || (route.startsWith("preview/") && storyIds.has(route.slice("preview/".length)))
  if (!meta.previews?.length) record("preview-route", id, "fail", "no preview: templates and layouts need a previews route in meta.json; components need a story")
  for (const p of meta.previews ?? []) if (!knownRoute(p.route)) record("preview-route", id, "fail", `preview route "${p.route}" is not registered in src/catalog/routes.ts or has no story in src/catalog/stories`)
  if (meta.previews?.length && meta.previews.every((p) => knownRoute(p.route))) record("preview-route", id, "pass", `${meta.previews.length} preview route(s) registered`)
  if (meta.keywords !== undefined && !(Array.isArray(meta.keywords) && meta.keywords.every((k) => typeof k === "string" && k.trim()))) record("metadata-valid", id, "fail", "keywords must be a list of non-empty strings")
  if (exists(`${item.dir}/example.tsx`)) record("example", id, "pass", "example.tsx present (type-checked with the app)")
  else record("example", id, "warn", "no example.tsx: agents get API tables but no usage snippet")
  if (!exists(`${item.dir}/index.ts`)) record("exports-exist", id, "fail", "index.ts barrel is missing")
  else {
    const names = new Set(exportsOf(`${item.dir}/index.ts`).map((s) => s.name))
    const absent = (meta.exports ?? []).filter((e) => !names.has(e))
    if (absent.length) record("exports-exist", id, "fail", `not exported from index.ts: ${absent.join(", ")}`)
    else record("exports-exist", id, "pass", `${meta.exports.length} documented export(s) found`)
  }
  if (meta.source?.startsWith("shadcn") && !read("licenses/THIRD_PARTY.md").includes(`## ${meta.id}`)) record("provenance", id, "fail", "imported item has no entry in licenses/THIRD_PARTY.md")
  else record("provenance", id, "pass", meta.source?.startsWith("shadcn") ? "provenance recorded in licenses/THIRD_PARTY.md" : "original work")
}
for (const item of items) {
  if (item.meta.level === "template") continue
  if (storyIds.has(item.meta.id)) record("story-coverage", item.meta.id, "pass", "has a preview story")
  else record("story-coverage", item.meta.id, "fail", `no story("${item.meta.id}", ...) in ${STORIES_DIR}; components are previewed from stories`)
}
const ids = new Set(items.map((i) => i.meta.id))

const analyses = new Map(items.map((i) => [i.meta.id, analyse(i)]))
/** The shared files that have an item of their own, by path. */
const shared = new Map(Object.entries(OWNERS).filter(([, name]) => name !== PROVIDERS_ITEM).map(([file, name]) => [file, analyse({ dir: path.dirname(file), kind: "component", meta: { id: name } as Meta, sources: [file] })]))
for (const [id, a] of analyses) {
  for (const r of a.requires) if (!ids.has(r)) record("requires-exist", id, "fail", `requires unknown item "${r}"`)
  const bad = [...checks].filter((c) => c.item === id && c.status !== "pass" && ["imports-resolve", "self-contained", "renderer-compatible"].includes(c.id))
  if (!bad.length) record("imports-resolve", id, "pass", "all imports resolve; renderer-compatible and self-contained")
  if (!checks.some((c) => c.item === id && c.id === "semantic-tokens")) record("semantic-tokens", id, "pass", "no hardcoded colours")
}
// cycles between items
for (const [id, a] of analyses) {
  for (const r of a.requires) if (analyses.get(r)?.requires.has(id)) record("no-cycles", id, "fail", `circular dependency with "${r}"`)
}
// The shadcn CLI resolves an item's imports of its own files by file name. Two items with a same-named file (two
// `types.ts`) make it rewrite an import to the wrong item, which breaks the install in a real project.
const fileOwners = new Map<string, string>()
for (const item of items) {
  for (const file of item.sources) {
    const base = path.basename(file)
    if (base === "index.ts") continue
    const owner = fileOwners.get(base)
    if (owner && owner !== item.meta.id) record("unique-filenames", item.meta.id, "fail", `${base} is also a file of "${owner}"; name files uniquely across items (for example ${item.meta.id}-${base}) so the shadcn CLI cannot rewrite an import to the wrong one`)
    else fileOwners.set(base, item.meta.id)
  }
  if (![...fileOwners].some(([, o]) => o === item.meta.id) || item.sources.every((f) => path.basename(f) === "index.ts" || fileOwners.get(path.basename(f)) === item.meta.id)) record("unique-filenames", item.meta.id, "pass", "file names are unique across items")
}
record("tests", null, "warn", "the registry tooling has unit tests (npm test); UI components are verified by hand in a browser, not by an automated suite (see docs/design/system.md)")

// ---------------------------------------------------------------- primitives (shadcn/ui elements; only those we changed are delivered from here)
type PrimitiveMeta = { category: string; purpose: string; scenarios: string[]; states: string[]; customized?: boolean; props?: Record<string, Record<string, string>>; changes?: Change[] }
const primitiveMeta = JSON.parse(read(PRIMITIVES_FILE)) as Record<string, PrimitiveMeta>
const uiFiles = fs.readdirSync(path.join(ROOT, "src/components/ui")).filter((f) => f.endsWith(".tsx")).map((f) => f.replace(/\.tsx$/, "")).sort()
for (const name of uiFiles) if (!primitiveMeta[name]) record("primitive-metadata", name, "fail", `src/components/ui/${name}.tsx has no entry in ${PRIMITIVES_FILE}`)
for (const name of Object.keys(primitiveMeta)) if (!uiFiles.includes(name)) record("primitive-metadata", name, "fail", `${PRIMITIVES_FILE} lists "${name}" but src/components/ui/${name}.tsx does not exist`)
const primitiveIndex: Record<string, unknown>[] = []
for (const name of uiFiles.filter((n) => primitiveMeta[n])) {
  const m = primitiveMeta[name]
  const file = `src/components/ui/${name}.tsx`
  const bad = [m.category, m.purpose].some((v) => !v) || !m.scenarios?.length || !m.states?.length || m.states.some((s) => !STATES.includes(s))
  checkCategory(name, m.category)
  if (bad) record("primitive-metadata", name, "fail", "needs category, purpose, scenarios and states (from the known state list)")
  else record("primitive-metadata", name, "pass", "catalogued")
  checkChanges(name, m.changes, /^\d{4}-\d{2}-\d{2}$/)
  if (storyIds.has(name)) record("story-coverage", name, "pass", "has a preview story")
  else record("story-coverage", name, "fail", `no story("${name}", ...) in ${STORIES_DIR}; primitives are previewed from stories`)
  // Same analysis as items, run on the one file. Hardcoded-colour warnings are shadcn's own and are not reported for primitives.
  const before = checks.length
  const a = analyse({ dir: "src/components/ui", kind: "component", meta: { id: name } as Meta, sources: [file] })
  checks.splice(before)
  const ships = [...a.ships].sort()
  const owner = OWNERS[file]
  if (Boolean(m.customized) !== Boolean(owner)) record("primitive-metadata", name, "fail", owner ? `has an owner in OWNERS but is not marked "customized" in ${PRIMITIVES_FILE}` : `is marked "customized" but has no owner in OWNERS (scripts/build-registry.ts)`)
  /** What to give shadcn to get this primitive as it is here. */
  const names = owner ? ownersOf([file]) : [name, ...ownersOf(ships)]
  primitiveIndex.push({
    id: name,
    title: name.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" "),
    category: m.category,
    kind: "primitive",
    level: "primitive",
    purpose: m.purpose,
    scenarios: m.scenarios,
    states: m.states,
    summary: m.purpose,
    previews: [{ label: "Default", route: `preview/${name}` }],
    tags: [m.category, name],
    keywords: m.scenarios,
    platforms: PLATFORMS,
    status: "approved",
    version: "base-nova",
    source: m.customized ? "shadcn/ui (customized)" : "shadcn/ui",
    license: "MIT",
    customized: Boolean(m.customized),
    exports: exportsOf(file).map((s) => s.name).sort(),
    api: primitiveProps(name, m.props ?? {}),
    ...(m.changes && { changes: m.changes }),
    dependencies: { npm: npmList(a), shadcn: [...a.shadcn].filter((d) => d !== name).sort(), requires: [], ships },
    files: [file, ...ships].map((f) => ({ path: f, type: sharedType(f), lines: read(f).split("\n").length })),
    install: { names, command: `npx ${SHADCN} add ${names.join(" ")}`, url: "" },
  })
}

// ---------------------------------------------------------------- patterns (recipes made of items; no code of their own to install)
const patternIndex: Record<string, unknown>[] = []
for (const folder of exists(PATTERNS_DIR) ? fs.readdirSync(path.join(ROOT, PATTERNS_DIR)).sort() : []) {
  const dir = `${PATTERNS_DIR}/${folder}`
  const example = `${dir}/example.tsx`
  const absent = [`${dir}/pattern.json`, example].filter((f) => !exists(f))
  if (absent.length) {
    record("pattern", folder, "fail", `missing ${absent.join(" and ")}`)
    continue
  }
  const p = JSON.parse(read(`${dir}/pattern.json`)) as PatternText
  // Its parts are read from the example's imports, so what the pattern says it is made of cannot drift.
  const a = analyse({ dir, kind: "component", meta: { id: folder } as Meta, sources: [example] })
  const requires = [...a.requires].sort()
  const problems = patternProblems(p, {
    folder,
    uses: requires,
    exported: exportsOf(example).map((s) => s.name),
    statusOf: new Map(items.map((i) => [i.meta.id, i.meta.status])),
    taken: new Set([...ids, ...uiFiles]),
    storyIds,
  })
  for (const problem of problems) record("pattern", folder, "fail", problem)
  if (!problems.length) record("pattern", folder, "pass", "complete, previewed, and made only of approved items")
  const primitives = [...a.shadcn, ...[...a.ships].map((f) => path.basename(f, ".tsx"))].filter((n) => uiFiles.includes(n)).sort()
  const lists = Object.fromEntries(PATTERN_LISTS.map((key) => [key, p[key] ?? []]))
  patternIndex.push({ id: p.id, title: p.title, summary: p.summary, ...lists, uses: { items: requires, primitives }, preview: `preview/pattern-${folder}`, example: read(example) })
}

// ---------------------------------------------------------------- build registry.json
function cssBlock(css: string, selector: string) {
  const start = css.indexOf(`${selector} {`)
  if (start < 0) throw new Error(`selector ${selector} not found in src/index.css`)
  const end = css.indexOf("\n}", start)
  return css.slice(start, end)
}
const declarations = (block: string) => Object.fromEntries([...block.matchAll(/^\s*--([a-z0-9-]+):\s*([^;]+);/gm)].map((m) => [m[1], m[2].replace(/\s*\/\*.*\*\/$/, "").trim()]))
const indexCss = read("src/index.css")
const light = declarations(cssBlock(indexCss, ":root"))
const dark = declarations(cssBlock(indexCss, ".dark"))
const themeBlock = declarations(cssBlock(indexCss, "@theme inline"))
const themeExtras = Object.fromEntries(Object.entries(themeBlock).filter(([k]) => /^color-(success|warning|info)/.test(k)))
const densityCss: Record<string, Record<string, string>> = {}
// `cssVars` takes names without the leading dashes, but `css` is written to the stylesheet as is, so its keys need them:
// without the dashes the density rules came out as `spacing: ...` (not a custom property) and compact never applied.
for (const d of ["comfortable", "compact"]) {
  densityCss[`html[data-density="${d}"]`] = Object.fromEntries(Object.entries(declarations(cssBlock(indexCss, `html[data-density="${d}"]`))).map(([k, v]) => [`--${k}`, v]))
}

/**
 * `color-scheme` makes native controls and scrollbars follow the theme. Every item brings the theme along, and shadcn replaces a
 * property that the app's own `:root` or `.dark` already has. So it goes in a layer, under selectors without weight: whatever
 * the app says about it stays, and wins.
 */
const colorScheme = (selector: string) => {
  const value = cssBlock(indexCss, selector).match(/^\s*color-scheme:\s*([^;]+);/m)?.[1]
  if (!value) throw new Error(`no color-scheme in ${selector} in src/index.css`)
  return { [`:where(${selector})`]: { "color-scheme": value } }
}
const baseCss = { "@layer base": { ...colorScheme(":root"), ...colorScheme(".dark") } }

const fileEntry = (p: string, type: string) => ({ path: p, type, target: p })
const registryItems: Record<string, unknown>[] = [
  {
    name: THEME_ITEM,
    type: "registry:theme",
    title: "Calm theme",
    description: "Calm design tokens: semantic colours (including success, warning and info), chart palette, light and dark, color-scheme for native controls, and the density scale.",
    cssVars: { theme: themeExtras, light, dark },
    css: { ...baseCss, ...densityCss },
    docs: "Add data-density to <html> (see app-providers) to use compact density. Requires the base-nova style.",
    meta: { kind: "theme", version: "1.0.0" },
  },
  {
    name: PROVIDERS_ITEM,
    type: "registry:block",
    title: "App providers",
    description: "ThemeProvider (light, dark, system), DensityProvider (comfortable, compact) and the app-themed Toaster, with matching pre-paint script.",
    files: [fileEntry("src/components/theme-provider.tsx", "registry:component"), fileEntry("src/components/density-provider.tsx", "registry:component"), fileEntry("src/components/ui/sonner.tsx", "registry:ui")],
    dependencies: ["sonner"],
    registryDependencies: [`${NAMESPACE}/${THEME_ITEM}`],
    docs: "Wrap your app: <ThemeProvider><DensityProvider>...</DensityProvider></ThemeProvider> and render <Toaster /> (from @/components/ui/sonner) once; call toast() from sonner anywhere. Copy the inline script from this project's index.html into yours so the saved theme and density apply before first paint.",
    meta: { kind: "providers", version: "1.0.0" },
  },
]

// The agent CLI ships as a registry file, so any project can `shadcn add @personal-ui/ui-cli` and get the same search,
// info, install and report commands (it reads the registry URL from that project's components.json).
if (exists("scripts/ui.mjs")) {
  registryItems.push({
    name: "ui-cli",
    type: "registry:file",
    title: "ui CLI",
    description: "Search the registry, read an item's props and example, install items and report reuse. For agents and people.",
    files: [{ path: "scripts/ui.mjs", type: "registry:file", target: "~/scripts/ui.mjs" }], // "~/" = project root; a bare path would land in src/
    docs: 'Run: node scripts/ui.mjs search "your words"   (optionally add "ui": "node scripts/ui.mjs" to package.json scripts). Needs Node 20+.',
    meta: { kind: "tool" },
  })
}

// One item for each shared file of ours. Without the theme: a primitive must not touch an app's stylesheet.
for (const [file, a] of shared) {
  const name = OWNERS[file]
  const hook = file.startsWith("src/hooks/")
  registryItems.push({
    name,
    type: sharedType(file),
    title: name,
    description: hook ? "A hook that items of this registry share." : primitiveMeta[name]?.purpose,
    dependencies: npmList(a),
    registryDependencies: [...(ALSO_FROM_SHADCN.has(name) ? [name] : []), ...[...a.shadcn].sort(), ...ownersOf(a.ships)],
    files: [fileEntry(file, sharedType(file))],
    meta: { kind: hook ? "hook" : "primitive" },
  })
}

const indexItems: Record<string, unknown>[] = []
for (const item of items) {
  const { meta } = item
  const a = analyses.get(meta.id)!
  const requires = [...a.requires].sort()
  const ships = [...a.ships].sort()
  const files = item.sources.map((f) => fileEntry(f, "registry:component"))
  registryItems.push({
    name: meta.id,
    type: "registry:block",
    title: meta.title,
    description: meta.summary,
    categories: [meta.category],
    dependencies: npmList(a),
    registryDependencies: [...[...a.shadcn].sort(), `${NAMESPACE}/${THEME_ITEM}`, ...ownersOf(ships), ...requires.map((r) => `${NAMESPACE}/${r}`)],
    files,
    meta: { status: meta.status, version: meta.version, platforms: meta.platforms, source: meta.source, license: meta.license },
  })
  const added = (() => {
    try {
      return execFileSync("git", ["log", "--diff-filter=A", "--format=%as", "-1", "--", `${item.dir}/meta.json`], { cwd: ROOT, encoding: "utf8" }).trim() || null
    } catch {
      return null // not a git checkout
    }
  })()
  const api = Object.fromEntries(meta.exports.map((e) => [e, propsFor(item, e)]).filter(([, p]) => (p as PropInfo[]).length > 0))
  // Described with what its shared files need, although their own items install that.
  const all = [a, ...ships.flatMap((f) => shared.get(f) ?? [])]
  indexItems.push({
    id: meta.id,
    title: meta.title,
    category: meta.category,
    kind: item.kind,
    level: meta.level,
    purpose: meta.purpose ?? meta.summary,
    scenarios: meta.scenarios ?? [],
    states: meta.states ?? [],
    summary: meta.summary,
    tags: meta.tags,
    keywords: meta.keywords ?? [],
    platforms: meta.platforms,
    status: meta.status,
    version: meta.version,
    source: meta.source,
    license: meta.license,
    example: exists(`${item.dir}/example.tsx`) ? read(`${item.dir}/example.tsx`) : null,
    added,
    previews: meta.previews,
    exports: meta.exports,
    api,
    ...(meta.changes && { changes: meta.changes }),
    types: typesFor(item),
    dependencies: { npm: [...new Set(all.flatMap(npmList))].sort(), shadcn: [...new Set(all.flatMap((x) => [...x.shadcn]))].sort(), requires, ships },
    files: [...files, ...ships.map((f) => fileEntry(f, sharedType(f)))].map((f) => ({ path: f.path, type: f.type, lines: read(f.path).split("\n").length })),
    install: {
      command: `npx ${SHADCN} add ${NAMESPACE}/${meta.id}`,
      url: `${BASE_URL}/${meta.id}.json`,
    },
  })
}

// When two items write one file, the order of installing decides whose version stays.
const deliveredBy = new Map<string, string>()
for (const { name, files } of registryItems as { name: string; files?: { path: string }[] }[]) {
  for (const { path: file } of files ?? []) {
    if (deliveredBy.has(file)) record("one-owner", name, "fail", `${file} is also delivered by "${deliveredBy.get(file)}"; depend on that item instead`)
    deliveredBy.set(file, name)
  }
}

const registry = {
  $schema: "https://ui.shadcn.com/schema/registry.json",
  name: "personal-ui",
  homepage: "http://localhost:5173",
  items: registryItems,
}
fs.writeFileSync(path.join(ROOT, "registry.json"), `${JSON.stringify(registry, null, 2)}\n`)

// ---------------------------------------------------------------- index + health
const failing = checks.filter((c) => c.status === "fail")
const index = {
  namespace: NAMESPACE,
  registryUrlTemplate: `${BASE_URL}/{name}.json`,
  shadcn: SHADCN,
  themeItem: THEME_ITEM,
  providersItem: PROVIDERS_ITEM,
  categories: orderedCategories([...items.map((i) => i.meta.category), ...Object.values(primitiveMeta).map((p) => p.category)]),
  items: indexItems,
  primitives: primitiveIndex,
  patterns: patternIndex,
  levels: LEVELS.map((level) => ({ level, count: level === "primitive" ? primitiveIndex.length : items.filter((i) => i.meta.level === level).length })),
  health: checks.map((c, i) => ({ key: i + 1, ...c })),
}
// Only when it changed: the dev server watches this file, and a rewrite would reload the open page.
const indexFile = path.join(ROOT, "src/catalog/registry-index.generated.json")
const indexJson = `${JSON.stringify(index, null, 2)}\n`
if (!fs.existsSync(indexFile) || fs.readFileSync(indexFile, "utf8") !== indexJson) fs.writeFileSync(indexFile, indexJson)

// ---------------------------------------------------------------- agent files (served next to the registry items)
// `index.json` is what search reads: small, one line of text per item. `docs/<id>.json` is fetched only for the
// item an agent has chosen, so it can carry the full props and a usage example.
const agentDir = path.join(ROOT, "public/r")
fs.mkdirSync(path.join(agentDir, "docs"), { recursive: true })
type IndexItem = (typeof indexItems)[number]
const field = (item: IndexItem, key: string) => (item as Record<string, unknown>)[key]
const slim = (i: IndexItem) => ({
  id: i.id,
  title: i.title,
  category: i.category,
  level: field(i, "level"),
  status: i.status,
  version: i.version,
  summary: i.summary,
  purpose: field(i, "purpose"),
  scenarios: field(i, "scenarios"),
  states: field(i, "states"),
  tags: field(i, "tags") ?? [],
  keywords: field(i, "keywords") ?? [],
  platforms: i.platforms,
  exports: i.exports,
})
const agentItems = [...indexItems, ...(primitiveIndex as IndexItem[])]
const categoryCount = (category: string) => agentItems.filter((i) => i.category === category).length
fs.writeFileSync(
  path.join(agentDir, "index.json"),
  `${JSON.stringify(
    {
      version: 2,
      namespace: NAMESPACE,
      themeItem: THEME_ITEM,
      categories: orderedCategories(agentItems.map((i) => i.category as string)).map((category) => ({ category, group: groupOf(category), count: categoryCount(category) })),
      levels: index.levels,
      items: agentItems.map(slim),
    },
    null,
    1,
  )}\n`,
)
// Patterns are not search results: `ui patterns` lists them, so they cannot push an item out of a search.
fs.writeFileSync(path.join(agentDir, "patterns.json"), `${JSON.stringify({ version: 1, patterns: patternIndex }, null, 1)}\n`)
// Said in the served docs only, not where search reads: an app's copy of a primitive is not necessarily the one listed here.
const upstreamNote = "An app's copy may differ."
for (const i of agentItems) {
  const primitive = field(i, "level") === "primitive"
  const summary = primitive ? `${i.summary} ${upstreamNote}` : i.summary
  const changes = field(i, "changes")
  fs.writeFileSync(
    path.join(agentDir, "docs", `${i.id}.json`),
    `${JSON.stringify({ ...slim(i), summary, ...(primitive && { purpose: summary }), ...(changes ? { changes } : {}), api: i.api, types: field(i, "types") ?? [], example: field(i, "example") ?? null, dependencies: i.dependencies, previews: field(i, "previews") ?? [], files: (i.files as { path: string; lines: number }[]).map((f) => ({ path: f.path, lines: f.lines })), install: i.install, customized: field(i, "customized") ?? false }, null, 1)}\n`,
  )
}

const warn = checks.filter((c) => c.status === "warn").length
console.log(`registry: ${items.length} items, ${checks.length} checks (${failing.length} failed, ${warn} warnings)`)
for (const c of checks.filter((c) => c.status !== "pass")) console.log(`  ${c.status.toUpperCase()}  ${c.item ?? "-"}  ${c.id}: ${c.detail}`)
if (process.argv.includes("--check") && failing.length) process.exit(1)
