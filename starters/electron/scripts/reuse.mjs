#!/usr/bin/env node
/**
 * reuse: how much of what the app really uses comes from Personal UI, from shadcn and from the app itself.
 *
 *   node scripts/reuse.mjs [<app folder>] [--json]
 *
 * Follows the imports from the module that index.html names, so a file the starter brought but nothing imports does not
 * count. personal-ui.manifest.json says which files the catalog delivered. Reads only, with the app's own typescript.
 * Prints markdown (or JSON) and exits with 2 when it could not run.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { createRequire } from "node:module"
import { join, posix, resolve } from "node:path"
import { fileURLToPath } from "node:url"

/** The version the CLI records for a shadcn primitive; every other manifest entry is a Personal UI item. */
const PRIMITIVE = "base-nova"
const GROUPS = ["Personal UI", "shadcn basics", "This app"]
const CODE = /\.(tsx?|jsx?|mjs|cjs|mts|cts)$/
const ASSET = /\.(css|scss|sass|less|svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|json|md|txt|html|mp3|mp4|wav)$/i
const TEST = /(^|\/)(tests|__tests__)\/|\.(test|spec)\.[^/]+$/
const RULE = "A file counts whole (its non-blank lines) when a chain of imports that are not type-only leads to it from the module index.html names; tests, packages, styles and assets do not count."

const isBasic = (file) => file.startsWith("src/components/ui/") || file === "src/lib/utils.ts"
const slashes = (file) => file.replaceAll("\\", "/")

