#!/usr/bin/env node
// @ts-check
/**
 * ui: find and install design-system items from the personal-ui registry. Built for coding agents and people.
 *
 *   node scripts/ui.mjs categories
 *   node scripts/ui.mjs search "searchable table with filters" [--category data] [--limit 5]
 *   node scripts/ui.mjs info data-view-01
 *   node scripts/ui.mjs install data-view-01
 *   node scripts/ui.mjs report
 *
 * It keeps retrieval small on purpose: `search` reads one tiny index and prints a few lines per match, `info`
 * fetches the full props and a usage example for ONE item, and `install` calls the shadcn CLI instead of asking
 * anyone to retype source. Zero dependencies; needs Node 20+.
 *
 * Where the registry is found, in order: --registry, $PERSONAL_UI_REGISTRY, `registries["@personal-ui"]` in
 * components.json, then ./public/r. A value is a URL template with {name}, a base URL, or a folder.
 */
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join, relative, resolve, sep } from "node:path"
import { pathToFileURL } from "node:url"

const NAMESPACE = "@personal-ui"
const MANIFEST = "personal-ui.manifest.json"
/** The command as typed, so every hint can be copied and run as printed. */
const CMD = "node scripts/ui.mjs"
/**
 * The shadcn CLI that installs, exactly as in personal-ui's package-lock.json: the version its registry is built and tested with.
 * It pins the tool only. shadcn's own primitives are downloaded as they are upstream on the day of the install.
 */
export const SHADCN = "shadcn@4.24.1"

/** @typedef {{ id: string, title: string, category: string, level?: string, status: string, version: string, summary: string, purpose?: string, scenarios?: string[], states?: string[], tags: string[], keywords?: string[], platforms: string[], exports: string[] }} IndexItem */
/** @typedef {{ version: number, namespace: string, themeItem: string, categories: { category: string, count: number }[], levels?: { level: string, count: number }[], items: IndexItem[] }} RegistryIndex */
/** @typedef {{ name: string, type: string, required: boolean, description: string }} Prop */
/** @typedef {{ name: string, kind: string, text: string | null, members: { name: string, type: string, optional: boolean, description: string }[] }} TypeDoc */
/** @typedef {{ id: string, title: string, level?: string, purpose?: string, scenarios?: string[], states?: string[], customized?: boolean, status: string, version: string, summary: string, platforms: string[], exports: string[], api: Record<string, Prop[]>, types?: TypeDoc[], example: string | null, dependencies: { npm: string[], shadcn: string[], requires: string[], ships: string[] }, previews: { label: string, route: string }[], files: { path: string, lines: number }[], install: { command: string } }} ItemDocs */
/** @typedef {{ registry: string, items: Record<string, { version: string, status: string, installedAt: string, files: string[] }> }} Manifest */
/** @typedef {{ _: string[], flags: Record<string, string | boolean> }} Args */

// ------------------------------------------------------------------ arguments

const BOOLEAN_FLAGS = new Set(["json", "include-experimental", "dry-run", "overwrite", "skip-theme", "no-configure", "full", "no-example", "stats", "verbose", "help"])

/**
 * Parse `--flag`, `--flag=value` and `--flag value`. Boolean flags never swallow the next word.
 * @param {string[]} argv
 * @returns {Args}
 */
export function parseArgs(argv) {
  /** @type {Args} */
  const out = { _: [], flags: {} }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (!arg.startsWith("--")) {
      out._.push(arg)
      continue
    }
    const [name, inline] = arg.slice(2).split(/=(.*)/s, 2)
    if (inline !== undefined) out.flags[name] = inline
    else if (BOOLEAN_FLAGS.has(name)) out.flags[name] = true
    else out.flags[name] = argv[i + 1] !== undefined && !argv[i + 1].startsWith("--") ? argv[++i] : true
  }
  return out
}

// ------------------------------------------------------------------ search

const STOPWORDS = new Set(
  "a an the with for and or of to in on at by from that this these those is are be i me my we our you your it its need needs want wants like please should would could can will some any all new simple basic using use used add adds show shows display displays create creates build builds make makes component components ui page screen view thing things app apps application user users no not when where which before after have has had there here left right top bottom can may way get got".split(" "),
)

/**
 * Lower-case words, with camelCase and punctuation split, and a light stem so "tables" matches "table".
 * @param {string} text
 * @returns {string[]}
 */
export function tokenize(text) {
  return text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map(stem)
}

/** @param {string} w */
function stem(w) {
  let r = w
  if (r.length > 4 && r.endsWith("ies")) r = `${r.slice(0, -3)}y`
  else if (r.length > 5 && r.endsWith("ing")) r = r.slice(0, -3)
  else if (r.length > 4 && r.endsWith("ed")) r = r.slice(0, -2)
  else if (r.length > 4 && r.endsWith("es") && /(s|x|z|ch|sh)es$/.test(r)) r = r.slice(0, -2)
  else if (r.length > 3 && r.endsWith("s") && !r.endsWith("ss")) r = r.slice(0, -1)
  // "minimize", "minimized" and "minimizing" must meet in the middle.
  return r.length > 4 && r.endsWith("e") ? r.slice(0, -1) : r
}

/** One-time project setup items. They are not components, so they are not searched, but they can be installed and described. */
const SETUP_ITEMS = /** @type {Record<string, string>} */ ({
  "calm-theme": "Calm design tokens: semantic colours (including success, warning, info), chart palette, light and dark, and the density scale. `install` applies it automatically on the first component install; install it alone only to refresh the tokens.",
  "app-providers": "ThemeProvider (light, dark, system), DensityProvider (comfortable, compact) and the app-themed Toaster (@/components/ui/sonner). Wrap the app in <ThemeProvider><DensityProvider>, render <Toaster /> once, and copy the pre-paint script from personal-ui's index.html so the saved theme applies before first paint. Replaces the template's theme-provider.tsx.",
})

/**
 * Everyday UI vocabulary mapped to the words the catalog uses. A synonym counts a little less than the word itself.
 * This is a general thesaurus, not a list of known queries: when search misses because a common phrase is missing,
 * add it here (keys and values are stemmed the same way as queries).
 */
