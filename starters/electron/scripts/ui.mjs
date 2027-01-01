#!/usr/bin/env node
// @ts-check
/**
 * ui: find and install design-system items from the personal-ui registry. Built for coding agents and people.
 *
 *   node scripts/ui.mjs categories
 *   node scripts/ui.mjs search "searchable table with filters" [--category data] [--limit 5]
 *   node scripts/ui.mjs info data-view-01
 *   node scripts/ui.mjs install data-view-01
 *   node scripts/ui.mjs updates
 *   node scripts/ui.mjs update data-view-01 --dry-run
 *   node scripts/ui.mjs report
 *
 * In package.json as "ui", npm needs a `--`: `npm run ui -- install button --dry-run`. Without it npm keeps the flag for itself, and
 * the dry run becomes an install.
 *
 * It keeps retrieval small on purpose: `search` reads one tiny index and prints a few lines per match, `info`
 * fetches the full props and a usage example for ONE item, and `install` calls the shadcn CLI instead of asking
 * anyone to retype source. `updates` and `update` use the same staged comparison for what is installed already, and never
 * replace a file the app edited unless told to. Zero dependencies; needs Node 20+.
 *
 * Where the registry is found, in order: --registry, $PERSONAL_UI_REGISTRY, `registries["@personal-ui"]` in
 * components.json, then ./public/r. A value is a URL template with {name}, a base URL, or a folder.
 */
import { spawnSync } from "node:child_process"
import { createHash, randomUUID } from "node:crypto"
import { accessSync, constants, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmdirSync, rmSync, statSync, writeFileSync } from "node:fs"
import { hostname, tmpdir } from "node:os"
import { delimiter, dirname, isAbsolute, join, relative, resolve, sep } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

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
/** @typedef {{ id: string, title: string, level?: string, purpose?: string, scenarios?: string[], states?: string[], customized?: boolean, status: string, version: string, summary: string, platforms: string[], exports: string[], api: Record<string, Prop[]>, types?: TypeDoc[], example: string | null, dependencies: { npm: string[], shadcn: string[], requires: string[], ships: string[] }, previews: { label: string, route: string }[], files: { path: string, lines: number }[], install: { command: string, names?: string[] } }} ItemDocs */
/** @typedef {{ registry: string, items: Record<string, { version: string, status: string, installedAt: string, files: string[] }>, files?: Record<string, string>, kept?: Record<string, Record<string, { version: string, installedAt: string }>> }} Manifest
 *   `files`: a hash of each file as installed, only for what is said about it. `kept`: files that `update --keep` left as they
 *   were, with what each item's record said before, so that the change notes are not lost */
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

/** Per command: how many words it takes, and its flags. true = needs a value, false = is on when given. */
const GLOBAL_FLAGS = /** @type {Record<string, boolean>} */ ({ registry: true, cwd: true, stats: false, help: false })
const COMMANDS = /** @type {Record<string, { words: number, flags: Record<string, boolean> }>} */ ({
  patterns: { words: 1, flags: { "no-example": false, json: false } },
  categories: { words: 0, flags: { json: false } },
  search: { words: Infinity, flags: { level: true, category: true, state: true, platform: true, limit: true, "include-experimental": false, json: false } },
  info: { words: 1, flags: { full: false, "no-example": false, json: false } },
  install: { words: Infinity, flags: { manifest: true, "include-experimental": false, "dry-run": false, overwrite: false, "skip-theme": false, verbose: false, json: false, expect: true } },
  updates: { words: Infinity, flags: { "include-experimental": false, "skip-theme": false, verbose: false, json: false } },
  update: { words: Infinity, flags: { expect: true, "dry-run": false, overwrite: false, keep: true, "include-experimental": false, "skip-theme": false, verbose: false, json: false } },
  manifest: { words: Infinity, flags: { name: true, out: true } },
  report: { words: 0, flags: { only: true, json: false } },
})

/** @param {string} word @param {string[]} known @param {string} [prefix] */
function didYouMean(word, known, prefix = "") {
  const flat = (/** @type {string} */ s) => s.toLowerCase().replace(/[^a-z0-9]/g, "")
  const distance = (/** @type {string} */ a, /** @type {string} */ b) => {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i)
    for (let i = 1; i <= a.length; i++) {
      const next = [i]
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      row = next
    }
    return row[b.length]
  }
  const [best] = known.map((k) => ({ k, d: distance(flat(word), flat(k)) })).sort((a, b) => a.d - b.d)
  return best && best.d <= Math.min(2, Math.floor(flat(word).length / 3)) ? ` Did you mean ${prefix}${best.k}?` : ""
}

/**
 * Everything wrong with a command line, before anything is read or written. A flag that was ignored could turn a dry run into
 * an install. What npm keeps for itself never gets here: `npm run ui install x --dry-run` needs a `--` after `ui`.
 * @param {string[]} argv
 * @returns {string[]}
 */
export function checkArgs(argv) {
  const takesValue = new Set([GLOBAL_FLAGS, ...Object.values(COMMANDS).map((c) => c.flags)].flatMap((flags) => Object.keys(flags).filter((f) => flags[f])))
  const isValue = (/** @type {number} */ i) => i > 0 && argv[i - 1].startsWith("--") && takesValue.has(argv[i - 1].slice(2))
  const command = argv.find((a, i) => !a.startsWith("-") && !isValue(i))
  if (!command) return ["Give a command."]
  if (!Object.hasOwn(COMMANDS, command)) return [`Unknown command "${command}".${didYouMean(command, Object.keys(COMMANDS))}`]
  const spec = COMMANDS[command]
  const flags = { ...GLOBAL_FLAGS, ...spec.flags }
  /** @type {string[]} */ const errors = []
  const seen = new Set()
  let words = -1 // The command itself is not one of its words.
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (!arg.startsWith("--")) {
      if (arg.startsWith("-")) errors.push(`Unknown flag ${arg}: flags start with two dashes.`)
      else words++
      continue
    }
    const [name, inline] = arg.slice(2).split(/=(.*)/s, 2)
    if (seen.has(name)) errors.push(`--${name} is given twice.`)
    seen.add(name)
    if (!Object.hasOwn(flags, name)) {
      const users = Object.keys(COMMANDS).filter((c) => Object.hasOwn(COMMANDS[c].flags, name))
      errors.push(users.length ? `--${name} does not apply to ${command}, only to ${users.join(", ")}.` : `Unknown flag --${name}.${didYouMean(name, Object.keys(flags), "--")}`)
      if (takesValue.has(name) && inline === undefined && argv[i + 1] !== undefined && !argv[i + 1].startsWith("--")) i++
    } else if (!flags[name]) {
      if (inline !== undefined) errors.push(`--${name} takes no value: leave it out to turn it off.`)
    } else if (!(inline ?? (argv[i + 1]?.startsWith("--") ? "" : argv[++i]))) errors.push(`--${name} needs a value.`)
  }
  if (words > spec.words) errors.push(spec.words ? `${command} takes one id.` : `${command} takes no words, only flags.`)
  return errors
}

/**
 * Filter values come from all items, so a value that only experimental items have is valid and gives the usual empty result.
 * @param {RegistryIndex} index
 * @param {Args["flags"]} flags
 */
function checkFilters(index, flags) {
  /** @type {string[]} */ const errors = []
  for (const [flag, field] of /** @type {const} */ ([["category", "category"], ["platform", "platforms"], ["state", "states"]])) {
    const value = flags[flag]
    if (typeof value !== "string") continue
    const known = [...new Set(index.items.flatMap((i) => i[field] ?? []))].sort()
    if (!known.includes(value)) errors.push(known.length ? `--${flag} must be one of ${known.join(", ")}.${didYouMean(value, known)}` : `This registry records no ${field}: leave --${flag} out.`)
  }
  if (typeof flags.level === "string" && !LEVELS.includes(flags.level)) errors.push(`--level must be one of ${LEVELS.join(", ")}.${didYouMean(flags.level, LEVELS)}`)
  if (typeof flags.limit === "string" && !/^[1-9]\d*$/.test(flags.limit)) errors.push("--limit must be a whole number, 1 or more.")
  return errors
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
  "calm-theme": "Calm design tokens: semantic colours (including success, warning, info), chart palette, light and dark, and the density scale. `install` applies it by itself while the app still has shadcn's default colours, and otherwise keeps the app's colours and only adds missing tokens. `install calm-theme --overwrite` replaces the app's colours with Calm's.",
  "app-providers": "ThemeProvider (light, dark, system), DensityProvider (comfortable, compact) and the app-themed Toaster (@/components/ui/sonner). Wrap the app in <ThemeProvider><DensityProvider>, render <Toaster /> once, and copy the pre-paint script from personal-ui's index.html so the saved theme applies before first paint. Replaces the template's theme-provider.tsx if nobody edited it.",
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
    launcher: "palette command", shortcut: "command palette", hotkey: "command palette", ctrl: "command palette", cmd: "command palette", action: "command", spotlight: "palette", every: "command",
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
    diff: "difference", compare: "difference", kebab: "overflow menu", ellipsis: "overflow menu", secret: "password", sticky: "footer",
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
  const config = readJson(join(cwd, "components.json"))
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
    if (!existsSync(file)) throw because(`Not found: ${file}`, { reason: "registry" })
    return JSON.parse(readFileSync(file, "utf8"))
  }
  const url = registry.template.replaceAll("{name}", name)
  const hint = name === "index" && !/\/r\/[^/]+$/.test(url) ? ` The address usually ends in /r, for example ${new URL("/r", url).href}.` : ""
  let response
  try {
    try {
      response = await fetch(url)
    } catch {
      // A connection kept alive across a long blocking step (the shadcn install) is often closed by the server. Retry once.
      response = await fetch(url)
    }
  } catch {
    throw because(`Could not reach the registry at ${url}. Is it running? (In the personal-ui repo: npm run dev serves it on port 5173.)`, { reason: "registry" })
  }
  if (!response.ok) throw because(`The registry answered ${response.status} for ${url}.${hint}`, { reason: "registry" })
  try {
    return await response.json()
  } catch (e) {
    throw because(`${url} is not registry data${messageOf(e).includes("'<'") ? " (it is a web page)" : ""}.${hint}`, { reason: "registry" }, e)
  }
}

// ------------------------------------------------------------------ small helpers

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

/** What to install to get a customised primitive that has no registry item of its own; undefined when it has one, or is shadcn's. */
const insteadOf = (/** @type {ItemDocs} */ docs) =>
  docs.customized && !docs.install.names?.includes(`${NAMESPACE}/${docs.id}`) ? (docs.install.names ?? []).map((n) => n.replace(`${NAMESPACE}/`, "")).join(" ") : undefined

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
  lines.push(`Install: ${CMD} install ${insteadOf(docs) || docs.id}   (= ${docs.install.command})`)
  const imp = docs.level === "primitive" ? `@/components/ui/${docs.id}` : importPath(docs)
  if (imp) lines.push(`Import:  import { ${docs.exports.slice(0, 4).join(", ")}${docs.exports.length > 4 ? ", ..." : ""} } from "${imp}"`)
  if (d.requires.length) lines.push(`Also installs: ${d.requires.join(", ")}`)
  if (d.shadcn.length) lines.push(`shadcn primitives: ${d.shadcn.join(", ")}`)
  if (d.npm.length) lines.push(`npm packages: ${d.npm.join(", ")}`)
  if (d.ships.length) lines.push(`Includes our version of: ${d.ships.join(", ")}`)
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

// ------------------------------------------------------------------ install: the app's files

/** @param {unknown} e */
const messageOf = (e) => (e instanceof Error ? e.message : String(e))
/** An error that carries what `--json` reports about it. The message stays as it is. @param {string} message @param {Record<string, unknown>} data @param {unknown} [cause] */
const because = (message, data, cause) => Object.assign(new Error(message, { cause }), { data })
/** The commands that report in JSON through `result`; the others with --json print their own. */
const REPORTING = ["install", "updates", "update"]
export const RESULT_SCHEMA = "personal-ui/result@1"
const codeOf = (/** @type {unknown} */ e) => /** @type {NodeJS.ErrnoException} */ (e).code

/** @param {string} file @returns {Buffer | null} null only when there is no such file */
function readBytes(file) {
  try {
    return readFileSync(file)
  } catch (e) {
    if (codeOf(e) === "ENOENT") return null
    throw new Error(`Cannot read ${file} (${codeOf(e)}).`, { cause: e })
  }
}
const sameBytes = (/** @type {Buffer | null} */ a, /** @type {Buffer | null} */ b) => (a && b ? a.equals(b) : a === b)

