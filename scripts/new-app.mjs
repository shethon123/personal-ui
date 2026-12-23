#!/usr/bin/env node
// @ts-check
/**
 * new-app: create an application from starters/electron, ready for the /app-plan and /app-build skills.
 *
 *   npm run new-app -- ../invoice-tool --name "Invoice Tool" --spec notes/invoice-tool.md
 *
 * Copies the starter, puts the app's name everywhere the starter's was, adds the spec, then installs packages and makes
 * the first local commit. It never writes into a folder that has files in it, and never pushes.
 */
import { spawnSync } from "node:child_process"
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs"
import { basename, dirname, join, relative, resolve, sep } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { parseArgs } from "./ui.mjs"

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const STARTER = join(REPO, "starters", "electron")
const STARTER_NAME = "Desktop Starter"
const STARTER_ID = "desktop-starter"
/** Every file that carries the starter's name. A test fails if the name turns up anywhere else. */
const NAMED = ["package.json", "index.html", "forge.config.cjs", "electron/main/window.ts", "tests/e2e/packaged.test.ts"]

const HELP = `new-app: create an application from the personal-ui desktop starter
  npm run new-app -- <folder> [--name "App Name"] [--spec <file>] [--no-install] [--no-git]

  <folder>      new or empty, outside personal-ui, for example ../invoice-tool
  --name        shown in the window and menus (default: from the folder name)
  --spec        your requirements; becomes APP_SPEC.md (default: a template to fill in)
  --no-install  skip pnpm install
  --no-git      skip git init and the first local commit`

/** "invoice-tool" -> "Invoice Tool" */
export const titleFrom = (/** @type {string} */ folder) => folder.split(/[-_\s]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ")
/** "Invoice Tool" -> "invoice-tool", for package.json and the executable. */
export const idFrom = (/** @type {string} */ name) => name.normalize("NFKD").replace(/[^\x20-\x7e]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")

/** The starter's own files: tracked or new, but nothing git ignores (node_modules, builds). */
function starterFiles() {
  const r = spawnSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], { cwd: STARTER, encoding: "utf8" })
  if (r.status !== 0) throw new Error(`Could not list the starter's files with git: ${r.stderr || r.error}`)
  return r.stdout.split("\0").filter((f) => f && existsSync(join(STARTER, f)))
}

/**
 * @param {{ folder: string, name?: string, spec?: string, cwd?: string }} options
 * @returns {{ dir: string, name: string, id: string, files: number }}
 */
export function createApp({ folder, name, spec, cwd = process.cwd() }) {
  const dir = resolve(cwd, folder)
  const title = name ?? titleFrom(basename(dir))
  // The name goes into source files, a file name and a window title, so it is kept to plain characters.
  if (!/^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,48}$/u.test(title)) throw new Error(`"${title}" cannot be used as a name: use letters, numbers, spaces, dots, dashes, up to 49 characters.`)
  const id = idFrom(title)
  if (!id) throw new Error(`"${title}" needs at least one letter a to z or a number, for the program's file name.`)
  if (dir === REPO || dir.startsWith(REPO + sep)) throw new Error(`${dir} is inside personal-ui. Apps live in their own folder, for example ../${id}.`)
  if (existsSync(dir) && (!statSync(dir).isDirectory() || readdirSync(dir).length > 0)) throw new Error(`${dir} already exists and is not empty. Nothing was changed.`)
  const specFile = spec === undefined ? null : resolve(cwd, spec)
  if (specFile && !(existsSync(specFile) && statSync(specFile).isFile())) throw new Error(`No spec at ${specFile}. Nothing was changed.`)

  const files = starterFiles()
  for (const file of files) {
    const to = join(dir, file)
    mkdirSync(dirname(to), { recursive: true })
    copyFileSync(join(STARTER, file), to)
  }
  const edit = (/** @type {string} */ file, /** @type {(text: string) => string} */ change) => writeFileSync(join(dir, file), change(readFileSync(join(dir, file), "utf8")))
  for (const file of NAMED) edit(file, (t) => t.replaceAll(STARTER_NAME, title).replaceAll(STARTER_ID, id))
  edit("package.json", (t) => t.replace(/("description": )"[^"]*"/, `$1"${title}, a desktop app built on personal-ui"`))
  edit("README.md", (t) => `# ${title}\n\nA desktop app built on personal-ui. What it must do: \`APP_SPEC.md\`. Where it stands: \`PLAN.md\`.\n\n${t.slice(t.indexOf("## Run it"))}`)
  if (specFile) copyFileSync(specFile, join(dir, "APP_SPEC.md"))
  else edit("APP_SPEC.md", (t) => t.replace("<App name>", title))
  const catalog = relative(dir, REPO).split(sep).join("/")
  edit("PLAN.md", (t) => t.replace("<App name>", title).replace("<path to personal-ui>", () => catalog))
  return { dir, name: title, id, files: files.length }
}

/** @param {string[]} argv */
export function main(argv) {
  const { _: words, flags } = parseArgs(argv.map((a) => (a === "--no-install" || a === "--no-git" ? `${a}=yes` : a)))
  if (flags.help || words.length !== 1 || flags.name === true || flags.spec === true) {
    console.log(HELP)
    return flags.help ? 0 : 1
  }
  try {
    const app = createApp({ folder: words[0], name: /** @type {string | undefined} */ (flags.name), spec: /** @type {string | undefined} */ (flags.spec) })
    console.log(`Created ${app.name} in ${app.dir} (${app.files} files).`)
    // Fixed words only, so a shell (pnpm is a .cmd file on Windows) has nothing to misread.
    const run = (/** @type {string} */ cmd, /** @type {string[]} */ args) => spawnSync(cmd, args, { cwd: app.dir, encoding: "utf8", shell: cmd === "pnpm" && process.platform === "win32" })
    let ok = true
    if (!flags["no-install"]) {
      console.log("Installing packages...")
      const r = run("pnpm", ["install"])
      ok = r.status === 0
      console.log(ok ? "Packages installed." : `pnpm install failed; run it again in the app's folder. (No pnpm? npm install -g pnpm)\n${(r.stderr || r.stdout || String(r.error ?? "")).trim().split("\n").slice(-5).join("\n")}`)
    }
    if (!flags["no-git"]) {
      const failed = [["init", "-q", "-b", "main"], ["add", "-A"], ["commit", "-q", "-m", "Start from the personal-ui desktop starter"]].map((a) => run("git", a)).find((r) => r.status !== 0)
      console.log(failed ? `Git was not fully set up: ${(failed.stderr || String(failed.error ?? "")).trim()}` : "Git: first local commit made; nothing is pushed.")
    }
    console.log(`\nNext: ${flags.spec ? "" : "fill in APP_SPEC.md, then "}open Claude Code in ${app.dir} and type /app-plan`)
    return ok ? 0 : 1
  } catch (e) {
    console.error(`new-app: ${e instanceof Error ? e.message : e}`)
    return 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2))