export const SYNONYMS = Object.fromEntries(
  Object.entries(/** @type {Record<string, string>} */ ({
    prompt: "dialog confirm", popup: "dialog", modal: "dialog", overlay: "dialog", alert: "dialog",
    warn: "confirm", warning: "confirm", destructive: "confirm delete", irreversible: "confirm", sure: "confirm", accidental: "confirm", block: "confirm", undo: "confirm",
    placeholder: "empty", blank: "empty", nothing: "empty", zero: "empty", none: "empty", friendly: "empty",
    fail: "error", failed: "error", failure: "error", wrong: "error", problem: "error", broken: "error", oops: "error", exception: "error", banner: "error",
    retry: "error", request: "error",
    launcher: "palette command", shortcut: "command palette", hotkey: "command palette", ctrl: "command palette", cmd: "command palette", quick: "command", action: "command", spotlight: "palette", every: "command",
    divider: "resizable split", splitter: "split", draggable: "resizable", handle: "resizable", movable: "resizable", resize: "resizable", resized: "resizable", side: "split", areas: "pane panel",
    minimize: "collapsible", minimise: "collapsible", shrink: "collapsible", collapse: "collapsible", fold: "collapsible", folds: "collapsible", away: "collapsible",
    menu: "navigation", nav: "navigation", vertical: "sidebar", switch: "switcher",
    grid: "table", spreadsheet: "table", rows: "table", row: "table", browse: "table", records: "table", narrow: "filter",
    graph: "chart", plot: "chart", analytics: "chart metric", trend: "chart", statistic: "metric", business: "metric", executive: "dashboard metric", kpi: "metric dashboard",
    toggle: "settings switch", preference: "settings", option: "settings", config: "settings", configuration: "settings", account: "settings",
    input: "form", field: "form", save: "form", change: "settings",
    attach: "upload", drop: "upload", bytes: "upload", progress: "upload",
    diagnostic: "log", output: "log", console: "log", trace: "log", text: "log", rolling: "log", program: "log", footer: "status", strip: "status", state: "status",
    disk: "file", folder: "file", path: "file", pick: "file",
    org: "team workspace", organization: "team workspace", organisation: "team workspace", company: "team", tenant: "team",
    total: "metric", count: "metric", sum: "metric", summary: "metric", numbers: "metric", figure: "metric",
  })).map(([k, v]) => [stem(k.toLowerCase()), v.split(" ").map(stem)]),
)

/** Fields a query can match, and how much each is worth. Names and tags say more than prose does. */
const FIELD_WEIGHT = { title: 4, id: 3, tags: 3, keywords: 3, exports: 3, scenarios: 2.5, category: 2, summary: 1.5, purpose: 1.5, states: 1 }
/** Score multiplier for items above the primitive level. */
const PREFER_COMPOSED = 1.5
const LEVELS = ["primitive", "composite", "layout", "template"]

/**
 * @typedef {{ item: IndexItem, score: number, matched: string[] }} Hit
 * @param {IndexItem[]} items
 * @param {string} query
 * @param {{ category?: string, platform?: string, level?: string, state?: string, statuses?: string[], limit?: number }} [options]
 * @returns {Hit[]}
 */
export function search(items, query, options = {}) {
  const statuses = options.statuses ?? ["approved"]
  const words = tokenize(query).filter((w) => !STOPWORDS.has(w))
  if (words.length === 0) return []
  /** @type {{ item: IndexItem, perWord: number[], matched: Set<string>, phrase: number }[]} */
  const candidates = []
  for (const item of items) {
    if (!statuses.includes(item.status)) continue
    if (options.category && item.category !== options.category) continue
    if (options.platform && !item.platforms.includes(options.platform)) continue
    if (options.level && item.level !== options.level) continue
    if (options.state && !(item.states ?? []).includes(options.state)) continue
    const fields = {
      title: tokenize(item.title),
      id: tokenize(item.id),
      tags: item.tags.flatMap(tokenize),
      keywords: (item.keywords ?? []).flatMap(tokenize),
      exports: item.exports.flatMap(tokenize),
      category: tokenize(item.category),
      summary: tokenize(item.summary),
      purpose: tokenize(item.purpose ?? ""),
      scenarios: (item.scenarios ?? []).flatMap(tokenize),
      states: (item.states ?? []).flatMap(tokenize),
    }
    /** @type {Set<string>} */
    const matched = new Set()
    const perWord = words.map((word) => {
      let best = 0
      // The word itself, then everyday synonyms for it at 80%.
      for (const [candidate, factor] of [[word, 1], ...(SYNONYMS[word] ?? []).map((w) => [w, 0.8])]) {
        const c = String(candidate)
        for (const [field, tokens] of Object.entries(fields)) {
          const weight = FIELD_WEIGHT[/** @type {keyof typeof FIELD_WEIGHT} */ (field)] * /** @type {number} */ (factor)
          // An exact word counts fully; a shared prefix ("filter" / "filterbar") counts for most of it.
          if (tokens.includes(c)) {
            if (weight > best) best = weight
            matched.add(field)
          } else if (c.length >= 5 && tokens.some((t) => Math.min(t.length, c.length) >= 5 && (t.startsWith(c) || c.startsWith(t)))) {
            if (weight * 0.6 > best) best = weight * 0.6
            matched.add(field)
          }
        }
      }
      return best
    })
    // Words that appear together, in order, in a curated phrase are a much stronger signal than loose overlap.
    let phrase = 0
    const phrases = [item.title, ...item.tags, ...(item.keywords ?? []), ...(item.scenarios ?? [])].map((p) => tokenize(p).join(" "))
    for (let n = Math.min(words.length, 3); n >= 2; n--) {
      for (let i = 0; i + n <= words.length; i++) {
        if (phrases.some((p) => p.includes(words.slice(i, i + n).join(" ")))) phrase += 2 * n
      }
    }
    candidates.push({ item, perWord, matched, phrase })
  }

  // A word that only one item matches says more than a word half the catalog matches ("header" vs "breadcrumb").
  const n = candidates.length
  const idf = words.map((_, w) => {
    const df = candidates.filter((c) => c.perWord[w] > 0).length
    return Math.log(1 + (n - df + 0.5) / (df + 0.5))
  })

  // Most of what was asked for must be found: one shared word in a long query ("payment card checkout") is not a match.
  // Words that appear nowhere in the catalog are the asker's own vocabulary ("loss", "epoch"), so in a long query they
  // do not count against a component that matches the words the catalog does know, as long as two of them match.
  const known = words.filter((_, w) => candidates.some((c) => c.perWord[w] > 0)).length
  const half = Math.ceil(words.length / 2)
  const need = known < words.length ? Math.min(half, Math.max(2, Math.ceil(known / 2))) : half

  /** @type {Hit[]} */
  const hits = []
  for (const c of candidates) {
    if (c.perWord.filter((v) => v > 0).length < need) continue
    // Prefer ready-made composites, layouts and templates over the primitives they are built from: reusing a designed
    // component beats re-assembling one. A primitive still wins when it is the more specific match.
    const levelBoost = c.item.level && c.item.level !== "primitive" ? PREFER_COMPOSED : 1
    const score = (c.perWord.reduce((sum, v, w) => sum + v * idf[w], 0) + c.phrase) * levelBoost
    if (score > 0) hits.push({ item: c.item, score: Math.round(score * 100) / 100, matched: [...c.matched] })
  }
  hits.sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id))
  return hits.slice(0, options.limit ?? 5)
}

// ------------------------------------------------------------------ registry access

/**
 * Turn whatever the user gave us into something `loadJson` can read.
 * @param {string} value URL template with {name}, base URL, or folder
 */