/**
 * A JSON file of the app. null only when it does not exist: a damaged one is never taken for a missing one, or it would be replaced.
 * @param {string} file
 * @param {string} [recover] what the reader can do about it
 * @param {Buffer | null} [bytes] what it holds, when that was read already
 */
function readJson(file, recover = "Repair it, or restore it from version control.", bytes = readBytes(file)) {
  if (!bytes) return null
  const text = bytes.toString("utf8")
  try {
    const value = JSON.parse(text.replace(/^\uFEFF/, ""))
    if (typeof value === "object" && value !== null && !Array.isArray(value)) return value
  } catch (e) {
    const why = text.trim() === "" ? "it is empty" : /^<{7} /m.test(text) ? "it has merge conflict markers" : messageOf(e)
    throw new Error(`${file} is damaged: ${why}. ${recover}`, { cause: e })
  }
  throw new Error(`${file} is damaged: it must hold a JSON object. ${recover}`)
}

const MANIFEST_RECOVER = "Restore it from version control or repair it, or move it away to start a new record."
/** Only what this CLI reads is checked; fields it does not know are allowed, and stay. @param {any} manifest @returns {Manifest} */
export function checkManifest(manifest) {
  const isObject = (/** @type {any} */ v) => typeof v === "object" && v !== null && !Array.isArray(v)
  if (!isObject(manifest) || !isObject(manifest.items)) throw new Error(`${MANIFEST} is damaged: it needs an "items" object. ${MANIFEST_RECOVER}`)
  const wrong = Object.keys(manifest.items).filter((id) => !Array.isArray(manifest.items[id]?.files) || manifest.items[id].files.some((/** @type {any} */ f) => typeof f !== "string"))
  if (wrong.length) throw new Error(`${MANIFEST} is damaged: wrong entry for ${wrong.join(", ")}. ${MANIFEST_RECOVER}`)
  if (manifest.files !== undefined && !(isObject(manifest.files) && Object.values(manifest.files).every((hash) => typeof hash === "string"))) throw new Error(`${MANIFEST} is damaged: "files" must be an object with a hash for each path. ${MANIFEST_RECOVER}`)
  if (manifest.kept !== undefined && !(isObject(manifest.kept) && Object.values(manifest.kept).every((entry) => isObject(entry) && Object.values(entry).every((was) => typeof was?.version === "string" && typeof was.installedAt === "string")))) throw new Error(`${MANIFEST} is damaged: wrong "kept". ${MANIFEST_RECOVER}`)
  return manifest
}
/** @param {string} cwd @param {Buffer | null} [bytes] @returns {Manifest | null} */
function readManifest(cwd, bytes) {
  const manifest = readJson(join(cwd, MANIFEST), MANIFEST_RECOVER, bytes)
  return manifest && checkManifest(manifest)
}

/** @param {string} folder @param {string} path */
const isInside = (folder, path) => path.startsWith(folder.endsWith(sep) ? folder : folder + sep)

/**
 * Why an install must not write this file, if so. `app` is a real path.
 * @param {string} app
 * @param {string} file relative to it
 */
function refuseTarget(app, file) {
  const path = resolve(app, file)
  if (isAbsolute(file) || !isInside(app, path)) return `${file} is outside this app`
  if (file.split("/").some((part) => part.startsWith("."))) return `${file} is a settings file, which this CLI does not change: add what the item needs by hand`
  let at = path // The file, or the closest folder there is.
  while (!lstatSync(at, { throwIfNoEntry: false })) at = dirname(at)
  try {
    const real = realpathSync(at)
    if (real !== app && !isInside(app, real)) return `${file} leads outside this app, through a link`
    if (at === path ? !statSync(at).isFile() : !statSync(at).isDirectory()) return at === path ? `${file} is not a file` : `${file} cannot be made: ${relative(app, at)} is not a folder`
    accessSync(at, constants.W_OK)
  } catch (e) {
    return `${file} cannot be written (${codeOf(e)})`
  }
  return null
}

// ------------------------------------------------------------------ install: one at a time

const LOCK = ".personal-ui-install.lock"

/** Where a process id means the same: containers, and Windows beside WSL, can share a host name and not their processes. */
function processSpace() {
  try {
    return `${process.platform} ${readlinkSync("/proc/self/ns/pid")}`
  } catch {
    return process.platform
  }
}

/**
 * One install at a time per lockfile, so per app, or per workspace: two would work from plans that the other makes untrue, and one that
 * is undone would take the other's packages along. The lock is taken before anything of the app is read. One left by a process that is
 * gone is taken over; `takenOver` tells. Only its owner ever removes it.
 * @param {string} app
 */
function takeLock(app) {
  let folder = lockfileFolder(app)
  try {
    accessSync(folder, constants.W_OK)
  } catch {
    folder = app // A package manager cannot change a lockfile there either.
  }
  const file = join(folder, LOCK)
  const space = processSpace()
  const mine = `${JSON.stringify({ pid: process.pid, host: hostname(), space, token: randomUUID(), at: new Date().toISOString() })}\n`
  const create = (/** @type {string} */ path) => {
    try {
      writeFileSync(path, mine, { flag: "wx" })
      return true
    } catch (e) {
      if (codeOf(e) === "EEXIST") return false
      throw new Error(`Cannot write in ${folder} (${codeOf(e)}).`, { cause: e })
    }
  }
  const remove = (/** @type {string} */ path) => {
    if (readBytes(path)?.toString("utf8") === mine) rmSync(path)
  }
  /** Its text when the process that made it is certainly gone. */
  const dead = () => {
    try {
      const text = readBytes(file)?.toString("utf8") ?? ""
      const { pid, host, space: from = space } = JSON.parse(text)
      if (host !== hostname() || from !== space || !Number.isInteger(pid) || pid <= 0) return null
      try {
        process.kill(pid, 0)
      } catch (e) {
        if (codeOf(e) === "ESRCH") return text
      }
    } catch {
      // Just being written, or not ours: treat it as held.
    }
    return null
  }
  let takenOver = false
  if (!create(file)) {
    // Two processes may find the same dead lock. Only the one that holds the second lock removes the first, after another look,
    // and nobody can make a new one while the dead one is there: so a living lock is never removed.
    const second = `${file}.takeover`
    if (dead() && create(second)) {
      try {
        if (dead()) {
          rmSync(file)
          takenOver = create(file)
        }
      } finally {
        remove(second)
      }
    }
    if (!takenOver) throw because(`Another install is running here. Wait for it to finish. If none is (${LOCK} can stay behind from another computer or container), delete ${file}${existsSync(second) ? ` and ${second}` : ""}.`, { reason: "locked" })
  }
  return { takenOver, release: () => remove(file) }
}

/** Lets a signal that arrived during a blocking command reach its handler. */
const breathe = () => new Promise((done) => setTimeout(done, 5))

/**
 * Until the app is changed, a signal cleans up and ends the process. After that it only asks to stop, and the install undoes itself.
 */
function watchSignals() {
  const names = /** @type {const} */ (["SIGINT", "SIGTERM", "SIGHUP"])
  const watch = {
    changing: false,
    /** @type {string | null} */ stopped: null,
    /** @type {(() => void)[]} */ cleanup: [],
    async check() {
      await breathe()
      if (watch.stopped) throw new Error(`stopped by ${watch.stopped}`)
    },
    end() {
      for (const name of names) process.off(name, onSignal)
      for (const clean of watch.cleanup.splice(0).reverse()) clean()
    },
  }
  const onSignal = (/** @type {string} */ name) => {
    watch.stopped = name
    if (watch.changing) return
    watch.end()
    console.error(`ui: stopped by ${name}. Nothing was changed.`)
    process.exit(130)
  }
  for (const name of names) process.on(name, onSignal)
  return watch
}

// ------------------------------------------------------------------ install: staging

/** What shadcn reads in the root of an app. Nothing else is copied, and no .env. */
const STAGED = /^((package|components|deno|[jt]sconfig[\w.-]*)\.json|[\w.-]+\.config\.[cm]?[jt]s)$/
const LOCKFILES = ["package-lock.json", "npm-shrinkwrap.json", "pnpm-lock.yaml", "yarn.lock", "bun.lock", "bun.lockb"]
const MANAGERS = ["npm", "pnpm", "yarn", "bun"]

/** @param {string} dir @returns {string[]} */
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))

/** The folder that holds the app's lockfile, or will: the app, or in a workspace one above it. @param {string} app */
function lockfileFolder(app) {
  const isRoot = (/** @type {string} */ dir) =>
    [...LOCKFILES, "pnpm-workspace.yaml"].some((f) => existsSync(join(dir, f))) || (existsSync(join(dir, "package.json")) && /"workspaces"\s*:/.test(readFileSync(join(dir, "package.json"), "utf8")))
  for (let dir = app; ; dir = dirname(dir)) {
    if (isRoot(dir)) return dir
    if (dirname(dir) === dir) return app
  }
}

/**
 * What shadcn makes of this request, learned without touching the app: it runs in a small copy with only the files it reads, where
 * a stand-in for the package manager writes down what it is asked. shadcn's own --dry-run is wrong about the stylesheet.
 * @param {Io} io
 * @param {{ app: string, config: any, css: string, skipTheme: boolean, names: string[], verbose: boolean, watch: ReturnType<typeof watchSignals> }} request
 */