export function measure(folder) {
  const app = resolve(folder)
  const read = (file) => readFileSync(join(app, file), "utf8")
  const isFile = (file) => existsSync(join(app, file)) && statSync(join(app, file)).isFile()
  if (!isFile("personal-ui.manifest.json")) throw new Error(`There is no personal-ui.manifest.json in ${app}: run this in an app made from the catalog, or name its folder.`)
  const items = Object.entries(JSON.parse(read("personal-ui.manifest.json")).items ?? {}).map(([id, item]) => ({ id, primitive: item.version === PRIMITIVE, files: (item.files ?? []).map(slashes) }))

  const html = isFile("index.html") ? read("index.html").replace(/<!--[\s\S]*?-->/g, "") : ""
  const script = (html.match(/<script\b[^>]*>/g) ?? []).find((tag) => /type=["']module["']/.test(tag) && /\ssrc=/.test(tag))
  const entry = script && posix.normalize(/\ssrc=["']([^"']+)["']/.exec(script)[1].replace(/^\//, ""))
  if (!entry || !isFile(entry)) throw new Error(`${app} has no index.html with a <script type="module" src="..."> that names a file, so there is nothing to follow.`)

  let ts
  try {
    ts = createRequire(join(app, "package.json"))("typescript")
  } catch {
    throw new Error(`Cannot load typescript from ${app}: install the app's packages first (pnpm install).`)
  }

  const aliases = { "@/*": "src/*" }
  for (const name of readdirSync(app).filter((n) => /^tsconfig.*\.json$/.test(n))) {
    const options = ts.parseConfigFileTextToJson(name, read(name)).config?.compilerOptions
    for (const [from, [to]] of Object.entries(options?.paths ?? {})) aliases[from] = posix.join(options.baseUrl ?? ".", to)
  }

  /** The app file an import means; null for what is left out on purpose; undefined when it should be there and is not. */
  function find(from, specifier) {
    const name = specifier.replace(/\?.*$/, "")
    let base = name.startsWith(".") ? posix.join(posix.dirname(from), name) : name.startsWith("/") ? name.slice(1) : null
    for (const [pattern, target] of Object.entries(aliases)) {
      const [head, tail] = pattern.split("*")
      if (tail === undefined ? name === pattern : name.startsWith(head) && name.endsWith(tail)) base = posix.normalize(target.replace("*", name.slice(head.length, name.length - tail.length)))
    }
    if (base === null) return null
    const stem = base.replace(/\.(m|c)?jsx?$/, "")
    const tries = [base, ...[".ts", ".tsx", ".d.ts", ".js", ".jsx", ".mjs", "/index.ts", "/index.tsx", "/index.js"].map((end) => base + end), `${stem}.ts`, `${stem}.tsx`]
    const found = tries.find(isFile)
    if (found) return CODE.test(found) ? found : null
    return ASSET.test(name) ? null : undefined
  }

  const unresolved = new Set()
  const cache = new Map()
  /** What a file imports, as [file, typeOnly]. */
  function imports(file) {
    if (cache.has(file)) return cache.get(file)
    const out = []
    const add = (node, typeOnly) => {
      if (!ts.isStringLiteralLike(node)) return unresolved.add(`${file}: import(${node.getText()})`)
      const target = find(file, node.text)
      if (target) out.push([target, typeOnly])
      else if (target === undefined) unresolved.add(`${file}: "${node.text}"`)
    }
    const allTypes = (list) => !!list?.length && list.every((e) => e.isTypeOnly)
    const visit = (node) => {
      if (ts.isImportDeclaration(node)) {
        const clause = node.importClause
        const named = clause?.namedBindings && ts.isNamedImports(clause.namedBindings) ? clause.namedBindings.elements : undefined
        add(node.moduleSpecifier, !!clause && (clause.phaseModifier === ts.SyntaxKind.TypeKeyword || clause.isTypeOnly || (!clause.name && allTypes(named))))
      } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
        add(node.moduleSpecifier, node.isTypeOnly || (!!node.exportClause && ts.isNamedExports(node.exportClause) && allTypes(node.exportClause.elements)))
      } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0]) {
        add(node.arguments[0], false)
      } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
        add(node.argument.literal, true)
      }
      ts.forEachChild(node, visit)
    }
    visit(ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true))
    cache.set(file, out)
    return out
  }

  /** Every file the roots lead to, following only the imports that `follow` accepts. */
  function reach(roots, follow) {
    const seen = new Set(roots)
    for (const file of seen) for (const [target, typeOnly] of imports(file)) if (!TEST.test(target) && follow(typeOnly)) seen.add(target)
    return seen
  }
  const used = reach([entry], (typeOnly) => !typeOnly)
  const typed = [...reach([...used].flatMap((f) => imports(f).filter(([t, typeOnly]) => typeOnly && !TEST.test(t)).map(([t]) => t)), () => true)].filter((f) => !used.has(f))

  const walk = (dir) => (existsSync(join(app, dir)) ? readdirSync(join(app, dir), { recursive: true }) : []).map((f) => `${dir}/${slashes(f)}`).filter((f) => CODE.test(f) && !TEST.test(f) && !f.includes("node_modules/") && isFile(f))
  const size = (files) => ({ files: files.length, lines: files.reduce((sum, f) => sum + read(f).split("\n").filter((l) => l.trim()).length, 0) })
  const group = (file) => GROUPS[isBasic(file) ? 1 : items.some((i) => !i.primitive && i.files.includes(file)) ? 0 : items.some((i) => i.files.includes(file)) ? 1 : 2]

  /** The three groups for these files, main process code left out, with shares that add up to 100. */
  function table(files) {
    const own = [...files].filter((f) => !f.startsWith("electron/"))
    const rows = GROUPS.map((name) => ({ name, ...size(own.filter((f) => group(f) === name)) }))
    const total = size(own)
    const exact = rows.map((r) => (total.lines ? (100 * r.lines) / total.lines : 0))
    rows.forEach((r, i) => (r.share = Math.floor(exact[i])))
    const byRemainder = rows.map((r, i) => [exact[i] - r.share, i]).sort((a, b) => b[0] - a[0])
    for (let left = total.lines ? 100 - rows.reduce((sum, r) => sum + r.share, 0) : 0, k = 0; k < left; k++) rows[byRemainder[k][1]].share++
    return { groups: rows, total: { ...total, share: total.lines ? 100 : 0 } }
  }

  // An item is used when a file that only it delivers is used; a shared file alone counts for all who deliver it.
  const own = (item) => item.files.filter((f) => (item.primitive || !isBasic(f)) && used.has(f))
  const alone = (file) => items.filter((i) => i.files.includes(file) && !isBasic(file)).length === 1
  const usedItems = new Set(items.filter((i) => !i.primitive && own(i).some(alone)))
  for (const file of used) {
    const owners = items.filter((i) => !i.primitive && !isBasic(file) && i.files.includes(file))
    if (!owners.some((i) => usedItems.has(i))) owners.forEach((i) => usedItems.add(i))
  }
  const name = (file) => posix.basename(file).replace(CODE, "")
  const basics = new Set([...used].filter((f) => group(f) === GROUPS[1]).map((f) => (isBasic(f) ? name(f) : items.find((i) => i.files.includes(f)).id)))

  const installed = [...new Set([...items.flatMap((i) => i.files), ...walk("src/components/ui"), "src/lib/utils.ts"])]
  const unused = installed.filter((f) => CODE.test(f) && isFile(f) && !used.has(f) && !typed.includes(f))
  const idle = items.filter((i) => i.files.length && (i.primitive ? !basics.has(i.id) : !usedItems.has(i))).map((i) => i.id)
  const loose = unused.filter((f) => isBasic(f) && !items.some((i) => i.files.includes(f))).map(name)

  const features = [...used].filter((f) => f.startsWith("src/features/"))
  return {
    rule: RULE,
    entry,
    ...table(used),
    items: [...usedItems].map((i) => i.id).sort(),
    basics: [...basics].sort(),
    unused: { ids: [...new Set([...idle, ...loose])].sort(), ...size(unused) },
    typeOnly: { ...size(typed), paths: typed.sort() },
    features: table(reach(features, (typeOnly) => !typeOnly)),
    main: size(walk("electron")),
    unresolved: [...unresolved].sort(),
  }
}