export function normalizeRegistry(value) {
  if (/^https?:\/\//.test(value)) return { kind: /** @type {const} */ ("url"), template: value.includes("{name}") ? value : `${value.replace(/\/+$/, "")}/{name}.json` }
  return { kind: /** @type {const} */ ("dir"), dir: resolve(value) }
}

/**
 * @param {{ flags: Record<string, string | boolean>, cwd: string, env?: NodeJS.ProcessEnv }} ctx
 * @returns {ReturnType<typeof normalizeRegistry> | null}
 */
export function discoverRegistry({ flags, cwd, env = process.env }) {
  if (typeof flags.registry === "string") return normalizeRegistry(flags.registry)
  if (env.PERSONAL_UI_REGISTRY) return normalizeRegistry(env.PERSONAL_UI_REGISTRY)
  const config = readJsonIfExists(join(cwd, "components.json"))
  const configured = config?.registries?.[NAMESPACE]
  const template = typeof configured === "string" ? configured : configured?.url
  if (typeof template === "string") return normalizeRegistry(template)
  if (existsSync(join(cwd, "public", "r", "index.json"))) return normalizeRegistry(join(cwd, "public", "r"))
  return null
}

/**
 * @param {NonNullable<ReturnType<typeof discoverRegistry>>} registry
 * @param {string} name e.g. "index" or "docs/data-view-01"
 * @returns {Promise<any>}
 */
export async function loadJson(registry, name) {
  if (registry.kind === "dir") {
    const file = join(registry.dir, `${name}.json`)
    if (!existsSync(file)) throw new Error(`Not found: ${file}`)
    return JSON.parse(readFileSync(file, "utf8"))
  }
  const url = registry.template.replace("{name}", name)
  let response
  try {
    try {
      response = await fetch(url)
    } catch {
      // A connection kept alive across a long blocking step (the shadcn install) is often closed by the server. Retry once.
      response = await fetch(url)
    }
  } catch {
    throw new Error(`Could not reach the registry at ${url}. Is it running? (In the personal-ui repo: npm run dev serves it on port 5173.)`)
  }
  if (!response.ok) throw new Error(`The registry answered ${response.status} for ${url}`)
  return response.json()
}

// ------------------------------------------------------------------ small helpers

/** @param {string} file */
function readJsonIfExists(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"))
  } catch {
    return null
  }
}

/** Rough token estimate (about four characters each). Labelled as an estimate wherever it is shown. */
export const estimateTokens = (/** @type {string} */ text) => Math.ceil(text.length / 4)

/**
 * @param {string} text
 * @param {number} max
 */
const clip = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

/** The import path for an item's public API, from its index file. */
export const importPath = (/** @type {ItemDocs} */ docs) => {
  const index = docs.files.find((f) => /\/index\.ts$/.test(f.path))
  return index ? `@/${index.path.replace(/^src\//, "").replace(/\/index\.ts$/, "")}` : null
}

// ------------------------------------------------------------------ formatting

/**
 * @param {Hit[]} hits
 * @param {string} query
 * @param {{ statuses: string[], heldBack: IndexItem[], browse?: string }} policy
 */
export function formatSearch(hits, query, policy) {
  const lines = []
  const scope = policy.statuses.join(" and ")
  if (hits.length === 0) lines.push(`No ${scope} items match "${query}".`)
  else lines.push(`${hits.length} ${scope} match${hits.length === 1 ? "" : "es"} for "${query}":`)
  hits.forEach((h, i) => {
    const flag = h.item.status === "approved" ? "" : ` [${h.item.status}]`
    lines.push(`${i + 1}. ${h.item.id}${flag}  ${h.item.title}  (${[h.item.level, h.item.category, h.item.platforms.join(", ")].filter(Boolean).join("; ")})`)
    lines.push(`   ${clip(h.item.summary, 150)}`)
  })
  if (policy.heldBack.length > 0) {
    lines.push(
      `${policy.heldBack.length} experimental item${policy.heldBack.length === 1 ? "" : "s"} also match but have not been approved: ${policy.heldBack.map((h) => h.id).join(", ")}. Add --include-experimental to consider ${policy.heldBack.length === 1 ? "it" : "them"}.`,
    )
  }
  if (hits.length > 0) lines.push(`Next: ${CMD} info <id>`)
  // A miss should be recoverable: show what exists so the next query (or a direct pick) can be better.
  else if (policy.browse) lines.push(`Try other words, or pick from what exists:`, policy.browse)
  return lines.join("\n")
}

/**
 * @param {ItemDocs} docs
 * @param {{ full?: boolean, example?: boolean }} [options]
 */