async function stage(io, { app, config, css, skipTheme, names, verbose, watch }) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "personal-ui-stage-")))
  watch.cleanup.push(() => rmSync(root, { recursive: true, force: true }))
  // A few folders deep, so that a path that leaves the app ends up beside the copy, where it is seen.
  const dir = join(root, "up", "up", "up", "app")
  /** @type {Map<string, Buffer>} */ const copies = new Map()
  const extended = new Set()
  const copy = (/** @type {string} */ to, /** @type {Buffer} */ bytes) => {
    const far = /([jt]sconfig|components)[^/]*$/.test(to) || extended.has(to) ? bytes.toString("utf8").match(/"((?:\/|[A-Za-z]:[\\/]|(?:\.\.\/){3})[^"]*)"(?!\s*:)/) : null
    if (far) throw new Error(`${to} points to ${far[1]}. This CLI only installs into the app's own folder. Use a path relative to it.`)
    mkdirSync(dirname(join(dir, to)), { recursive: true })
    writeFileSync(join(dir, to), bytes)
    copies.set(to, bytes)
  }
  mkdirSync(join(dir, "src"), { recursive: true })
  for (const name of readdirSync(app)) {
    const bytes = STAGED.test(name) && statSync(join(app, name), { throwIfNoEntry: false })?.isFile() ? readBytes(join(app, name)) : null
    if (bytes) copy(name, bytes)
  }
  copy("components.json", Buffer.from(JSON.stringify(config)))
  // The import aliases may come from a tsconfig that another one extends.
  for (const [name, bytes] of copies) {
    if (!name.endsWith(".json") || name === "package.json" || name === "components.json") continue
    for (const [, target] of (/"extends"\s*:\s*(\[[^\]]*\]|"[^"]*")/.exec(bytes.toString("utf8"))?.[1] ?? "").matchAll(/"(\.{1,2}\/[^"]+)"/g)) {
      const path = [resolve(app, dirname(name), target), resolve(app, dirname(name), `${target}.json`)].find((p) => isInside(app, p) && statSync(p, { throwIfNoEntry: false })?.isFile())
      const to = path && relative(app, path).split(sep).join("/")
      if (!to || copies.has(to)) continue
      extended.add(to)
      copy(to, readFileSync(path))
    }
  }
  const lockfiles = lockfileFolder(app)
  for (const name of LOCKFILES) {
    const bytes = readBytes(join(lockfiles, name))
    if (bytes) copy(name, bytes)
  }
  const styles = readBytes(join(app, css))
  // shadcn cannot run without one. With --skip-theme what becomes of it does not matter, so the app's own need not be usable.
  if (skipTheme) copy(css, Buffer.from('@import "tailwindcss";\n'))
  else if (styles) copy(css, styles)

  const args = ["add", ...names, "--overwrite", "-y"]
  const result = await io.runShadcn(args, dir, app)
  if (verbose) io.err(result.output)
  await watch.check()
  if (result.status !== 0) throw because(`The shadcn CLI failed:\n${result.output.trim().split("\n").slice(-12).join("\n")}`, { outcome: "error" })
  const toApp = (/** @type {string} */ path) => relative(dir, path).split(sep).join("/")
  /** @type {Map<string, Buffer>} */ const files = new Map()
  for (const path of walk(root)) {
    const file = toApp(path)
    if (/^[@~#$]/.test(file)) throw new Error(`shadcn cannot tell which folder "${file.split("/")[0]}/" stands for. Put "paths" in tsconfig.json itself, or in a file of this app that it extends.`)
    const bytes = readFileSync(path)
    if (LOCKFILES.includes(file) || file === "package.json" || file.startsWith("node_modules/")) {
      if (!copies.get(file)?.equals(bytes)) throw new Error("A package manager ran in the staging folder, so what this install needs is not known. Does the app have npm, pnpm, yarn or bun itself as a dependency?")
    } else if (file !== css && file !== "components.json" && !copies.get(file)?.equals(bytes)) files.set(file, bytes)
  }
  return { files, styles, staged: readBytes(join(dir, css)), commands: result.commands ?? [] }
}

/** The packages a recorded command asks for: `@scope/name@^1.0.0` is name and range. @param {string[]} command */
const packagesOf = (command) => command.slice(2).filter((a) => !a.startsWith("-")).map((a) => /^(@?[^@]+)(?:@(.+))?$/.exec(a)).filter((m) => m !== null).map((m) => ({ name: m[1], range: m[2] }))
const dependenciesOf = (/** @type {any} */ pkg) => /** @type {Record<string, string>} */ ({ ...pkg?.devDependencies, ...pkg?.dependencies })

/** Is everything that a command asks for there already? When unsure, no: then the package manager decides. @param {string} app @param {string[]} command */
function isInstalled(app, command) {
  const listed = dependenciesOf(readJson(join(app, "package.json")))
  return packagesOf(command).every(({ name, range }) => {
    if (!Object.hasOwn(listed, name)) return false
    let version
    try {
      version = JSON.parse(readFileSync(join(app, "node_modules", name, "package.json"), "utf8")).version
    } catch {
      return false
    }
    if (!range) return true
    const [want, have] = [/^\^(\d+)\.(\d+)\.(\d+)$/.exec(range), /^(\d+)\.(\d+)\.(\d+)$/.exec(version)].map((m) => m?.slice(1).map(Number))
    if (!want || !have) return range === version || range === listed[name]
    if (want[0] !== have[0]) return false
    if (want[0] === 0) return want[1] === have[1] && want[1] > 0 && have[2] >= want[2]
    return have[1] > want[1] || (have[1] === want[1] && have[2] >= want[2])
  })
}

// ------------------------------------------------------------------ install: writing, and undoing it

/**
 * Remembers what an install changes and can put it back, without ever undoing somebody else's work: a file is put back only while
 * it holds exactly what the install left there.
 * @param {string} app
 */
function journal(app) {
  /** @type {{ path: string, before: Buffer | null, after: Buffer | null, folders: string[] }[]} */ const written = []
  /** @type {{ path: string, before: Buffer | null, after?: Buffer | null }[]} */ let packageFiles = []
  /** @type {Set<string>} */ const packages = new Set()
  const nameOf = (/** @type {string} */ path) => relative(app, path).split(sep).join("/")

  /** Does package.json differ from before in nothing but the packages of this install? */
  const onlyOurPackages = () => {
    const [before, now] = [packageFiles[0].before, readBytes(packageFiles[0].path)].map((b) => JSON.parse(b?.toString("utf8").replace(/^\uFEFF/, "") ?? "null"))
    const fields = new Set([...Object.keys(before), ...Object.keys(now)])
    return [...fields].every((field) => {
      if (field !== "dependencies" && field !== "devDependencies") return JSON.stringify(before[field]) === JSON.stringify(now[field])
      const rest = (/** @type {any} */ pkg) => JSON.stringify(Object.entries(pkg[field] ?? {}).filter(([name]) => !packages.has(name)).sort())
      return rest(before) === rest(now)
    })
  }

  return {
    /** Call before the package manager runs. @param {string[][]} commands */
    beforePackages(commands) {
      for (const { name } of commands.flatMap(packagesOf)) packages.add(name)
      const folders = [...new Set([app, lockfileFolder(app)])]
      const paths = [join(app, "package.json"), ...folders.flatMap((f) => [...LOCKFILES, "pnpm-workspace.yaml"].map((name) => join(f, name)))]
      packageFiles = paths.map((path) => ({ path, before: readBytes(path) }))
    },
    /** Call when it is done, whether it worked or not. */
    afterPackages() {
      for (const file of packageFiles) file.after = readBytes(file.path)
    },
    /** @param {string} file @param {Buffer} bytes @param {Buffer | null} expected what was there when the plan was made */
    write(file, bytes, expected) {
      const path = join(app, file)
      const refused = refuseTarget(app, file)
      if (refused) throw new Error(refused)
      if (!sameBytes(readBytes(path), expected)) throw new Error(`${file} was changed by something else during the install`)
      const folders = []
      for (let dir = dirname(path); !existsSync(dir); dir = dirname(dir)) folders.push(dir)
      const entry = { path, before: expected, after: /** @type {Buffer | null} */ (bytes), folders }
      written.push(entry)
      try {
        mkdirSync(dirname(path), { recursive: true })
        writeFileSync(path, bytes)
      } catch (e) {
        entry.after = readBytes(path) // Perhaps half of it, on a full disk.
        throw e
      }
    },
    /** @returns {string[]} the files that could not be put back */
    undo() {
      /** @type {string[]} */ const left = []
      const restore = (/** @type {string} */ path, /** @type {Buffer | null} */ before) => {
        if (before) writeFileSync(path, before)
        else rmSync(path)
      }
      for (const { path, before, after, folders } of written.reverse()) {
        try {
          const now = readBytes(path)
          if (!sameBytes(now, before)) {
            if (sameBytes(now, after)) restore(path, before)
            else left.push(nameOf(path))
          }
          for (const dir of folders) if (existsSync(dir) && readdirSync(dir).length === 0) rmdirSync(dir)
        } catch {
          left.push(nameOf(path))
        }
      }
      // package.json and the lockfile belong together: put back all of them, or none.
      try {
        const changed = packageFiles.filter((f) => !sameBytes(readBytes(f.path), f.before))
        const others = packageFiles.some((f) => f.after !== undefined && !sameBytes(readBytes(f.path), f.after))
        if (changed.length && (others || !onlyOurPackages())) left.push(...changed.map((f) => nameOf(f.path)))
        else
          for (const { path, before } of changed) {
            try {
              restore(path, before)
            } catch {
              left.push(nameOf(path))
            }
          }
      } catch {
        left.push("package.json and the lockfile")
      }
      return left
    },
  }
}

// ------------------------------------------------------------------ install: what is asked for

const ITEM_ID = /^[a-z0-9][a-z0-9-]*$/
/** They become arguments of the shadcn CLI. A registry built before there were any has none. @param {unknown} names */
const validNames = (names) => names === undefined || (Array.isArray(names) && names.length > 0 && names.every((n) => typeof n === "string" && /^(@personal-ui\/)?[a-z0-9][a-z0-9-]*$/.test(n)))

/**
 * Every id resolved, dependencies first, or every problem listed. Reads the registry only.
 * @param {string[]} ids
 * @param {{ index: RegistryIndex, getDocs: (id: string) => Promise<ItemDocs>, experimental?: boolean, installed?: Set<string> }} options
 *   `installed`: what the app has already, which an update may bring up to date whatever its status is now
 */
export async function resolveRequest(ids, { index, getDocs, experimental = false, installed = new Set() }) {
  /** @type {string[]} */ const errors = []
  /** @type {string[]} */ const unapproved = []
  const unique = [...new Set(ids)]
  const isSetup = (/** @type {string} */ id) => Object.hasOwn(SETUP_ITEMS, id)
  const known = [...index.items.map((i) => i.id), ...Object.keys(SETUP_ITEMS)]
  /** @type {ItemDocs[]} */ const primitives = []
  /** @type {{ docs: ItemDocs, requested: boolean }[]} */ const items = []
  /** @type {Set<string>} */ const seen = new Set()
  /** @param {string} id @param {string} [parent] */
  async function visit(id, parent) {
    if (seen.has(id)) return
    seen.add(id)
    const from = parent ? ` (needed by ${parent})` : ""
    const item = index.items.find((i) => i.id === id)
    if (!ITEM_ID.test(id) || !item) return void errors.push(`No item called "${id}"${from}.${didYouMean(id, known) || ` Known items: ${known.join(", ")}.`}`)
    if (item.status !== "approved" && !installed.has(id) && !(experimental && item.status === "experimental")) {
      if (parent && item.status === "experimental") unapproved.push(id)
      else errors.push(`${id}${from} is ${item.status}, not approved.${item.status === "experimental" ? " Ask the owner to approve it, or pass --include-experimental if you are allowed to use unreviewed items." : ""}`)
      return
    }
    let docs
    try {
      docs = await getDocs(id)
      if (!Array.isArray(docs?.files) || !Array.isArray(docs.dependencies?.requires) || !validNames(docs.install?.names)) throw new Error("its documentation in the registry is damaged")
    } catch (e) {
      return void errors.push(`${id}${from}: ${messageOf(e)}`)
    }
    if (item.level === "primitive") {
      const instead = insteadOf(docs)
      if (instead !== undefined) errors.push(`${id} is a customised primitive: ${instead ? `it comes with ${instead}, so install that` : "install an item that uses it (the item ships our version)"}. Do not run shadcn add for it.`)
      return void primitives.push(docs)
    }
    for (const dep of docs.dependencies.requires) await visit(dep, id)
    items.push({ docs, requested: unique.includes(id) })
  }
  for (const id of unique) if (!isSetup(id)) await visit(id)
  if (unapproved.length) errors.push(`Installing ${unique.join(", ")} would also install unapproved items (${unapproved.join(", ")}). Pass --include-experimental to allow it.`)
  return { errors, setup: Object.keys(SETUP_ITEMS).filter((id) => unique.includes(id)), primitives, items }
}

// ------------------------------------------------------------------ install: comparing files

const lf = (/** @type {string} */ text) => text.replace(/\r\n/g, "\n")
const sha = (/** @type {string} */ text) => createHash("sha256").update(text).digest("hex").slice(0, 16)

/**
 * What counts of a source file. Line endings and outer blank space do not, as in shadcn's own comparison, and neither does one
 * leading "use client" line: with `rsc: false` shadcn means to remove it, but a bug leaves it in every second file, so whether it
 * is there depends on what is installed together.
 * @param {string} text
 * @param {boolean} rsc `rsc` in components.json: there the line has a meaning
 */
const bare = (text, rsc) => (rsc ? lf(text).trim() : lf(text).trim().replace(/^(["'])use client\1;?[ \t]*(\n\s*|$)/, ""))

/**
 * Is this the same source, by what counts of it?
 * @param {string} a
 * @param {string} b
 * @param {boolean} [rsc]
 */
export const sameSource = (a, b, rsc = false) => bare(a, rsc) === bare(b, rsc)

/**
 * Files exactly as shadcn's own template has them, so ours may replace them unasked. The button imports `cn` from its package or
 * from lib/utils. Check all of these when SHADCN changes.
 */
const TEMPLATE_FILES = /** @type {Record<string, string[]>} */ ({
  "src/components/theme-provider.tsx": ["49bbd0b1ee191d24"],
  "src/components/ui/button.tsx": ["f139a45f684ba64a", "b80231474d88fef4"],
})
const isTemplate = (/** @type {string} */ file, /** @type {string} */ text) => Object.hasOwn(TEMPLATE_FILES, file) && TEMPLATE_FILES[file].includes(sha(lf(text).trim()))
const FRESH_PALETTE = "414415556f5f38b3"

// ------------------------------------------------------------------ install: the stylesheet

/** @typedef {{ at: string, prop: string, value: string, start: number, end: number, from: number, to: number }} Declaration `from`/`to`: the value */

/**
 * Every declaration with the rules around it. Knows comments, strings, brackets and nesting, and nothing else.
 * @param {string} css
 */
function scanCss(css) {
  /** @type {Declaration[]} */ const found = []
  /** @type {string[]} */ const rules = []
  let start = 0
  let colon = -1
  let brackets = 0
  const text = (/** @type {number} */ a, /** @type {number} */ b) => css.slice(a, b).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/'/g, '"').trim()
  const declaration = (/** @type {number} */ last, /** @type {number} */ next) => {
    const prop = colon > 0 && rules.length ? text(start, colon) : ""
    if (/^[\w-]+$/.test(prop)) {
      const raw = css.slice(colon + 1, last)
      const from = colon + 1 + (raw.length - raw.trimStart().length)
      // A comment in front of it is somebody's own, and not part of the declaration.
      const own = css.slice(start, colon).lastIndexOf("*/")
      found.push({ at: rules.join(" > "), prop, value: raw.trim(), start: own < 0 ? start : start + own + 2, end: next, from, to: from + raw.trim().length })
    }
    start = next
    colon = -1
  }
  for (let i = 0; i < css.length; i++) {
    const c = css[i]
    if (c === "/" && css[i + 1] === "*") i = css.indexOf("*/", i + 2) < 0 ? css.length : css.indexOf("*/", i + 2) + 1
    else if (c === '"' || c === "'") for (i++; i < css.length && css[i] !== c; i++) i += css[i] === "\\" ? 1 : 0
    else if (c === "\\") i++
    else if (c === "(" || c === "[") brackets++
    else if (c === ")" || c === "]") brackets--
    else if (brackets > 0) continue
    else if (c === ":" && colon < 0) colon = i
    else if (c === "{") {
      rules.push(text(start, i))
      start = i + 1
      colon = -1
    } else if (c === ";") declaration(i, i + 1)
    else if (c === "}") {
      declaration(i, i)
      rules.pop()
      start = i + 1
    }
  }
  return found
}

const PALETTE = [":root", ".dark"]
/** Calm's own additions to shadcn's tokens: where one is set, Calm was here, or somebody chose against it. */
const STATUS_TOKEN = /^--(color-)?(success|warning|info)(-foreground)?$/
/** Imports that hold no palette: Tailwind and its plugins, fonts, and what shadcn's template has. */
const KNOWN_IMPORT = /^(tailwindcss|tw-animate-css|shadcn|@fontsource[\w-]*)(\/|$)|^https?:/
/** What a stylesheet imports, but for those. @param {string} css */
const importsOf = (css) =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)/g)].map((m) => m[1]).filter((name) => !KNOWN_IMPORT.test(name))

/**
 * May Calm replace these colours unasked? Only when they are shadcn's untouched defaults. When in doubt, no.
 * @param {string} css
 * @param {string[]} tokens the custom properties that the theme sets
 */
export function isFreshTheme(css, tokens) {
  const all = scanCss(css)
  const palette = all.filter((d) => tokens.includes(d.prop))
  if (all.some((d) => STATUS_TOKEN.test(d.prop)) || importsOf(css).length) return false
  return sha(palette.map((d) => `${d.at} ${d.prop}:${d.value}`).sort().join("\n")) === FRESH_PALETTE
}

const hasPalette = (/** @type {string} */ css) => scanCss(css).some((d) => d.at === ":root" && d.prop === "--background")

/**
 * The first colour that is set anywhere but in one plain :root and one plain .dark rule: Calm cannot replace it, and would be a
 * second palette beside it.
 * @param {string} css @param {string} imported @param {string[]} tokens
 */
function colourElsewhere(css, imported, tokens) {
  /** @type {Set<string>} */ const seen = new Set()
  return [...scanCss(css), ...scanCss(imported).map((d) => ({ ...d, at: `an imported file, ${d.at}` }))].find((d) => {
    const mapped = d.prop.replace(/^--color-/, "--")
    if (mapped !== d.prop) return tokens.includes(mapped) && d.value !== `var(${mapped})`
    if (!tokens.includes(d.prop)) return false
    const key = `${d.at} ${d.prop}`
    return !PALETTE.includes(d.at) || seen.has(key) || !seen.add(key)
  })
}

/**
 * What shadcn made of the stylesheet, with every value the app had put back. shadcn itself keeps the palette it finds in a plain
 * :root, but it always replaces the density and color-scheme rules, and beside a palette kept anywhere else it adds a second one.
 * @param {string} before
 * @param {string} after
 * @param {string[]} tokens the custom properties that the theme sets
 * @param {{ applied?: boolean, reset?: boolean, imported?: string }} [options] `applied`: the palette is to be the theme's;
 *   `reset`: so is everything else; `imported`: the app's own stylesheets that this one imports
 */
export function keepAppStyles(before, after, tokens, { applied = false, reset = false, imported = "" } = {}) {
  const keyed = (/** @type {Declaration[]} */ list) => {
    /** @type {Map<string, number>} */ const count = new Map()
    return list.map((d) => {
      const key = `${d.at}|${d.prop}`
      count.set(key, (count.get(key) ?? 0) + 1)
      return { d, key, nth: `${key}|${count.get(key)}` }
    })
  }
  const old = keyed(scanCss(before))
  const values = new Map(old.map((o) => [o.nth, o.d.value]))
  const rules = new Set(old.map((o) => o.key))
  // Tailwind's @theme maps a token to utilities and never sets it, so the two are looked up apart. A custom property the app sets
  // anywhere is not missing: adding it to :root or .dark would override that. --spacing is judged by its rule, like color-scheme.
  const kind = (/** @type {Declaration} */ d) => `${d.at.startsWith("@theme") ? "@theme" : ""}|${d.prop}`
  const own = [...old.map((o) => o.d), ...scanCss(imported)]
  const set = new Set(own.filter((d) => d.prop.startsWith("--") && d.prop !== "--spacing").map(kind))
  // The density rules would win over a spacing that the app sets for the whole page.
  const ownSpacing = own.some((d) => d.prop === "--spacing" && !d.at.includes("data-density") && /@theme|:root|:host|\b(html|body)\b/.test(d.at))
  /** @type {string[]} */ const added = []
  /** @type {string[]} */ const kept = []
  let css = after
  for (const { d, key, nth } of keyed(scanCss(after)).reverse()) {
    const was = values.get(nth)
    if (was === undefined) {
      const calms = (applied || reset) && PALETTE.includes(d.at) && tokens.includes(d.prop)
      if (rules.has(key) || (set.has(kind(d)) && !calms) || (ownSpacing && d.prop === "--spacing")) css = css.slice(0, d.start) + css.slice(d.end)
      else added.push(d.prop)
    } else if (was !== d.value && !reset && !(applied && PALETTE.includes(d.at) && tokens.includes(d.prop))) {
      css = css.slice(0, d.from) + was + css.slice(d.to)
      kept.push(`${d.at} ${d.prop}`)
    }
  }
  // Rules that are empty now that their declarations are gone.
  for (let last = ""; last !== css; ) {
    last = css
    css = css.replace(/(?<=[;{}]|\*\/)\s*[^{};*/]+\{\s*\}/g, (rule) => (before.includes(rule.trim()) ? rule : ""))
  }
  const dense = (/** @type {string} */ text) => text.replace(/\s+/g, "")
  if (dense(css) === dense(before)) css = before
  else if (/\r\n/.test(before) && !/(^|[^\r])\n/.test(before)) css = lf(css).replace(/\n/g, "\r\n")
  return { css, added: [...new Set(added)].reverse(), kept: kept.reverse(), ownSpacing }
}

/**
 * The app's own stylesheets that this one imports, as one text, and the imports that could not be found.
 * @param {string} app
 * @param {string} file
 */
function importedStyles(app, file) {
  let text = ""
  /** @type {string[]} */ const unknown = []
  const seen = new Set([file])
  for (const from of seen) {
    const css = existsSync(from) ? readFileSync(from, "utf8") : ""
    if (from !== file) text += `${css}\n`
    for (const name of importsOf(css)) {
      const places = [resolve(dirname(from), name), ...(/^[@~]\//.test(name) ? [join(app, "src", name.slice(2)), join(app, name.slice(2))] : []), join(app, "node_modules", name)]
      const found = places.find((path) => statSync(path, { throwIfNoEntry: false })?.isFile())
      if (found) seen.add(found)
      else unknown.push(name)
    }
  }
  return { text, unknown }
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

// ------------------------------------------------------------------ updates: what differs, and why

/**
 * A file of the app beside the registry's. The recorded hash is what the registry gave at the last install or update, so it tells
 * which side changed since: `update` the registry, `local` the app, `both`; `unknown` when nothing was recorded.
 * @typedef {"same" | "missing" | "update" | "local" | "both" | "unknown"} FileState
 */
/** @param {Buffer | null} now @param {Buffer} next @param {string | undefined} recorded @param {boolean} rsc @returns {FileState} */
function fileState(now, next, recorded, rsc) {
  if (now === null) return "missing"
  const [have, want] = [now, next].map((b) => sha(bare(b.toString("utf8"), rsc)))
  if (have === want) return "same"
  if (recorded === want) return "local"
  if (recorded === have) return "update"
  return recorded === undefined ? "unknown" : "both"
}
const STATE_TEXT = /** @type {Record<FileState, string>} */ ({
  same: "unchanged",
  missing: "missing here: would be added",
  update: "not edited here, the registry has a newer one: safe to replace",
  local: "edited here, the registry has not changed it: kept",
  both: "edited here AND changed in the registry",
  unknown: "differs, and there is no record of what was installed: it may be edited",
})

/** The names of the packages that source code imports. @param {Buffer} bytes */
const importedPackages = (bytes) => [...bytes.toString("utf8").matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["'](@[\w.-]+\/[\w.-]+|[a-z0-9][\w.-]*)/g)].map((m) => m[1])

/** A word as a shell takes it. @param {string} word */
const quote = (word) => (/^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replaceAll("'", "'\\''")}'`)

/** Is `next` a lower version than `have`? A primitive has no version, so for one there is no telling. @param {string} next @param {string} have */
const isOlder = (next, have) => /^\d/.test(next) && /^\d/.test(have) && compareVersions(next, have) < 0

/** @param {string} a @param {string} b compares versions such as 1.10.0 and 1.9.0 by their numbers */
const compareVersions = (a, b) => a.localeCompare(b, "en", { numeric: true })

/**
 * The change notes that the app has not had: newer than its version, or for a primitive, which has no version, dated on or after
 * the day it was installed.
 * @param {unknown} changes `changes` of the item's docs: [{ version, note }]
 * @param {{ version: string, installedAt: string }} installed
 * @returns {{ version: string, note: string }[]}
 */
export function newerChanges(changes, installed) {
  if (!Array.isArray(changes)) return []
  const dated = installed.version === "base-nova"
  return changes
    .filter((c) => typeof c?.version === "string" && typeof c.note === "string")
    .filter((c) => (/^\d{4}-\d\d-\d\d$/.test(c.version) ? !dated || c.version >= installed.installedAt : dated || !/^\d/.test(installed.version) || compareVersions(c.version, installed.version) > 0))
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
  const isMissing = (/** @type {string} */ f) => !existsSync(join(cwd, f))
  const recorded = Object.entries(manifest?.items ?? {}).map(([id, i]) => ({ id, version: i.version, status: i.status, installedAt: i.installedAt, files: i.files.length, missing: i.files.filter(isMissing).length }))
  // An item also lists files that others share, like a hook. Those can stay when it is deleted, so its own files decide.
  const isGone = (/** @type {typeof recorded[number]} */ { id }) => {
    const files = manifest?.items[id].files ?? []
    const own = files.filter((f) => f.includes(`/${id}/`) || f.endsWith(`/${id}.tsx`))
    return files.length > 0 && (own.length ? own : files).every(isMissing)
  }
  const fromRegistry = new Set([...Object.values(manifest?.items ?? {}).flatMap((i) => i.files), ...Object.keys(manifest?.files ?? {})])
  // shadcn primitives and the standard helpers come from the registry flow too, even if no item lists them. Other hooks are the app's.
  const isShared = (/** @type {string} */ f) => fromRegistry.has(f) || f.startsWith("src/components/ui/") || f === "src/hooks/use-mobile.ts" || f === "src/lib/utils.ts" || f.startsWith("src/registry/")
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
    items: recorded.filter((i) => !isGone(i)),
    gone: recorded.filter(isGone).map((i) => i.id),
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
  if (r.items.length + r.gone.length === 0) lines.push(`  (none recorded. Install with: ${CMD} install <id>)`)
  const partly = (/** @type {typeof r.items[number]} */ i) => (i.missing ? ` (${i.missing} of ${i.files} missing)` : "")
  const isPrimitive = (/** @type {typeof r.items[number]} */ i) => i.version === "base-nova"
  for (const i of r.items.filter((i) => !isPrimitive(i))) lines.push(`  ${i.id}  ${i.version === "unknown" ? "version unknown" : `v${i.version}`}  ${i.status}  ${i.files ? plural(i.files, "file") : "no files of its own"}${partly(i)}  installed ${i.installedAt}`)
  const primitives = r.items.filter(isPrimitive)
  if (primitives.length) lines.push(`  ${plural(primitives.length, "shadcn primitive")}: ${primitives.map((i) => `${i.id}${partly(i)}`).join(", ")}`)
  if (r.gone.length) lines.push(`  Recorded, but its files are gone: ${r.gone.join(", ")}`)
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
  install <id...> [--manifest <file>] [--include-experimental] [--dry-run] [--overwrite] [--skip-theme] [--verbose] [--json]
                                     (--expect <digest>: write only what that --dry-run --json reported)
                                     ids may also be the setup items calm-theme and app-providers (theme tokens; theme, density and toast providers)
                                     install with the shadcn CLI and record it in ${MANIFEST}; ids may be primitives
                                     (shadcn/ui elements) or registry items; --manifest installs a saved collection
                                     stops, with nothing changed, when a file differs from the registry's: --overwrite replaces
                                     it. An app's own colours stay, except with: install calm-theme --overwrite
  updates [<id...>] [--json]         what is installed, what the registry has now, which files differ and why; changes nothing
  update <id...> [--dry-run] [--overwrite] [--keep <file,...>] [--include-experimental] [--skip-theme] [--verbose] [--json]
                                     bring installed items up to date. Replaces only files that nobody edited here; stops, with
                                     nothing changed, when a file was edited and the registry changed it too. --keep keeps your
                                     version of those files (after you merged them by hand); --overwrite replaces them
  manifest create <id...> [--name <n>] [--out <file>]
                                     write a collection of chosen components (default file ${COLLECTION_FILE})
  manifest check <file>              validate a collection against the registry
  report [--only <folder>] [--json]  how much of this app's UI came from the registry; --only focuses on one feature folder

install, updates and update with --json print one JSON document (${RESULT_SCHEMA}) on stdout, and prose on stderr.
With npm run, put -- first, or npm keeps the flags: npm run ui -- install <id> --dry-run
Global: --registry <url|folder>  --cwd <folder>  --stats (print a rough token estimate)
Registry is read from --registry, $PERSONAL_UI_REGISTRY, components.json, or ./public/r.`

/**
 * @typedef {{ status: number, output: string }} CommandResult
 * @typedef {{ out: (s: string) => void, err: (s: string) => void, cwd: string, env: NodeJS.ProcessEnv, today: () => string,
 *   runShadcn: (args: string[], dir: string, cwd: string) => (CommandResult & { commands?: string[][] }) | Promise<CommandResult & { commands?: string[][] }>,
 *   runPackages: (command: string[], cwd: string) => CommandResult | Promise<CommandResult> }} Io
 */

/**
 * On Windows npm and npx are .cmd files, which only a shell can start. That part has not been tried on Windows itself yet.
 * @param {string[]} command
 * @param {{ cwd: string, env?: NodeJS.ProcessEnv }} options
 * @returns {CommandResult}
 */
function runCommand([name, ...args], options) {
  const windows = process.platform === "win32"
  const unsafe = windows && args.find((a) => /["%!\r\n]/.test(a))
  if (unsafe) return { status: 1, output: `Cannot pass ${unsafe} to ${name} on Windows.` }
  const r = spawnSync(name, windows ? args.map((a) => `"${a}"`) : args, { encoding: "utf8", shell: windows, maxBuffer: 64 * 1024 * 1024, ...options })
  return { status: r.status ?? 1, output: `${r.stdout ?? ""}${r.stderr ?? ""}${r.error ? r.error.message : ""}` }
}

/** Runs shadcn on `dir`, started from the app so that npx finds the app's own copy, with package managers that only write down the command. @type {Io["runShadcn"]} */
const defaultRunShadcn = (args, dir, cwd) => {
  const bin = mkdtempSync(join(tmpdir(), "personal-ui-bin-"))
  try {
    const log = join(bin, "commands.log")
    writeFileSync(log, "")
    writeFileSync(join(bin, "record.mjs"), `import { appendFileSync } from "node:fs"\nappendFileSync(process.env.PERSONAL_UI_LOG, JSON.stringify(process.argv.slice(2)) + "\\n")\n`)
    for (const name of MANAGERS) {
      if (process.platform === "win32") writeFileSync(join(bin, `${name}.cmd`), `@"%PERSONAL_UI_NODE%" "%~dp0record.mjs" ${name} %*\r\n`)
      else writeFileSync(join(bin, name), `#!/bin/sh\nexec "$PERSONAL_UI_NODE" "$(dirname "$0")/record.mjs" ${name} "$@"\n`, { mode: 0o755 })
    }
    const path = Object.keys(process.env).find((k) => k.toLowerCase() === "path") ?? "PATH"
    const env = { ...process.env, [path]: `${bin}${delimiter}${process.env[path] ?? ""}`, PERSONAL_UI_LOG: log, PERSONAL_UI_NODE: process.execPath }
    const result = runCommand(["npx", "--yes", SHADCN, ...args, "--cwd", dir], { cwd, env })
    return { ...result, commands: readFileSync(log, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) }
  } finally {
    rmSync(bin, { recursive: true, force: true })
  }
}

// ------------------------------------------------------------------ install

const list = (/** @type {string[]} */ names, max = Infinity) => (names.length > max ? `${names.slice(0, max).join(", ")} and ${names.length - max} more` : names.join(", "))
const plural = (/** @type {number} */ n, /** @type {string} */ word) => `${n} ${word}${n === 1 ? "" : "s"}`

/**
 * Check everything, learn the exact result in a staging folder, compare, and only then change the app: packages first, then the
 * files, the manifest last. Whatever goes wrong after that is undone, as far as it can be.
 * `update` and `updates` go the same way for what is installed already; `updates` stops before anything is changed.
 * @param {Io} io
 * @param {{ mode: "install" | "update" | "updates", ids: string[], flags: Args["flags"], print: (text: string) => void, watch: ReturnType<typeof watchSignals>,
 *   registry: NonNullable<ReturnType<typeof discoverRegistry>>, getIndex: () => Promise<RegistryIndex>, getDocs: (id: string) => Promise<ItemDocs>,
 *   report: Record<string, unknown> }} request `report`: filled with what --json says, as far as it is known
 */
async function install(io, { mode, ids, flags, print, watch, registry, getIndex, getDocs, report }) {
  const updating = mode !== "install"
  const app = io.cwd
  const overwrite = Boolean(flags.overwrite)
  const skipTheme = Boolean(flags["skip-theme"])

  // The request and the app's own files.
  const configBytes = readBytes(join(app, "components.json"))
  const config = readJson(join(app, "components.json"), undefined, configBytes)
  if (!config || !configBytes) throw new Error(`No components.json in ${app}. Run this inside a shadcn project (npx ${SHADCN} init).`)
  if (registry.kind !== "url") throw new Error(`The registry here is a folder (${registry.dir}), which shadcn cannot install from. Serve it over http and pass --registry <url>.`)
  const entry = config.registries?.[NAMESPACE]
  if (typeof entry === "object" && (entry?.headers || entry?.params)) throw new Error(`registries["${NAMESPACE}"] in components.json has headers or params, which this CLI does not support.`)
  const manifestBytes = readBytes(join(app, MANIFEST))
  const manifest = readManifest(app, manifestBytes) ?? { registry: registry.template, items: {} }
  const index = await getIndex()
  // For an update the request is what the manifest records.
  const installed = new Set(Object.keys(manifest.items))
  /** Recorded, but no longer in the registry. */ const dropped = /** @type {string[]} */ ([])
  /** Primitives that only come with something else. */ const indirect = /** @type {Map<string, string>} */ (new Map())
  if (updating) {
    if (!manifestBytes || installed.size === 0) throw new Error(`Nothing is recorded in ${MANIFEST}, so there is nothing to update. \`${CMD} install <id>\` records what it adds.`)
    const strangers = ids.filter((id) => !installed.has(id))
    if (strangers.length) throw new Error(`${list(strangers)} ${strangers.length === 1 ? "is" : "are"} not recorded as installed here. Installed: ${list([...installed])}. To add something: ${CMD} install <id>${typeof flags.cwd === "string" ? ` --cwd ${quote(app)}` : ""}.`)
    const asked = ids.length ? ids : [...installed]
    ids = []
    for (const id of asked) {
      const item = index.items.find((i) => i.id === id)
      // With --skip-theme the stylesheet is left alone, so there is nothing of the theme to bring.
      if (skipTheme && id === "calm-theme") continue
      if (!item && !Object.hasOwn(SETUP_ITEMS, id)) dropped.push(id)
      else {
        const instead = item?.level === "primitive" ? insteadOf(await getDocs(id)) : undefined
        if (instead === undefined) ids.push(id)
        else indirect.set(id, instead)
      }
    }
    if (mode === "update") {
      if (dropped.length) throw new Error(`${list(dropped)} ${dropped.length === 1 ? "is" : "are"} no longer in the registry. The files stay as they are.`)
      if (indirect.size && flags.overwrite === undefined && ids.length === 0) throw new Error([...indirect].map(([id, instead]) => `${id} comes with ${instead || "the items that use it"}: update that.`).join("\n"))
    }
    if (ids.length === 0) throw new Error(`Nothing here can be checked on its own: ${list([...dropped, ...indirect.keys()])}.`)
  }
  const { errors, setup, primitives, items } = await resolveRequest(ids, { index, getDocs, experimental: Boolean(flags["include-experimental"]), installed: updating ? installed : undefined })
  if (skipTheme && setup.includes("calm-theme")) errors.push("calm-theme and --skip-theme contradict each other.")
  if (errors.length) throw new Error(errors.join("\n"))

  // The theme: Calm's colours only over shadcn's untouched ones, or when asked for by name.
  const css = config.tailwind?.css || "src/index.css"
  if (typeof css !== "string" || isAbsolute(css) || !isInside(app, resolve(app, css))) throw new Error(`The stylesheet in components.json (${css}) is outside this app.`)
  const wantsTheme = setup.includes("calm-theme")
  const setupRecord = (/** @type {string} */ id, /** @type {any} */ item) => ({ id, version: typeof item.meta?.version === "string" ? item.meta.version : "unknown", status: "setup", files: /** @type {string[]} */ ((item.files ?? []).map((/** @type {any} */ f) => f.target ?? f.path)) })
  const setupRecords = []
  let tokens = /** @type {string[]} */ ([])
  let fresh = false
  let imported = ""
  // shadcn's primitives alone need nothing of it.
  if (!skipTheme && setup.length + items.length > 0) {
    const theme = await loadJson(registry, index.themeItem)
    tokens = [...new Set([theme?.cssVars?.light, theme?.cssVars?.dark].flatMap((vars) => Object.keys(vars ?? {})).map((name) => `--${name}`))]
    if (tokens.length === 0) throw new Error(`The theme ${index.themeItem} in the registry is damaged. Rebuild the registry.`)
    const text = readBytes(join(app, css))?.toString("utf8") ?? ""
    const imports = importedStyles(app, join(app, css))
    imported = imports.text
    if (!text.trim()) throw new Error(`${css}, the stylesheet named in components.json, is missing or empty, and shadcn needs a stylesheet that imports Tailwind: @import "tailwindcss";`)
    if (imports.unknown.length && !hasPalette(text)) throw new Error(`${css} imports ${list(imports.unknown)}, which this CLI cannot find, and has no colours in a plain :root rule. If they are in there, Calm's would override them. Install with --skip-theme and add the missing tokens by hand.`)
    // An update never repaints an app: it only adds what is missing.
    fresh = !updating && isFreshTheme(text, tokens)
    const elsewhere = wantsTheme && !updating ? colourElsewhere(text, imported, tokens) : undefined
    if (elsewhere) throw new Error(`This app sets ${elsewhere.prop} in "${elsewhere.at}". Calm can only replace colours that are in one plain :root and one plain .dark rule of ${css}, and would be a second palette beside these. Change them by hand.`)
    if (fresh || wantsTheme) setupRecords.push(setupRecord(index.themeItem, theme))
  }
  for (const id of setup.filter((id) => id !== "calm-theme")) {
    const item = await loadJson(registry, id)
    if (!Array.isArray(item?.files) || !item.files.every((/** @type {any} */ f) => typeof (f?.target ?? f?.path) === "string")) throw new Error(`${id} in the registry is damaged. Rebuild the registry.`)
    setupRecords.push(setupRecord(id, item))
  }

  const names = [
    ...(fresh || wantsTheme ? [`${NAMESPACE}/${index.themeItem}`] : []),
    ...setup.filter((id) => id !== "calm-theme").map((id) => `${NAMESPACE}/${id}`),
    ...primitives.flatMap((d) => d.install.names ?? [d.id]),
    ...items.map((i) => `${NAMESPACE}/${i.docs.id}`),
  ]
  const result = await stage(io, { app, css, skipTheme, names: [...new Set(names)], verbose: Boolean(flags.verbose), watch, config: { ...config, registries: { ...config.registries, [NAMESPACE]: registry.template } } })

  // Every file an item declares must have come out.
  const records = [...setupRecords, ...[...primitives, ...items.map((i) => i.docs)].map((d) => ({ id: d.id, version: d.version, status: d.status, files: d.files.map((f) => f.path) }))]
  const missing = records.flatMap((r) => r.files.filter((f) => !result.files.has(f)).map((f) => `${f} (${r.id})`))
  if (missing.length) throw new Error(`Install incomplete: shadcn did not make ${missing.length === 1 ? "one file" : `${missing.length} files`}, for example ${list(missing.slice(0, 3))}. Run again with --verbose to see its output.`)

  // Compare.
  const rsc = config.rsc === true
  /** Files whose version here stays on the user's word. */
  const keep = typeof flags.keep === "string" ? flags.keep.split(",").map((f) => f.trim().replace(/^\.\//, "")).filter(Boolean) : []
  /** @type {Map<string, FileState>} */ const states = new Map()
  /** @type {{ file: string, bytes: Buffer, now: Buffer | null }[]} */ const created = []
  /** @type {typeof created} */ const replaced = []
  /** @type {typeof created} */ const conflicts = []
  /** @type {string[]} */ const refused = []
  let unchanged = 0
  for (const [file, bytes] of result.files) {
    const problem = refuseTarget(app, file)
    // A read-only file that would not be written anyway is no problem.
    if (problem && !problem.endsWith("(EACCES)")) {
      refused.push(problem)
      continue
    }
    const now = readBytes(join(app, file))
    const text = now?.toString("utf8") ?? ""
    let state = fileState(now, bytes, manifest.files?.[file], rsc)
    // Nobody edited a file of shadcn's template, also where nothing records it.
    const template = isTemplate(file, text)
    if (template && (state === "unknown" || state === "both")) state = "update"
    states.set(file, state)
    if (now === null) created.push({ file, bytes, now })
    else if (state === "same") {
      unchanged++
      continue
    } else if (template && !updating) replaced.push({ file, bytes, now })
    // An update has nothing to bring to a file that only the app changed, and leaves it even with --overwrite.
    else if (updating && (state === "local" || keep.includes(file))) continue
    else if (updating && state === "update") replaced.push({ file, bytes, now })
    else if (overwrite) replaced.push({ file, bytes, now })
    else conflicts.push({ file, bytes, now })
    if (problem) refused.push(problem)
  }
  // A file of an installed item that no record of this app lists: the registry added it, or the app left it out. It is only
  // added when the item has a newer version, which may need it.
  /** @type {Set<string>} */ const absent = new Set()
  if (updating) {
    const recorded = new Set([...Object.values(manifest.items).flatMap((i) => i.files), ...Object.keys(manifest.files ?? {})])
    for (const { file } of created) {
      const listers = records.filter((r) => r.files.includes(file))
      if (!recorded.has(file) && listers.length && listers.every((r) => manifest.items[r.id] && !isOlder(manifest.items[r.id].version, r.version))) absent.add(file)
    }
    for (let i = created.length - 1; i >= 0; i--) if (absent.has(created[i].file)) created.splice(i, 1)
    for (const file of absent) states.delete(file)
  }
  const before = result.styles?.toString("utf8") ?? ""
  const reset = wantsTheme && overwrite && !updating
  const styles = skipTheme || !result.staged ? { css: before, added: [], kept: [], ownSpacing: false } : keepAppStyles(before, result.staged.toString("utf8"), tokens, { applied: fresh, reset, imported })
  const stylesChange = styles.css !== before
  if (stylesChange) {
    if (!Buffer.from(before).equals(result.styles ?? Buffer.alloc(0))) refused.push(`${css} is not UTF-8 text`)
    const problem = refuseTarget(app, css)
    if (problem) refused.push(problem)
  }
  const colours = wantsTheme && !fresh && !overwrite && !updating ? styles.kept : []
  const added = styles.added.filter((name) => tokens.includes(name))
  const themeNote = fresh
    ? `Applied the Calm theme (this app still had shadcn's default colours).${styles.kept.length && !reset ? ` Kept this app's own: ${list(styles.kept)}.` : ""}`
    : reset
      ? stylesChange ? "Applied the Calm theme over this app's colours." : ""
      : added.length ? `Kept this app's colours; added ${plural(added.length, "missing token")}.` : ""

  const { config: withEntry, changed: configChanges } = withRegistry(config, registry.template)
  const today = io.today()
  // The shadcn primitives that came along, unless a setup item delivers them.
  for (const file of result.files.keys()) {
    const id = absent.has(file) ? undefined : /(?:^|\/)ui\/([a-z0-9-]+)\.tsx$/.exec(file)?.[1]
    const item = index.items.find((i) => i.id === id && i.level === "primitive")
    if (item && !records.some((r) => r.id === id) && !setupRecords.some((r) => r.files.includes(file))) records.push({ id: item.id, version: item.version, status: item.status, files: manifest.items[item.id]?.files ?? [file] })
  }
  const hash = (/** @type {Buffer | null} */ bytes) => sha(bare(bytes?.toString("utf8") ?? "", config.rsc === true))
  const record = { ...manifest, items: { ...manifest.items } }
  if (result.files.size) record.files = { ...manifest.files, ...Object.fromEntries([...result.files].filter(([file]) => !absent.has(file)).map(([file, bytes]) => [file, hash(bytes)])) }
  const writing = new Set([...created, ...replaced].map((f) => f.file))
  for (const r of records) r.files = r.files.filter((f) => !absent.has(f))
  // What was kept stays on record until the app's file is the registry's again.
  const kept = { ...manifest.kept }
  for (const [file, state] of states) if (state === "same" || writing.has(file)) delete kept[file]
  for (const file of keep) {
    const owners = records.filter((r) => r.files.includes(file) && manifest.items[r.id])
    kept[file] = { ...Object.fromEntries(owners.map(({ id }) => [id, { version: manifest.items[id].version, installedAt: manifest.items[id].installedAt }])), ...kept[file] }
  }
  if (Object.keys(kept).length) record.kept = kept
  else delete record.kept
  for (const { id, version, status, files } of records) {
    const old = record.items[id]
    // Nothing new to record: keep the entry, with its date and any field a newer version of this CLI wrote.
    if (old && old.version === version && old.status === status && String(old.files) === String(files) && !files.some((f) => writing.has(f))) continue
    record.items[id] = { version, status, installedAt: today, files }
  }
  const recordChanges = JSON.stringify(record) !== JSON.stringify(manifest)
  for (const [file, changes] of /** @type {const} */ ([["components.json", configChanges], [MANIFEST, recordChanges]])) {
    const problem = changes && refuseTarget(app, file)
    if (problem) refused.push(problem)
  }
  if (refused.length) throw new Error(`${list(refused)}.`)
  // Packages that only the files left out would use are not installed.
  const used = new Set([...result.files].filter(([file]) => !absent.has(file)).flatMap(([, bytes]) => importedPackages(bytes)))
  const unwanted = new Set([...absent].flatMap((file) => importedPackages(/** @type {Buffer} */ (result.files.get(file)))).filter((name) => !used.has(name)))
  const commands = result.commands
    .map((command) => command.filter((arg, i) => i < 2 || arg.startsWith("-") || !unwanted.has(/^(@?[^@]+)/.exec(arg)?.[1] ?? arg)))
    .filter((command) => packagesOf(command).length && !isInstalled(app, command))
  const manager = result.commands[0]?.[0] ?? "npm"
  const lockfile = LOCKFILES.find((f) => existsSync(join(lockfileFolder(app), f)))
  const packageLine = (/** @type {string[]} */ command) => `packages: ${command.join(" ")} (may change package.json, ${lockfile ?? "the lockfile"} and node_modules; not tried here)`

  // A suggested command runs the same way as this one: same app, same registry, same choices.
  const here = typeof flags.cwd === "string" ? `node ${quote(fileURLToPath(import.meta.url))}` : CMD
  const suffix = [
    ...(typeof flags.cwd === "string" ? [` --cwd ${quote(app)}`] : []),
    ...(typeof flags.registry === "string" ? [` --registry ${quote(flags.registry)}`] : []),
    ...["include-experimental", "skip-theme"].filter((f) => flags[f]).map((f) => ` --${f}`),
  ].join("")
  const downgraded = updating ? records.filter((r) => manifest.items[r.id] && isOlder(r.version, manifest.items[r.id].version)) : []
  const downgradeLines = downgraded.map((r) => `  ${r.id}  installed v${manifest.items[r.id].version}, here v${r.version}`)
  const olderFiles = new Set(downgraded.flatMap((r) => r.files))
  const NO_VERSION = "shadcn primitives have no version, so an older copy of one cannot be told from a newer one."
  const absentLines = [...absent].map((f) => `  ${f}`)
  const ABSENT = "Not in this app's record, so not added (the registry may have added them, or the app left them out; `install <id>` adds them):"

  // What an update has to say, item by item.
  /** @type {string[]} */ const notes = []
  /** The same notes, item by item. */ /** @type {{ id: string, version: string, note: string }[]} */ const changeNotes = []
  /** Files that are part of no item any more. */ /** @type {string[]} */ const leftovers = []
  if (updating) {
    const unused = keep.filter((f) => !["both", "unknown"].includes(states.get(f) ?? ""))
    if (unused.length) throw new Error(`--keep names only files that were edited here and differ from the registry's: ${list(unused)} ${unused.length === 1 ? "is" : "are"} not one.`)
    const docsOf = new Map([...primitives, ...items.map((i) => i.docs)].map((d) => [d.id, d]))
    const recordedFiles = new Set(records.flatMap((r) => r.files))
    for (const id of installed) {
      const next = records.find((r) => r.id === id)
      if (!next) continue
      const entry = manifest.items[id]
      // Only what brings something new has notes to read.
      if (next.version === entry.version && next.files.every((f) => ["same", "local", undefined].includes(states.get(f)))) continue
      const docs = /** @type {any} */ (setupRecords.some((r) => r.id === id) ? (await loadJson(registry, id)).meta : (docsOf.get(id) ?? (await getDocs(id))))
      for (const change of newerChanges(docs?.changes, entry)) {
        notes.push(`${id} ${change.version}: ${change.note}`)
        changeNotes.push({ id, version: change.version, note: change.note })
      }
    }
    for (const [file, since] of Object.entries(kept)) {
      if (!states.has(file)) continue
      for (const [id, was] of Object.entries(since)) {
        if (!records.some((r) => r.id === id)) continue
        const docs = /** @type {any} */ (setupRecords.some((r) => r.id === id) ? (await loadJson(registry, id)).meta : (docsOf.get(id) ?? (await getDocs(id))))
        for (const change of newerChanges(docs?.changes, was)) {
          const line = `${id} ${change.version}: ${change.note}`
          if (notes.includes(line)) continue
          notes.push(line)
          changeNotes.push({ id, version: change.version, note: change.note })
        }
      }
    }
    for (const r of records) leftovers.push(...(manifest.items[r.id]?.files ?? []).filter((f) => !recordedFiles.has(f) && !result.files.has(f) && existsSync(join(app, f))))
  }
  const stateLine = (/** @type {string} */ file) => {
    const state = /** @type {FileState} */ (states.get(file))
    const since = Object.values(kept[file] ?? {})[0]
    if (state === "local" && since) return `${file}  kept with --keep at an update from ${since.version === "base-nova" ? `the ${since.installedAt} install` : `v${since.version}`}: your version, check the change notes`
    if (olderFiles.has(file) && state !== "local" && state !== "same") return `${file}  differs from the OLDER version in this registry`
    return `${file}  ${STATE_TEXT[state]}`
  }

  /**
   * Names exactly what would be written, installed and recorded, so that --expect can refuse anything else than what was looked at.
   * What is there now counts too: with --overwrite, an edit made after the dry run would be lost otherwise. The dates in the record
   * do not, since they change at midnight.
   */
  const full = (/** @type {Buffer | string} */ bytes) => createHash("sha256").update(bytes).digest("hex")
  const digest = full(
    JSON.stringify(
      [
        [...created, ...replaced].map((f) => [f.file, full(f.bytes), f.now && full(f.now)]),
        configChanges ? withEntry : null,
        stylesChange ? [full(before), styles.css] : null,
        commands,
        record,
      ],
      (key, value) => (key === "installedAt" ? undefined : value),
    ),
  )

  // What --json says. It only reads what was worked out above.
  /** What is there against what was recorded: null when nothing was. @param {string} file */
  const editedSinceInstall = (file) => {
    const recorded = manifest.files?.[file]
    const now = readBytes(join(app, file))
    return recorded === undefined || now === null ? null : recorded !== hash(now)
  }
  const fileReport = (/** @type {string} */ file) => ({ file, state: /** @type {FileState} */ (states.get(file)), editedSinceInstall: editedSinceInstall(file), keptSince: Object.values(kept[file] ?? {})[0] ?? null })
  const common = {
    packages: commands.flatMap((command) => packagesOf(command).map(({ name, range }) => ({ manager: command[0], name, range: range ?? null }))),
    stylesheet: stylesChange ? { file: css, action: fresh ? "apply-theme" : reset ? "replace-theme" : "add-missing", addedTokens: added } : null,
    notes: changeNotes,
    notRecorded: [...absent],
    leftovers,
    dropped,
  }
  if (mode !== "updates")
    Object.assign(report, {
      ids,
      digest,
      items: records.map((r) => ({ id: r.id, status: r.status, installed: manifest.items[r.id]?.version ?? null, available: r.version, requested: ids.includes(r.id) })),
      create: created.map((f) => f.file),
      replace: replaced.map((f) => fileReport(f.file)),
      conflicts: conflicts.map((f) => fileReport(f.file)),
      skipped: updating ? [...states].filter(([f, state]) => state === "local" || keep.includes(f)).map(([f]) => ({ ...fileReport(f), why: keep.includes(f) ? "keep" : "local" })) : [],
      colourConflicts: colours,
      unchanged,
      componentsJson: configChanges,
      record: recordChanges,
      downgrades: downgraded.map((r) => ({ id: r.id, installed: manifest.items[r.id].version, available: r.version })),
      blocked: [],
      free: [],
      wouldRefuse: null,
      ...common,
    })

  if (mode === "updates") {
    /** @type {Record<"older" | "decide" | "update" | "local" | "current", string[]>} */ const groups = { older: [], decide: [], update: [], local: [], current: [] }
    /** @type {string[]} */ const updatable = []
    /** @type {Set<string>} */ const listed = new Set()
    /** @type {object[]} */ const reported = []
    for (const id of installed) {
      if (dropped.includes(id)) continue
      const entry = manifest.items[id]
      const next = records.find((r) => r.id === id)
      const own = [...new Set([...(next?.files ?? []), ...entry.files])].filter((f) => states.has(f))
      for (const f of own) listed.add(f)
      if (!next && own.length === 0) continue
      const version = downgraded.some((r) => r.id === id) ? `installed v${entry.version}, here v${next?.version}` : next && next.version !== entry.version ? `v${entry.version} -> v${next.version}` : entry.version === "base-nova" ? "shadcn primitive" : `v${entry.version}`
      const differing = own.filter((f) => states.get(f) !== "same")
      const has = (/** @type {FileState[]} */ ...wanted) => differing.some((f) => wanted.includes(/** @type {FileState} */ (states.get(f))))
      const group = downgraded.some((r) => r.id === id) ? "older" : has("both", "unknown") ? "decide" : has("update", "missing") || (next && next.version !== entry.version) ? "update" : has("local") ? "local" : "current"
      groups[group].push(group === "current" ? id : [`  ${id}  ${version}`, ...differing.map((f) => `      ${stateLine(f)}`)].join("\n"))
      if (group === "update" || group === "decide") updatable.push(id)
      reported.push({ id, group, status: next?.status ?? entry.status, installed: entry.version, available: next?.version ?? null, files: differing.map(fileReport) })
    }
    const others = [...states].filter(([f, state]) => state !== "same" && !listed.has(f)).map(([f]) => f)
    const added = records.filter((r) => !installed.has(r.id)).map((r) => r.id)
    Object.assign(report, { items: reported, shared: others.map(fileReport), added, ...common })
    const section = (/** @type {string} */ heading, /** @type {string[]} */ lines) => (lines.length ? ["", heading, ...lines] : [])
    print(
      [
        `Compared ${plural(ids.length + indirect.size, "installed item")} with ${registry.template}.`,
        ...section(`This registry is OLDER than what is installed (check --registry and components.json; ${NO_VERSION})`, groups.older),
        ...section("Can be updated (nothing edited here would be touched):", groups.update),
        ...section("Need your decision (edited here, or not known to be unedited):", groups.decide),
        ...section("Edited here, nothing newer in the registry:", groups.local),
        ...section("Shared files of no single item:", others.map((f) => `  ${stateLine(f)}`)),
        ...section("Would be added as well:", [...added.map((id) => `  ${id}`), ...commands.map((c) => `  ${packageLine(c)}`), ...(stylesChange ? [`  ${css}: missing tokens or rules (your colours are kept)`] : [])]),
        ...section("Change notes to read (newer than what is installed, or than a file you kept):", notes.map((n) => `  ${n}`)),
        ...section(ABSENT, absentLines),
        ...section("No longer part of their item (delete them if nothing imports them):", leftovers.map((f) => `  ${f}`)),
        ...(groups.current.length ? ["", `Up to date: ${list(groups.current)}.`] : []),
        ...(dropped.length ? ["", `No longer in the registry, so not checked: ${list(dropped)}.`] : []),
        ...(updatable.length || (!downgraded.length && (others.some((f) => states.get(f) !== "local") || stylesChange || commands.length))
          ? ["", `Next: ${here} update ${(updatable.length ? updatable : ids).join(" ")} --dry-run${suffix}`]
          : downgraded.length ? [] : ["", "Nothing to update."]),
        "Nothing was changed.",
      ].join("\n"),
    )
    return 0
  }

  if (mode === "update") {
    // The items that a blocked file is part of, directly or through what they need: these can't be updated without it.
    const blocked = new Set(conflicts.map((f) => f.file))
    const docsOf = new Map([...primitives, ...items.map((i) => i.docs)].map((d) => [d.id, d]))
    const refusedDowngrade = downgraded.length > 0 && !overwrite
    /** @type {(id: string, seen?: Set<string>) => boolean} */
    const needsBlocked = (id, seen = new Set()) => {
      if (seen.has(id)) return false
      seen.add(id)
      const docs = docsOf.get(id)
      const files = [...(records.find((r) => r.id === id)?.files ?? []), ...(manifest.items[id]?.files ?? [])]
      // `ships` are files of ours that come with an item; the other two are ids.
      if (refusedDowngrade && downgraded.some((r) => r.id === id)) return true
      return [...files, ...(docs?.dependencies.ships ?? [])].some((f) => blocked.has(f)) || [...(docs?.dependencies.requires ?? []), ...(docs?.dependencies.shadcn ?? [])].some((d) => [...blocked].some((f) => f.endsWith(`/ui/${d}.tsx`)) || needsBlocked(d, seen))
    }
    const stuck = ids.filter((id) => needsBlocked(id))
    const free = ids.filter((id) => !needsBlocked(id))
    const refusal = refusedDowngrade ? "downgrade" : conflicts.length ? "conflicts" : null
    Object.assign(report, { blocked: stuck, free, wouldRefuse: refusal })
    const skipped = [...states].filter(([f, state]) => state === "local" || keep.includes(f))
    const skippedLines = skipped.map(([f]) => (keep.includes(f) ? `  ${f}  kept on your word (--keep)` : `  ${stateLine(f)}`))
    const downgrade = refusedDowngrade
      ? [
          "This registry is OLDER than what is installed, so nothing is updated:",
          ...downgradeLines,
          `Check the address (--registry, components.json). ${NO_VERSION}`,
          `To downgrade on purpose: ${here} update ${ids.join(" ")} --overwrite${suffix}  (this also replaces edited files that differ)`,
          ...(free.length && !conflicts.length ? [`To update only the rest: ${here} update ${free.join(" ")}${suffix}`] : []),
        ]
      : []
    const decide = conflicts.length
      ? [
          `Not replaced, ${plural(conflicts.length, "file")}:`,
          ...conflicts.map((f) => `  ${stateLine(f.file)}`),
          ...(stuck.length ? [`They are part of, or needed by: ${list(stuck)}.`] : []),
          "Updating the rest of an item without them could break it, so nothing is updated. Choose:",
          `  1. Look at the difference: npx ${SHADCN} add <name> --diff <file>. Merge by hand what you want, then keep your file: ${here} update ${ids.join(" ")} --keep ${quote(conflicts.map((f) => f.file).join(","))}${suffix}`,
          `  2. Take the registry's version and lose the edits (check git log and git status first): ${here} update ${ids.join(" ")} --overwrite${suffix}`,
          ...(free.length ? [`  3. Update only what does not need them: ${here} update ${free.join(" ")}${suffix}`] : []),
        ]
      : []
    if (flags["dry-run"]) {
      print(
        [
          `Dry run: ${here} update ${ids.join(" ")}${suffix}`,
          ...downgrade,
          ...(created.length ? ["Would add:", ...created.map((f) => `  ${f.file}`)] : []),
          ...(replaced.length && !refusedDowngrade ? ["Would replace:", ...replaced.map((f) => `  ${stateLine(f.file)}`)] : []),
          ...(downgraded.length && !refusedDowngrade ? ["Would DOWNGRADE:", ...downgradeLines] : []),
          ...(skippedLines.length ? ["Would skip:", ...skippedLines] : []),
          ...(absentLines.length ? [ABSENT, ...absentLines] : []),
          ...decide,
          ...(stylesChange ? [`Stylesheet ${css}: would add what is missing, and keep your colours.`] : []),
          ...commands.map(packageLine),
          ...(recordChanges ? [`Record: ${MANIFEST}`] : []),
          ...(notes.length ? ["Change notes:", ...notes.map((n) => `  ${n}`)] : []),
          ...(leftovers.length ? [`No longer part of their item (not deleted): ${list(leftovers)}.`] : []),
          "Nothing was changed.",
        ].join("\n"),
      )
      return 0
    }
    if (refusal) throw because(["Nothing was updated.", ...downgrade, ...decide, ...(notes.length ? ["Change notes:", ...notes.map((n) => `  ${n}`)] : [])].join("\n"), { reason: refusal })
    if (skippedLines.length) notes.unshift(...skippedLines.map((line) => line.trim()))
    if (downgraded.length) notes.unshift("Downgraded, because --overwrite was given:", ...downgradeLines.map((line) => line.trim()))
    if (absentLines.length) notes.push(ABSENT, ...absentLines.map((line) => line.trim()))
  }

  // Only a hint for the reader: what the hash says never decides whether a file is written.
  const older = conflicts.filter((f) => manifest.files?.[f.file] === hash(f.now)).map((f) => f.file)
  const edited = conflicts.map((f) => f.file).filter((f) => !older.includes(f))
  const origins = [
    ...(older.length ? [`Not edited since they were installed; the registry has another version: ${list(older)}.`] : []),
    ...(edited.length ? [`Edited in this app, or installed before this was recorded: ${list(edited)}.`] : []),
  ]
  const what = [...setup, ...primitives.map((d) => d.id), ...items.map((i) => (i.requested ? i.docs.id : `${i.docs.id} (dependency)`))].join(", ")
  const again = `${here} install ${ids.join(" ")} --overwrite${suffix}`
  if (!updating && (conflicts.length || colours.length)) report.wouldRefuse = "conflicts"
  if (flags["dry-run"]) {
    const nameAll = (/** @type {typeof created} */ files) => list(files.map((f) => f.file))
    print(
      [
        `Would install ${what}:`,
        `  files: ${created.length} new, ${replaced.length} would be overwritten, ${conflicts.length} in conflict, ${unchanged} unchanged`,
        ...(created.length ? [`  new: ${nameAll(created)}`] : []),
        ...(replaced.length ? [`  overwritten: ${nameAll(replaced)}`] : []),
        ...(conflicts.length ? [`  in conflict: ${nameAll(conflicts)}`, `  (they differ from the registry's version, and installing needs --overwrite for these${edited.length ? "; only do that if nobody edited them by hand" : ""})`] : []),
        ...origins.map((line) => `  ${line}`),
        ...(colours.length ? [`  colours in conflict, in ${css}: ${list(colours, 12)} (replacing them needs --overwrite)`] : []),
        ...(stylesChange && !colours.length ? [`  stylesheet: ${css}. ${fresh ? "Would apply the Calm theme over shadcn's default colours." : wantsTheme && overwrite ? "Would apply the Calm theme over this app's colours." : `Would keep this app's colours and add ${plural(added.length, "missing token")}.`}`] : []),
        ...(configChanges ? [`  components.json: add the ${NAMESPACE} registry (${registry.template})`] : []),
        ...(recordChanges ? [`  record: ${MANIFEST}`] : []),
        ...commands.map((command) => `  ${packageLine(command)}`),
        "Nothing was changed.",
      ].join("\n"),
    )
    return 0
  }
  if (conflicts.length || colours.length) {
    throw because(
      [
        "Nothing was installed.",
        ...(conflicts.length ? [`These existing files differ from the registry's version: ${list(conflicts.map((f) => f.file))}.`] : []),
        ...origins,
        ...(colours.length ? [`These values in ${css} are not Calm's: ${list(colours, 12)}.`] : []),
        `Compare them (for example: npx ${SHADCN} add ${NAMESPACE}/<id> --diff <path>). To replace them${edited.length + colours.length ? ", and lose what was edited there" : ""}, re-run: ${again}`,
      ].join("\n"),
      { reason: "conflicts" },
    )
  }

  if (typeof flags.expect === "string" && flags.expect !== digest)
    throw because("Nothing was changed: what this would write is not what --expect names. The registry or the app has changed since the dry run.", { reason: "changed" })

  // From here on the app changes.
  await watch.check()
  const changes = journal(app)
  let packagesStarted = false
  watch.changing = true
  try {
    if (commands.length) {
      changes.beforePackages(commands)
      packagesStarted = true
      for (const command of commands) {
        const r = await io.runPackages(command, app)
        if (flags.verbose) io.err(r.output)
        changes.afterPackages()
        await watch.check()
        if (r.status !== 0) throw new Error(`${command.join(" ")} failed:\n${r.output.trim().split("\n").slice(-12).join("\n")}`)
        const listed = dependenciesOf(readJson(join(app, "package.json")))
        const absent = packagesOf(command).filter((p) => !Object.hasOwn(listed, p.name) && !p.name.includes(":"))
        if (absent.length) throw new Error(`${command[0]} finished without adding ${list(absent.map((p) => p.name))} to package.json`)
      }
    }
    for (const f of [...created, ...replaced]) changes.write(f.file, f.bytes, f.now)
    if (configChanges) changes.write("components.json", Buffer.from(`${JSON.stringify(withEntry, null, 2)}\n`), configBytes)
    if (stylesChange) changes.write(css, Buffer.from(styles.css), result.styles)
    await watch.check()
    if (recordChanges) changes.write(MANIFEST, Buffer.from(`${JSON.stringify(record, null, 2)}\n`), manifestBytes)
  } catch (e) {
    const left = changes.undo()
    throw because(
      [
        `${updating ? "Update" : "Install"} failed: ${messageOf(e)}`,
        left.length ? `Not restored, because they changed meanwhile or could not be written: ${list([...new Set(left)])}. Everything else this command changed is back as it was.` : "The files this command changed are back as they were.",
        ...(packagesStarted ? [`node_modules may still differ, and package scripts that ran are not undone: run ${manager} install.`] : []),
      ].join("\n"),
      { outcome: "failed", changed: left.length > 0, notRestored: [...new Set(left)], packagesStarted },
      e,
    )
  }
  const changed = created.length + replaced.length > 0 || stylesChange || configChanges || commands.length > 0
  report.changed = changed || recordChanges
  print(
    [
      `${updating ? "Updated" : "Installed"} ${what}.`,
      `${changed ? `${plural(created.length, "file")} created, ${replaced.length} replaced${replaced.length ? ` (${list(replaced.map((f) => f.file))})` : ""}.` : updating ? "No files changed." : "No files changed (already installed and up to date)."} Recorded in ${MANIFEST}.`,
      ...(themeNote ? [themeNote] : []),
      ...(stylesChange && styles.ownSpacing ? ["Added no density rules: this app sets --spacing itself."] : []),
      ...(skipTheme ? [`Left ${css} alone (--skip-theme). Items need Calm's status tokens there: --success, --warning and --info, each with a -foreground.`] : []),
      ...(setup.includes("app-providers") ? ["Render <Toaster /> from @/components/ui/sonner once, and wrap the app in ThemeProvider and DensityProvider."] : []),
      ...(updating
        ? [
            ...(notes.length ? ["Kept files and change notes:", ...notes.map((n) => `  ${n}`)] : []),
            ...(leftovers.length ? [`No longer part of their item (not deleted): ${list(leftovers)}.`] : []),
            "Now run this app's build and tests, and read git diff.",
          ]
        : [...primitives.map((d) => d.id), ...items.filter((i) => i.requested).map((i) => i.docs.id)].map((id) => `Next: ${CMD} info ${id}`)),
    ].join("\n"),
  )
  return 0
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
    runPackages: (command, cwd) => runCommand(command, { cwd }),
    today: () => new Date().toISOString().slice(0, 10),
    ...overrides,
  }
  if (argv[0] === "--") argv = argv.slice(1) // pnpm passes it on.
  const args = parseArgs(argv)
  if (argv.includes("-h")) args.flags.help = true
  const [command, ...rest] = args._
  if (!command || args.flags.help || command === "help") {
    io.out(HELP)
    return command || args.flags.help ? 0 : 1
  }
  const json = args.flags.json !== undefined && REPORTING.includes(command)
  /** What the command has found out, for --json. @type {Record<string, unknown>} */ const report = {}
  /** The one JSON document of a run. @param {"ok" | "dry-run" | "refused" | "failed" | "error"} outcome @param {Record<string, unknown>} [more] */
  const emit = (outcome, more = {}) => {
    const text = JSON.stringify({ schema: RESULT_SCHEMA, command, outcome, changed: false, ...report, ...more }, null, 1)
    io.out(text)
    if (args.flags.stats) io.err(`(~${estimateTokens(text)} tokens, ${text.length} characters; an estimate)`)
  }
  const wrong = checkArgs(argv)
  if (wrong.length) {
    io.err(`ui: ${wrong.join("\n    ")}\nSee: ${CMD} help\nNothing was changed.`)
    if (json) emit("refused", { reason: "usage", message: wrong.join("\n") })
    return 1
  }
  if (typeof args.flags.cwd === "string") io.cwd = resolve(args.flags.cwd)
  const print = (/** @type {string} */ text) => {
    if (json) return
    io.out(text)
    if (args.flags.stats) io.err(`(~${estimateTokens(text)} tokens, ${text.length} characters; an estimate)`)
  }

  /** @type {ReturnType<typeof watchSignals> | null} */
  let watch = null
  try {
    if (command === "install" || command === "update" || command === "updates") {
      if (!existsSync(io.cwd)) throw new Error(`No folder ${io.cwd}.`)
      io.cwd = realpathSync(io.cwd)
      watch = watchSignals()
      if (command !== "updates" && !args.flags["dry-run"]) {
        const lock = takeLock(io.cwd)
        watch.cleanup.push(lock.release)
        if (lock.takenOver) io.err("warning: an earlier install here was cut off. Its files may be incomplete, and a package manager it started may still be running: look at what changed (git diff, git status).")
      }
    }
    const registry = discoverRegistry({ flags: args.flags, cwd: io.cwd, env: io.env })
    if (!registry) throw because(`No registry found. Pass --registry <url|folder>, set PERSONAL_UI_REGISTRY, or add registries["${NAMESPACE}"] to components.json.`, { reason: "registry" })
    if (json) report.registry = registry.kind === "url" ? registry.template : registry.dir
    /** @type {() => Promise<RegistryIndex>} */
    const getIndex = async () => {
      const index = await loadJson(registry, "index")
      if (!Array.isArray(index?.items) || !index.items.every((/** @type {any} */ i) => typeof i?.id === "string" && typeof i.status === "string")) throw because(`The registry's index is not one of personal-ui. Rebuild it with: npm run registry:build`, { reason: "registry" })
      return index
    }
    /** @type {(id: string) => Promise<ItemDocs>} */
    const getDocs = async (id) => {
      try {
        if (!ITEM_ID.test(id)) throw new Error(`"${id}" is not an item id`)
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
      const badFilters = checkFilters(index, args.flags)
      if (badFilters.length) throw new Error(badFilters.join("\n"))
      const statuses = args.flags["include-experimental"] ? ["approved", "experimental"] : ["approved"]
      const options = {
        category: typeof args.flags.category === "string" ? args.flags.category : undefined,
        platform: typeof args.flags.platform === "string" ? args.flags.platform : undefined,
        level: typeof args.flags.level === "string" ? args.flags.level : undefined,
        state: typeof args.flags.state === "string" ? args.flags.state : undefined,
        limit: typeof args.flags.limit === "string" ? Number(args.flags.limit) : 5,
      }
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
      if (Object.hasOwn(SETUP_ITEMS, id)) {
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
        const collection = readJson(resolve(io.cwd, args.flags.manifest))
        if (!collection) throw new Error(`Cannot read the collection ${args.flags.manifest}. Create one with: ${CMD} manifest create <id...>`)
        const checked = checkCollection(await getIndex(), collection)
        if (checked.errors.length) throw new Error(`The collection is not valid:\n  ${checked.errors.join("\n  ")}`)
        for (const w of checked.warnings) io.err(`warning: ${w}`)
        requestedIds = [...new Set([...rest, ...collection.items.map((/** @type {{ id: string }} */ i) => i.id)])]
      }
      if (requestedIds.length === 0) throw because(`Give at least one item id, e.g. ${CMD} install data-view-01.`, { reason: "usage" })
      const code = await install(io, { mode: "install", ids: [...new Set(requestedIds)], flags: args.flags, print, watch: /** @type {ReturnType<typeof watchSignals>} */ (watch), registry, getIndex, getDocs, report })
      if (json) emit(args.flags["dry-run"] ? "dry-run" : "ok")
      return code
    }

    if (command === "update" || command === "updates") {
      if (command === "update" && rest.length === 0) throw because(`Give the ids to update, e.g. ${CMD} update data-table. \`${CMD} updates\` lists what can be.`, { reason: "usage" })
      const code = await install(io, { mode: command, ids: [...new Set(rest)], flags: args.flags, print, watch: /** @type {ReturnType<typeof watchSignals>} */ (watch), registry, getIndex, getDocs, report })
      if (json) emit(args.flags["dry-run"] ? "dry-run" : "ok")
      return code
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
        const collection = readJson(resolve(io.cwd, file))
        if (!collection) throw new Error(`Cannot read ${file}: there is no such file.`)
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

    return 1 // checkArgs knows every command, so nothing gets here.
  } catch (e) {
    const text = messageOf(e)
    io.err(`ui: ${text}${/^(install|update)$/.test(command) && !/^((Install|Update) failed|Nothing was (installed|updated))/.test(text) ? "\nNothing was changed." : ""}`)
    if (json) {
      const data = /** @type {{ data?: Record<string, unknown> }} */ (e).data
      // A system error or a bug is no decision of this CLI's.
      const unexpected = !(e instanceof Error) || e.name !== "Error" || codeOf(e) !== undefined
      const { outcome = data?.reason === "registry" || unexpected ? "error" : "refused", reason = "other", ...more } = data ?? {}
      emit(/** @type {"refused" | "failed" | "error"} */ (outcome), { reason, message: text, ...more })
    }
    return 1
  } finally {
    watch?.end()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2)
  run(argv).then((code) => {
    if (!parseArgs(argv).flags.json) return process.exit(code)
    // A pipe takes 64 KB at a time, and exiting drops what still waits: leave only when both streams have written everything.
    process.stdout.on("error", () => process.exit(code))
    process.stdout.write("", () => process.stderr.write("", () => process.exit(code)))
  })
}