export function markdown(r) {
  const table = ({ groups, total }) => ["| Group | Files | Lines | Share |", "|---|---|---|---|", ...[...groups, { name: "Total", ...total }].map((g) => `| ${g.name} | ${g.files} | ${g.lines} | ${g.share}% |`)].join("\n")
  const list = (ids) => ids.join(", ") || "none"
  return [
    "## Component reuse",
    r.rule,
    table(r),
    [`- Personal UI items used: ${list(r.items)}`, `- shadcn basics used: ${list(r.basics)}`, `- Installed but not used (not in the shares): ${list(r.unused.ids)}; ${r.unused.files} files, ${r.unused.lines} lines`, `- Reached by type imports only (not in the shares): ${r.typeOnly.files} files, ${r.typeOnly.lines} lines${r.typeOnly.files ? ` (${r.typeOnly.paths.join(", ")})` : ""}`, `- Main process code, electron/ (not in the shares): ${r.main.files} files, ${r.main.lines} lines`].join("\n"),
    "### Feature code (src/features) with all it imports",
    r.features.total.files ? table(r.features) : "No feature code is used yet.",
    ...(r.unresolved.length ? ["### Unresolved imports (the numbers may be too low)", r.unresolved.map((u) => `- ${u}`).join("\n")] : []),
  ].join("\n\n")
}

export function main(argv, { log = console.log, error = console.error, cwd = process.cwd() } = {}) {
  const folders = argv.filter((a) => a !== "--json")
  try {
    if (folders.length > 1 || folders[0]?.startsWith("-")) throw new Error("Usage: node scripts/reuse.mjs [<app folder>] [--json]")
    const result = measure(resolve(cwd, folders[0] ?? "."))
    log(argv.includes("--json") ? JSON.stringify(result, null, 2) : markdown(result))
    return 0
  } catch (e) {
    error(e.message)
    return 2
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2))