export function formatInfo(docs, options = {}) {
  const d = docs.dependencies
  const lines = [`${docs.id}  ${docs.title}  (${docs.level ? `${docs.level}, ` : ""}v${docs.version}, ${docs.status}; ${docs.platforms.join(", ")})`, docs.summary]
  if (docs.purpose && docs.purpose !== docs.summary) lines.push(`Purpose: ${docs.purpose}`)
  if (docs.scenarios?.length) lines.push(`Use for: ${docs.scenarios.join("; ")}`)
  if (docs.states?.length) lines.push(`States: ${docs.states.join(", ")}`)
  lines.push("")
  lines.push(`Install: ${CMD} install ${docs.id}   (= ${docs.install.command})`)
  const imp = docs.level === "primitive" ? `@/components/ui/${docs.id}` : importPath(docs)
  if (imp) lines.push(`Import:  import { ${docs.exports.slice(0, 4).join(", ")}${docs.exports.length > 4 ? ", ..." : ""} } from "${imp}"`)
  if (d.requires.length) lines.push(`Also installs: ${d.requires.join(", ")}`)
  if (d.shadcn.length) lines.push(`shadcn primitives: ${d.shadcn.join(", ")}`)
  if (d.npm.length) lines.push(`npm packages: ${d.npm.join(", ")}`)
  if (d.ships.length) lines.push(`Replaces: ${d.ships.join(", ")} (customised version)`)
  lines.push("", "API (* = required):")
  for (const name of docs.exports) {
    const props = docs.api[name]
    if (!props) {
      lines.push(`  ${name}`)
      continue
    }
    lines.push(`  ${name}`)
    for (const p of props) {
      const flat = p.type.replace(/\s+/g, " ")
      const bare = p.required ? flat : flat.replace(/\s*\|\s*undefined$/, "")
      const type = options.full ? bare : clip(bare, 90)
      lines.push(`    ${p.name}${p.required ? "*" : ""}: ${type}${p.description ? `  // ${clip(p.description, 110)}` : ""}`)
    }
  }
  if (docs.types?.length) {
    lines.push("", "Types:")
    for (const t of docs.types) {
      if (t.text) lines.push(`  type ${t.name} = ${clip(t.text.replace(/\s+/g, " "), options.full ? 400 : 160)}`)
      else {
        lines.push(`  ${t.name} {`)
        for (const m of t.members) {
          const flat = m.type.replace(/\s+/g, " ")
          const bare = m.optional ? flat.replace(/\s*\|\s*undefined$/, "") : flat
          lines.push(`    ${m.name}${m.optional ? "?" : ""}: ${clip(bare, options.full ? 400 : 100)}${m.description ? `  // ${clip(m.description, 90)}` : ""}`)
        }
        lines.push("  }")
      }
    }
  }
  if (docs.example && options.example !== false) lines.push("", "Example:", "```tsx", docs.example.trimEnd(), "```")
  const preview = docs.previews[0]
  if (preview) lines.push("", `Live preview: #${preview.route} in the personal-ui app`)
  return lines.join("\n")
}

// ------------------------------------------------------------------ patterns

/** @typedef {{ id: string, title: string, summary: string, useWhen: string[], considerInstead: string[], behavior: string[], flexible: string[], uses: { items: string[], primitives: string[] }, preview: string, example: string }} Pattern */

/** Printed with every pattern, since that is where the choice is made. */
const PATTERN_NOTE = "Patterns are starting points, not templates. Choose by what people do in the app, then adapt, combine or extend them, or use none:\nif nothing here suits the workflow, design your own layout from catalog components. Usability comes before following a pattern."

/** @param {Pattern[]} patterns */
export function formatPatterns(patterns) {
  const entries = patterns.map((p) => [`${p.id}  ${p.summary}`, ...p.useWhen.map((u) => `   - ${u}`), `   Made with: ${p.uses.items.join(", ")}`].join("\n"))
  return [PATTERN_NOTE, ...entries, `Next: ${CMD} patterns <id> for its behavior, what is free to change, and an example.`].join("\n\n")
}

/**
 * @param {Pattern} p
 * @param {{ example?: boolean }} [options]
 */
export function formatPattern(p, options = {}) {
  const list = (/** @type {string} */ heading, /** @type {string[]} */ lines) => ["", heading, ...lines.map((l) => `  - ${l}`)]
  const lines = [
    `${p.id}  ${p.title}  (pattern: a recipe, not something to install)`,
    p.summary,
    ...list("Use when:", p.useWhen),
    ...list("Consider instead:", p.considerInstead),
    ...list("Behavior to keep, so apps feel familiar:", p.behavior),
    ...list("Free to change, so the app keeps its own identity:", p.flexible),
    "",
    `The example uses: ${[...p.uses.items, ...p.uses.primitives].join(", ")}`,
    `Install what your version needs, for example: ${CMD} install ${p.uses.items.join(" ")}`,
  ]
  if (p.example && options.example !== false) lines.push("", "Example (one way to do it):", "```tsx", p.example.trimEnd(), "```")
  lines.push("", `Live preview: #${p.preview} in the personal-ui app`, "", PATTERN_NOTE)
  return lines.join("\n")
}

// ------------------------------------------------------------------ install planning

/**
 * Items that will be installed for `ids`, dependencies first, with a flag for ones the user did not ask for.
 * @param {string[]} ids
 * @param {(id: string) => Promise<ItemDocs>} getDocs
 */
export async function planInstall(ids, getDocs) {
  /** @type {{ id: string, requested: boolean }[]} */
  const order = []
  /** @type {Set<string>} */
  const seen = new Set()
  /** @param {string} id @param {boolean} requested */
  async function visit(id, requested) {
    if (seen.has(id)) return
    seen.add(id)
    const docs = await getDocs(id)
    for (const dep of docs.dependencies.requires) await visit(dep, false)
    order.push({ id, requested })
  }
  for (const id of ids) await visit(id, true)
  return order
}

/**
 * Files a shadcn `--dry-run` says it would overwrite or create.
 * @param {string} output
 */
export function parseDryRun(output) {
  const clean = output.replace(/\u001b\[[0-9;?]*[a-zA-Z]/g, "")
  /** @type {{ overwrite: string[], create: string[] }} */
  const result = { overwrite: [], create: [] }
  for (const line of clean.split(/\r?\n/)) {
    const m = line.match(/^[│\s]*([~+])\s+(\S+)\s+(overwrite|create)\b/)
    if (m) result[m[3] === "overwrite" ? "overwrite" : "create"].push(m[2])
  }
  return result
}

/**
 * Files the shadcn CLI asked about overwriting.
 * @param {string} output
 */
export function findConflicts(output) {
  return [...new Set([...output.matchAll(/The file (\S+) already exists/g)].map((m) => m[1]))]
}

/**
 * Add the registry to components.json when it is missing, so `@personal-ui/...` resolves.
 * @param {any} config parsed components.json
 * @param {string} template URL template
 * @returns {{ config: any, changed: boolean }}
 */
export function withRegistry(config, template) {
  if (config.registries?.[NAMESPACE]) return { config, changed: false }
  return { config: { ...config, registries: { ...(config.registries ?? {}), [NAMESPACE]: template } }, changed: true }
}

/**
 * Has the Calm theme been applied to this project's stylesheet? Its status tokens alone do not say so: a plain
 * `shadcn add` of anything that depends on the theme adds those without replacing the project's own colours. The marker
 * is therefore the status token plus Calm's accent (hue 262).
 * @param {string} cwd
 * @param {any} config
 */
export function themeApplied(cwd, config) {
  const css = join(cwd, config?.tailwind?.css ?? "src/index.css")
  if (!existsSync(css)) return false
  const text = readFileSync(css, "utf8")
  return /--success\s*:/.test(text) && /--primary\s*:\s*oklch\([^)]*\b262\b/.test(text)
}

/** @param {string} cwd @returns {Manifest | null} */
const readManifest = (cwd) => readJsonIfExists(join(cwd, MANIFEST))

// ------------------------------------------------------------------ collections

/** A collection is a machine-readable list of chosen components, written by the catalog or by `manifest create`. */
export const COLLECTION_SCHEMA = "personal-ui/collection@1"
export const COLLECTION_FILE = "personal-ui.collection.json"

/**
 * @param {RegistryIndex} index
 * @param {string[]} ids
 * @param {{ name?: string, config?: Record<string, Record<string, unknown>> }} [options] `config`: per-item settings keyed by id
 */
export function buildCollection(index, ids, options = {}) {
  const unknown = ids.filter((id) => !index.items.some((i) => i.id === id))
  if (unknown.length) throw new Error(`No item called ${unknown.map((u) => `"${u}"`).join(", ")}. Find ids with: ${CMD} search "<words>".`)
  return {
    schema: COLLECTION_SCHEMA,
    name: options.name ?? "collection",
    items: [...new Set(ids)].map((id) => {
      const item = /** @type {IndexItem} */ (index.items.find((i) => i.id === id))
      return { id, version: item.version, level: item.level ?? null, status: item.status, config: options.config?.[id] ?? {} }
    }),
  }
}

/**
 * @param {RegistryIndex} index
 * @param {any} collection parsed JSON
 * @returns {{ errors: string[], warnings: string[] }}
 */
export function checkCollection(index, collection) {
  /** @type {string[]} */ const errors = []
  /** @type {string[]} */ const warnings = []
  if (collection?.schema !== COLLECTION_SCHEMA) errors.push(`schema must be "${COLLECTION_SCHEMA}"`)
  if (!Array.isArray(collection?.items)) {
    errors.push("items must be a list")
    return { errors, warnings }
  }
  /** @type {Set<string>} */ const seen = new Set()
  for (const entry of collection.items) {
    const id = entry?.id
    if (typeof id !== "string") {
      errors.push("every item needs an id")
      continue
    }
    if (seen.has(id)) errors.push(`${id} is listed twice`)
    seen.add(id)
    const item = index.items.find((i) => i.id === id)
    if (!item) errors.push(`${id} is not in the registry`)
    else {
      if (entry.version && entry.version !== item.version) warnings.push(`${id}: collection has v${entry.version}, registry has v${item.version}`)
      if (item.status !== "approved") warnings.push(`${id} is ${item.status}, not approved`)
    }
    if (entry.config !== undefined && (typeof entry.config !== "object" || entry.config === null || Array.isArray(entry.config))) errors.push(`${id}: config must be an object`)
  }
  return { errors, warnings }
}

// ------------------------------------------------------------------ report

/**
 * @param {string} dir
 * @returns {string[]}
 */
function walkSource(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name)
    if (e.isDirectory()) return e.name === "node_modules" ? [] : walkSource(p)
    return /\.(ts|tsx)$/.test(e.name) && !e.name.endsWith(".d.ts") ? [p] : []
  })
}

const countLines = (/** @type {string} */ file) => readFileSync(file, "utf8").split("\n").length

/**
 * Which registry items and shadcn primitives a folder of app code imports.
 * @param {string} cwd
 * @param {string[]} files project-relative paths
 */
export function usedByFiles(cwd, files) {
  /** @type {Set<string>} */ const items = new Set()
  /** @type {Set<string>} */ const primitives = new Set()
  for (const file of files) {
    const text = readFileSync(join(cwd, file), "utf8")
    for (const m of text.matchAll(/from\s+["']@\/registry\/(?:components|blocks|layouts)\/([a-z0-9-]+)/g)) items.add(m[1])
    for (const m of text.matchAll(/from\s+["']@\/components\/ui\/([a-z0-9-]+)/g)) primitives.add(m[1])
  }
  return { items: [...items].sort(), primitives: [...primitives].sort() }
}

/**
 * How much of the renderer UI code came from the registry, and how much is the app's own.
 * @param {string} cwd
 * @param {{ only?: string }} [options] `only`: a folder (for example src/features/csv) to report on separately
 */
export function buildReport(cwd, options = {}) {
  const only = options.only ? options.only.replace(/\\/g, "/").replace(/\/$/, "") : null
  const manifest = readManifest(cwd)
  const src = join(cwd, "src")
  const toRel = (/** @type {string} */ p) => relative(cwd, p).split(sep).join("/")
  const all = walkSource(src).map(toRel)
  const fromRegistry = new Set(Object.values(manifest?.items ?? {}).flatMap((i) => i.files))
  // shadcn primitives and the standard helpers come from the registry flow too, even if no item lists them.
  const isShared = (/** @type {string} */ f) => fromRegistry.has(f) || f.startsWith("src/components/ui/") || f.startsWith("src/hooks/") || f === "src/lib/utils.ts" || f.startsWith("src/registry/")
  const reused = all.filter(isShared)
  const own = all.filter((f) => !isShared(f))
  const sum = (/** @type {string[]} */ files) => files.reduce((n, f) => n + countLines(join(cwd, f)), 0)
  const reusedLines = sum(reused)
  const ownLines = sum(own)
  const total = reusedLines + ownLines
  const featureFiles = only ? own.filter((f) => f === only || f.startsWith(`${only}/`)) : []
  return {
    feature: only
      ? { path: only, files: featureFiles.length, lines: sum(featureFiles), ...usedByFiles(cwd, featureFiles) }
      : null,
    items: Object.entries(manifest?.items ?? {}).map(([id, i]) => ({ id, version: i.version, status: i.status, installedAt: i.installedAt, files: i.files.length })),
    reusedFiles: reused.length,
    reusedLines,
    ownFiles: own.map((f) => ({ file: f, lines: countLines(join(cwd, f)) })),
    ownLines,
    reusePercent: total ? Math.round((reusedLines / total) * 100) : 0,
  }
}

/** @param {ReturnType<typeof buildReport>} r */
export function formatReport(r) {
  const lines = ["Registry items in this project:"]
  if (r.items.length === 0) lines.push(`  (none recorded. Install with: ${CMD} install <id>)`)
  for (const i of r.items) lines.push(`  ${i.id}  v${i.version}  ${i.status}  ${i.files} files  installed ${i.installedAt}`)
  lines.push("", `Renderer code (src/, TypeScript): ${r.reusedLines + r.ownLines} lines`)
  lines.push(`  from the registry / shadcn: ${r.reusedLines} lines in ${r.reusedFiles} files (${r.reusePercent}%)`)
  lines.push(`  written for this app:       ${r.ownLines} lines in ${r.ownFiles.length} files (${100 - r.reusePercent}%)`)
  for (const f of r.ownFiles) lines.push(`    ${f.file}  ${f.lines}`)
  if (r.feature) {
    lines.push("", `This feature (${r.feature.path}): ${r.feature.lines} lines in ${r.feature.files} files`)
    lines.push(`  registry items it imports: ${r.feature.items.join(", ") || "none"}`)
    lines.push(`  shadcn primitives it imports: ${r.feature.primitives.join(", ") || "none"}`)
  }
  lines.push("", "Lines are a rough proxy for reuse. Report deviations from the design system separately.")
  return lines.join("\n")
}

// ------------------------------------------------------------------ commands

const HELP = `ui: find and install personal-ui design-system items. Run as: ${CMD} <command>

  patterns [<id>] [--no-example] [--json]
                                     starting points for whole screens, chosen by workflow; with an id: behavior, freedom, example
  categories                      categories and item counts
  search <words> [options]        top matches (approved items only by default); finds primitives, composites, layouts, templates
      --level <primitive|composite|layout|template>  --category <name>  --state <loading|empty|error|...>
      --platform <web|electron>  --limit <n>  --include-experimental  --json
  info <id> [--full] [--no-example] [--json]
                                     props, usage example, dependencies for ONE item
  install <id...> [--manifest <file>] [--include-experimental] [--dry-run] [--overwrite] [--skip-theme]
                                     ids may also be the setup items calm-theme and app-providers (theme tokens; theme, density and toast providers)
                                     install with the shadcn CLI and record it in ${MANIFEST}; ids may be primitives
                                     (shadcn/ui elements) or registry items; --manifest installs a saved collection
  manifest create <id...> [--name <n>] [--out <file>]
                                     write a collection of chosen components (default file ${COLLECTION_FILE})
  manifest check <file>              validate a collection against the registry
  report [--only <folder>] [--json]  how much of this app's UI came from the registry; --only focuses on one feature folder

Global: --registry <url|folder>  --cwd <folder>  --stats (print a rough token estimate)
Registry is read from --registry, $PERSONAL_UI_REGISTRY, components.json, or ./public/r.`

/**
 * @typedef {{ out: (s: string) => void, err: (s: string) => void, cwd: string, env: NodeJS.ProcessEnv, runShadcn: (args: string[], cwd: string) => { status: number, output: string }, today: () => string }} Io
 */

/** @type {Io["runShadcn"]} */
const defaultRunShadcn = (args, cwd) => {
  const win = process.platform === "win32"
  const result = spawnSync(win ? "npx.cmd" : "npx", ["--yes", SHADCN, ...args], { cwd, encoding: "utf8", shell: win })
  return { status: result.status ?? 1, output: `${result.stdout ?? ""}${result.stderr ?? ""}` }
}

/**
 * Run one command. Returns the process exit code. All I/O goes through `io` so tests can drive it.
 * @param {string[]} argv
 * @param {Partial<Io>} [overrides]
 */
export async function run(argv, overrides = {}) {
  /** @type {Io} */
  const io = {
    out: (s) => console.log(s),
    err: (s) => console.error(s),
    cwd: process.cwd(),
    env: process.env,
    runShadcn: defaultRunShadcn,
    today: () => new Date().toISOString().slice(0, 10),
    ...overrides,
  }
  const args = parseArgs(argv)
  const [command, ...rest] = args._
  if (!command || args.flags.help || command === "help") {
    io.out(HELP)
    return command || args.flags.help ? 0 : 1
  }
  if (typeof args.flags.cwd === "string") io.cwd = resolve(args.flags.cwd)
  const print = (/** @type {string} */ text) => {
    io.out(text)
    if (args.flags.stats) io.err(`(~${estimateTokens(text)} tokens, ${text.length} characters; an estimate)`)
  }

  try {
    const registry = discoverRegistry({ flags: args.flags, cwd: io.cwd, env: io.env })
    if (!registry) throw new Error(`No registry found. Pass --registry <url|folder>, set PERSONAL_UI_REGISTRY, or add registries["${NAMESPACE}"] to components.json.`)
    /** @type {() => Promise<RegistryIndex>} */
    const getIndex = () => loadJson(registry, "index")
    /** @type {(id: string) => Promise<ItemDocs>} */
    const getDocs = async (id) => {
      try {
        return await loadJson(registry, `docs/${id}`)
      } catch (e) {
        const index = await getIndex()
        // Only blame the name when the index really lacks it; a network or server failure must surface as itself.
        if (index.items.some((i) => i.id === id)) throw e
        const close = index.items.map((i) => i.id).filter((i) => i.includes(id) || id.includes(i))
        throw new Error(`No item called "${id}".${close.length ? ` Did you mean ${close.join(", ")}?` : ` Known items: ${index.items.map((i) => i.id).join(", ")}.`}`, { cause: e })
      }
    }

    if (command === "patterns") {
      /** @type {Pattern[]} */
      let patterns
      try {
        patterns = (await loadJson(registry, "patterns")).patterns
      } catch (e) {
        await getIndex() // An unreachable registry reports that itself; what is left is a registry built before patterns.
        throw new Error(`This registry has no patterns. Choose a layout with: ${CMD} search "<words>" --level layout`, { cause: e })
      }
      const id = rest[0]
      const pattern = patterns.find((p) => p.id === id)
      if (id && !pattern) throw new Error(`No pattern called "${id}". Patterns: ${patterns.map((p) => p.id).join(", ")}.`)
      if (args.flags.json) print(JSON.stringify(pattern ?? patterns.map(({ example: _example, ...p }) => p), null, 1))
      else print(pattern ? formatPattern(pattern, { example: !args.flags["no-example"] }) : formatPatterns(patterns))
      return 0
    }

    if (command === "categories") {
      const index = await getIndex()
      const byCategory = (/** @type {string} */ c) => index.items.filter((i) => i.category === c).map((i) => i.id).join(", ")
      const text = index.categories.map((c) => `${c.category} (${c.count}): ${byCategory(c.category)}`).join("\n")
      const levels = index.levels?.length ? `\nBy level: ${index.levels.map((l) => `${l.level} (${l.count})`).join(", ")}` : ""
      print(args.flags.json ? JSON.stringify({ categories: index.categories, levels: index.levels ?? [] }) : `${text}${levels}`)
      return 0
    }

    if (command === "search") {
      const query = rest.join(" ").trim()
      if (!query) throw new Error(`Give a few words to search for, e.g. ${CMD} search "searchable table".`)
      const index = await getIndex()
      const statuses = args.flags["include-experimental"] ? ["approved", "experimental"] : ["approved"]
      const options = {
        category: typeof args.flags.category === "string" ? args.flags.category : undefined,
        platform: typeof args.flags.platform === "string" ? args.flags.platform : undefined,
        level: typeof args.flags.level === "string" ? args.flags.level : undefined,
        state: typeof args.flags.state === "string" ? args.flags.state : undefined,
        limit: typeof args.flags.limit === "string" ? Math.max(1, Number.parseInt(args.flags.limit, 10) || 5) : 5,
      }
      if (options.level && !LEVELS.includes(options.level)) throw new Error(`--level must be one of ${LEVELS.join(", ")}.`)
      const hits = search(index.items, query, { ...options, statuses })
      const heldBack = statuses.includes("experimental") ? [] : search(index.items, query, { ...options, statuses: ["experimental"] }).map((h) => h.item)
      if (args.flags.json) print(JSON.stringify({ query, statuses, hits: hits.map((h) => ({ id: h.item.id, title: h.item.title, level: h.item.level, status: h.item.status, category: h.item.category, summary: h.item.summary, score: h.score, matched: h.matched })), heldBack: heldBack.map((i) => i.id) }, null, 1))
      else {
        const browse = index.categories.map((c) => `  ${c.category}: ${index.items.filter((i) => i.category === c.category && statuses.includes(i.status)).map((i) => i.id).join(", ") || "(none approved)"}`).join("\n")
        print(formatSearch(hits, query, { statuses, heldBack, browse }))
      }
      return 0
    }

    if (command === "info") {
      const id = rest[0]
      if (!id) throw new Error(`Give an item id, e.g. ${CMD} info data-view-01. See: ${CMD} categories.`)
      if (SETUP_ITEMS[id]) {
        print(`${id}  (project setup item, not a component)\n${SETUP_ITEMS[id]}\nInstall: ${CMD} install ${id}`)
        return 0
      }
      const docs = await getDocs(id)
      print(args.flags.json ? JSON.stringify(docs, null, 1) : formatInfo(docs, { full: Boolean(args.flags.full), example: !args.flags["no-example"] }))
      return 0
    }

    if (command === "install") {
      /** @type {string[]} */
      let requestedIds = rest
      if (typeof args.flags.manifest === "string") {
        const collection = readJsonIfExists(resolve(io.cwd, args.flags.manifest))
        if (!collection) throw new Error(`Cannot read the collection ${args.flags.manifest}. Create one with: ${CMD} manifest create <id...>`)
        const checked = checkCollection(await getIndex(), collection)
        if (checked.errors.length) throw new Error(`The collection is not valid:\n  ${checked.errors.join("\n  ")}`)
        for (const w of checked.warnings) io.err(`warning: ${w}`)
        requestedIds = [...new Set([...rest, ...collection.items.map((/** @type {{ id: string }} */ i) => i.id)])]
      }
      if (requestedIds.length === 0) throw new Error(`Give at least one item id, e.g. ${CMD} install data-view-01.`)
      const setupIds = requestedIds.filter((id) => SETUP_ITEMS[id])
      if (setupIds.length) {
        requestedIds = requestedIds.filter((id) => !SETUP_ITEMS[id])
        const setupConfigPath = join(io.cwd, "components.json")
        const setupConfig = readJsonIfExists(setupConfigPath)
        if (!setupConfig) throw new Error(`No components.json in ${io.cwd}. Run this inside a shadcn project (npx ${SHADCN} init).`)
        const setupTemplate = registry.kind === "url" ? registry.template : null
        const withReg = withRegistry(setupConfig, setupTemplate ?? "")
        if (withReg.changed && !setupTemplate) throw new Error(`components.json has no ${NAMESPACE} registry, and the registry here is a folder. Serve it over http and pass --registry <url>.`)
        // The providers are built on the Calm tokens, and only an overwriting add of the theme applies its colours.
        if (setupIds.includes("app-providers") && !setupIds.includes("calm-theme")) setupIds.unshift("calm-theme")
        // These items replace files the shadcn template created (theme-provider.tsx, the tokens), so --overwrite is implied.
        if (args.flags["dry-run"]) {
          print(`Would install ${setupIds.join(", ")}: shadcn add ${setupIds.map((id) => `${NAMESPACE}/${id}`).join(" ")} --overwrite${withReg.changed ? ` (and add the ${NAMESPACE} registry to components.json)` : ""}`)
        } else {
          if (withReg.changed) writeFileSync(setupConfigPath, `${JSON.stringify(withReg.config, null, 2)}\n`)
          const r = io.runShadcn(["add", ...setupIds.map((id) => `${NAMESPACE}/${id}`), "--overwrite", "-y"], io.cwd)
          if (args.flags.verbose) io.err(r.output)
          if (r.status !== 0) throw new Error(`The shadcn CLI failed:\n${r.output.trim().split("\n").slice(-12).join("\n")}`)
          print(`Installed ${setupIds.join(", ")}.${setupIds.includes("app-providers") ? " Render <Toaster /> from @/components/ui/sonner once, and wrap the app in ThemeProvider and DensityProvider." : ""}`)
        }
        if (requestedIds.length === 0) return 0
      }
      const index = await getIndex()
      const allowed = args.flags["include-experimental"] ? ["approved", "experimental"] : ["approved"]
      for (const id of requestedIds) {
        const item = index.items.find((i) => i.id === id)
        if (!item) throw new Error(`No item called "${id}". Known items: ${index.items.map((i) => i.id).join(", ")}.`)
        if (!allowed.includes(item.status)) throw new Error(`${id} is ${item.status}, not approved. Ask the owner to approve it, or pass --include-experimental if you are allowed to use unreviewed items.`)
      }
      const isPrimitive = (/** @type {string} */ id) => index.items.find((i) => i.id === id)?.level === "primitive"
      const primitiveIds = requestedIds.filter(isPrimitive)
      const itemIds = requestedIds.filter((id) => !isPrimitive(id))
      if (primitiveIds.length) {
        const docsList = await Promise.all(primitiveIds.map(getDocs))
        const custom = docsList.filter((d) => d.customized).map((d) => d.id)
        if (custom.length) throw new Error(`${custom.join(", ")} ${custom.length === 1 ? "is a customised primitive" : "are customised primitives"}: install an item that uses ${custom.length === 1 ? "it" : "them"} (the item ships our version), do not run shadcn add for ${custom.length === 1 ? "it" : "them"}.`)
        const configPath = join(io.cwd, "components.json")
        if (!readJsonIfExists(configPath)) throw new Error(`No components.json in ${io.cwd}. Run this inside a shadcn project (npx ${SHADCN} init).`)
        if (args.flags["dry-run"]) {
          print(`Would install primitives ${primitiveIds.join(", ")}: shadcn add ${primitiveIds.join(" ")}${args.flags.overwrite ? " --overwrite" : ""} (the standard shadcn/ui source, from your project's configured style)`)
        } else {
          const r = io.runShadcn(["add", ...primitiveIds, "-y", ...(args.flags.overwrite ? ["--overwrite"] : [])], io.cwd)
          if (args.flags.verbose) io.err(r.output)
          if (r.status !== 0) throw new Error(`The shadcn CLI failed:\n${r.output.trim().split("\n").slice(-12).join("\n")}`)
          const conflicts = findConflicts(r.output)
          if (conflicts.length) throw new Error(`The shadcn CLI stopped at an overwrite prompt for: ${conflicts.join(", ")}. The primitive install may be partial. If you have not edited them by hand, re-run: ${CMD} install ${requestedIds.join(" ")} --overwrite${args.flags["include-experimental"] ? " --include-experimental" : ""}`)
          const missing = docsList.flatMap((d) => d.files.map((f) => f.path).filter((f) => !existsSync(join(io.cwd, f))))
          if (missing.length) throw new Error(`Install incomplete: missing ${missing.join(", ")}. Run again with --verbose to see the shadcn CLI's output.`)
          /** @type {Manifest} */
          const record = readManifest(io.cwd) ?? { registry: registry.kind === "url" ? registry.template : "", items: {} }
          for (const d of docsList) record.items[d.id] = { version: d.version, status: d.status, installedAt: io.today(), files: d.files.map((f) => f.path) }
          writeFileSync(join(io.cwd, MANIFEST), `${JSON.stringify(record, null, 2)}\n`)
          print(`Installed primitives ${primitiveIds.join(", ")}. Recorded in ${MANIFEST}.${itemIds.length ? "" : `\n${primitiveIds.map((id) => `Next: ${CMD} info ${id}`).join("\n")}`}`)
        }
        if (itemIds.length === 0) return 0
      }
      const plan = await planInstall(itemIds, getDocs)
      const unapproved = plan.filter((p) => !p.requested && !allowed.includes(/** @type {IndexItem} */ (index.items.find((i) => i.id === p.id)).status))
      if (unapproved.length) throw new Error(`Installing ${itemIds.join(", ")} would also install unapproved items (${unapproved.map((u) => u.id).join(", ")}). Pass --include-experimental to allow it.`)

      const configPath = join(io.cwd, "components.json")
      const config = readJsonIfExists(configPath)
      if (!config) throw new Error(`No components.json in ${io.cwd}. Run this inside a shadcn project (npx ${SHADCN} init).`)
      const needsTheme = !args.flags["skip-theme"] && !themeApplied(io.cwd, config)
      const template = registry.kind === "url" ? registry.template : null
      const configured = withRegistry(config, template ?? "")
      if (configured.changed && !template) throw new Error(`components.json has no ${NAMESPACE} registry, and the registry here is a folder. Serve it over http and pass --registry <url>.`)

      const steps = [
        ...(configured.changed ? [`add ${NAMESPACE} registry to components.json (${template})`] : []),
        ...(needsTheme ? [`apply the theme: shadcn add ${NAMESPACE}/${index.themeItem} --overwrite`] : []),
        `shadcn add ${plan.map((p) => `${NAMESPACE}/${p.id}`).join(" ")}${args.flags.overwrite ? " --overwrite" : ""}`,
      ]
      if (args.flags["dry-run"]) {
        const lines = [`Would install ${plan.map((p) => (p.requested ? p.id : `${p.id} (dependency)`)).join(", ")}:`, ...steps.map((s) => `  - ${s}`)]
        // Ask the shadcn CLI what it would do to existing files. Only possible when the registry is already configured.
        if (!configured.changed) {
          const preview = io.runShadcn(["add", ...plan.map((p) => `${NAMESPACE}/${p.id}`), "--dry-run"], io.cwd)
          const d = parseDryRun(preview.output)
          if (preview.status === 0 && (d.create.length || d.overwrite.length)) {
            lines.push(`  files: ${d.create.length} new, ${d.overwrite.length} would be overwritten`)
            if (d.overwrite.length) lines.push(`  overwritten: ${d.overwrite.join(", ")}`, `  (installing needs --overwrite for these; only do that if nobody edited them by hand)`)
          }
        }
        print(lines.join("\n"))
        return 0
      }
      if (configured.changed) writeFileSync(configPath, `${JSON.stringify(configured.config, null, 2)}\n`)
      /** @param {string[]} shadcnArgs */
      const shadcn = (shadcnArgs) => {
        const r = io.runShadcn([...shadcnArgs, "-y"], io.cwd)
        if (args.flags.verbose) io.err(r.output)
        if (r.status !== 0) throw new Error(`The shadcn CLI failed:\n${r.output.trim().split("\n").slice(-12).join("\n")}`)
        // The shadcn CLI stops at a yes/no prompt when a file differs from the registry's version, and still exits 0.
        const conflicts = findConflicts(r.output)
        if (conflicts.length) {
          throw new Error(
            `The shadcn CLI stopped at an overwrite prompt for: ${conflicts.join(", ")}. The install may be partial (new files can already be written).\n` +
              `Compare them (git diff, or: npx ${SHADCN} add ${NAMESPACE}/<id> --diff <path>). If you have not edited them by hand, re-run with --overwrite to replace them.`,
          )
        }
      }
      if (needsTheme) shadcn(["add", `${NAMESPACE}/${index.themeItem}`, "--overwrite"])
      // Preview first. The shadcn CLI writes new files before it asks about conflicting ones, so a conflict found
      // mid-install would leave the project half installed. Checking up front keeps a refusal truly side-effect free.
      // The preview also tells us what will really change, which the install's own output does not say reliably.
      const preview = parseDryRun(io.runShadcn(["add", ...plan.map((p) => `${NAMESPACE}/${p.id}`), "--dry-run"], io.cwd).output)
      if (preview.overwrite.length && !args.flags.overwrite) {
        throw new Error(
          `Nothing was installed. These existing files differ from the registry's version: ${preview.overwrite.join(", ")}.\n` +
            `Compare them (git diff, or: npx ${SHADCN} add ${NAMESPACE}/<id> --diff <path>). If nobody edited them by hand (always true in a project you just created), re-run: ${CMD} install ${requestedIds.join(" ")} --overwrite${args.flags["include-experimental"] ? " --include-experimental" : ""}`,
        )
      }
      const created = preview.create
      const updated = preview.overwrite
      shadcn(["add", ...plan.map((p) => `${NAMESPACE}/${p.id}`), ...(args.flags.overwrite ? ["--overwrite"] : [])])

      // Trust the files on disk, not the exit code: every file each item declares must now exist.
      /** @type {Record<string, ItemDocs>} */
      const installedDocs = {}
      for (const p of plan) installedDocs[p.id] = await getDocs(p.id)
      const missing = plan.flatMap((p) => installedDocs[p.id].files.map((f) => f.path).filter((f) => !existsSync(join(io.cwd, f))).map((f) => `${f} (${p.id})`))
      if (missing.length) throw new Error(`Install incomplete: ${missing.length} file${missing.length === 1 ? " is" : "s are"} missing, for example ${missing.slice(0, 3).join(", ")}. Run again with --verbose to see the shadcn CLI's output.`)

      /** @type {Manifest} */
      const manifest = readManifest(io.cwd) ?? { registry: template ?? "", items: {} }
      for (const p of plan) {
        const docs = installedDocs[p.id]
        manifest.items[p.id] = { version: docs.version, status: docs.status, installedAt: io.today(), files: docs.files.map((f) => f.path) }
      }
      writeFileSync(join(io.cwd, MANIFEST), `${JSON.stringify(manifest, null, 2)}\n`)
      print(
        [
          `Installed ${plan.map((p) => (p.requested ? p.id : `${p.id} (dependency)`)).join(", ")}.`,
          created.length + updated.length === 0
            ? `No files changed (already installed and up to date). Recorded in ${MANIFEST}.`
            : `${created.length} files created, ${updated.length} replaced. Recorded in ${MANIFEST}.`,
          ...(needsTheme ? ["Applied the Calm theme (first install in this project)."] : []),
          ...plan.filter((p) => p.requested).map((p) => `Next: ${CMD} info ${p.id}`),
        ].join("\n"),
      )
      return 0
    }

    if (command === "manifest") {
      const [action, ...ids] = rest
      const index = await getIndex()
      if (action === "create") {
        if (ids.length === 0) throw new Error(`Give at least one id, e.g. ${CMD} manifest create data-table filter-bar --name csv-explorer.`)
        const collection = buildCollection(index, ids, { name: typeof args.flags.name === "string" ? args.flags.name : undefined })
        const text = `${JSON.stringify(collection, null, 2)}\n`
        if (typeof args.flags.out === "string") {
          writeFileSync(resolve(io.cwd, args.flags.out), text)
          print(`Wrote ${collection.items.length} item${collection.items.length === 1 ? "" : "s"} to ${args.flags.out}. Install them with: ${CMD} install --manifest ${args.flags.out}`)
        } else print(text.trimEnd())
        return 0
      }
      if (action === "check") {
        const file = ids[0]
        if (!file) throw new Error(`Give a collection file, e.g. ${CMD} manifest check ${COLLECTION_FILE}.`)
        const collection = readJsonIfExists(resolve(io.cwd, file))
        if (!collection) throw new Error(`Cannot read ${file} as JSON.`)
        const { errors, warnings } = checkCollection(index, collection)
        print([...errors.map((e) => `error: ${e}`), ...warnings.map((w) => `warning: ${w}`), errors.length ? "Not valid." : `Valid: ${collection.items.length} item${collection.items.length === 1 ? "" : "s"}.`].join("\n"))
        return errors.length ? 1 : 0
      }
      throw new Error(`Use "${CMD} manifest create <id...>" or "${CMD} manifest check <file>".`)
    }

    if (command === "report") {
      const report = buildReport(io.cwd, { only: typeof args.flags.only === "string" ? args.flags.only : undefined })
      print(args.flags.json ? JSON.stringify(report, null, 1) : formatReport(report))
      return 0
    }

    io.err(`Unknown command "${command}".\n\n${HELP}`)
    return 1
  } catch (e) {
    io.err(`ui: ${e instanceof Error ? e.message : String(e)}`)
    return 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.argv.slice(2)).then((code) => process.exit(code))
}
