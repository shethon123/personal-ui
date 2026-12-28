#!/usr/bin/env node
/**
 * preflight: can these catalog items really be installed and type-checked in this app? Ask before writing code that needs
 * them: `search` and `info` also work when an install does not.
 *
 *   node scripts/preflight.mjs <id> [<id>...] [--include-experimental] [--minutes <n>]
 *
 * It does the real thing, in a throwaway copy of the app: `pnpm install`, `ui.mjs install`, `pnpm run typecheck`. The app is
 * only read. The copy holds what git tracks or would track, so no node_modules and no .env files.
 * Exits with 0 when ready, 1 when blocked (or cut off) and 2 when it was called wrongly.
 */
import { spawn, spawnSync } from "node:child_process"
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmSync, unlinkSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, join, resolve, sep } from "node:path"
import { setTimeout as sleep } from "node:timers/promises"
import { fileURLToPath } from "node:url"

const USAGE = "Usage, in the app's folder: node scripts/preflight.mjs <id> [<id>...] [--include-experimental] [--minutes <n>]"
const WINDOWS = process.platform === "win32"
const SIGNALS = ["SIGINT", "SIGTERM", "SIGHUP"]

/** Ends the run: which step, what is wrong, the lines that show it, and what to do. */
class Blocked extends Error {
  constructor(step, what, next, lines = []) {
    super(what)
    Object.assign(this, { step, next, lines })
  }
}

function copyApp(app, to) {
  const keep = (from) => !/^(node_modules|\.git|\.env(\..*)?)$/.test(basename(from))
  const git = spawnSync("git", ["ls-files", "-z", "-co", "--exclude-standard"], { cwd: app, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  const listed = git.status === 0 ? git.stdout.split("\0").filter(Boolean) : []
  // Not a repository, or one that ignores the whole app.
  const files = listed.includes("package.json") ? listed : readdirSync(app).filter((f) => f !== "dist" && f !== "out")
  mkdirSync(to)
  for (const file of files) {
    // Links are followed, so that nothing written in the copy can reach the app. Deleted files are still listed.
    if (file.split("/").every(keep) && existsSync(join(app, file))) cpSync(join(app, file), join(to, file), { recursive: true, dereference: true, filter: keep })
  }
}

/** Kill a step with everything it started. */
function killTree(child) {
  if (!child.pid) return
  if (WINDOWS) return void spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" })
  try {
    process.kill(-child.pid, "SIGKILL") // its process group
  } catch {
    // all gone already
  }
}

/** Run a command until it ends or `signal` aborts. Resolves with its exit code and output. */
function exec(command, args, { cwd, env, signal }) {
  return new Promise((done) => {
    // pnpm is a .cmd file on Windows and needs a shell. Its arguments here are our own fixed words.
    const shell = WINDOWS && command === "pnpm"
    const child = spawn(shell ? [command, ...args].join(" ") : command, shell ? [] : args, { cwd, env, shell, detached: !WINDOWS, stdio: ["ignore", "pipe", "pipe"] })
    let output = ""
    for (const stream of [child.stdout, child.stderr]) stream.setEncoding("utf8").on("data", (text) => (output = (output + text).slice(-200_000)))
    const stop = () => killTree(child)
    signal.addEventListener("abort", stop, { once: true })
    if (signal.aborted) stop()
    let timer
    child.on("error", (error) => done({ code: 1, output: error.message }))
    child.on("exit", () => {
      killTree(child) // whatever it left running
      // Something that got away may hold the pipes open; do not wait for it.
      timer = setTimeout(() => [child.stdout, child.stderr].forEach((s) => s.destroy()), 2000)
    })
    child.on("close", (code) => {
      clearTimeout(timer)
      signal.removeEventListener("abort", stop)
      done({ code: code ?? 1, output })
    })
  })
}

const lines = (text) => text.replace(/\x1b\[[0-9;]*m/g, "").split("\n").map((l) => l.trimEnd()).filter(Boolean)
const typeErrors = (output) => lines(output).filter((l) => /\berror TS\d+/.test(l))
const unplaced = (line) => line.replace(/\(\d+,\d+\)/, "")

/** Why `ui.mjs install` failed, in one sentence, and what to do about it. */
function explainInstall(output, ids) {
  const has = (pattern) => pattern.test(output)
  const server = "Ask the owner to run `npm run dev` in the personal-ui catalog folder (restart it if it is running), then run this again."
  if (has(/Could not reach the registry/)) return ["The registry server cannot be reached.", server]
  if (has(/is not registry data|The registry answered|index is not one of personal-ui/)) return ["The registry server does not answer with registry data.", server]
  if (has(/No item called/)) return ["An item id does not exist in the catalog.", "Look it up with `node scripts/ui.mjs search \"<what you need>\"`; never guess an id."]
  if (has(/not approved|unapproved items/)) return ["An item is not approved.", `Ask the owner, or, if experimental items are allowed, run again with: ${ids.join(" ")} --include-experimental (and name them in the plan).`]
  return ["The items could not be installed.", "Read the lines above. If the app's own files are in the way, see \"Update the design system\" in README.md; otherwise report it to the owner."]
}

export async function main(argv, { cwd = process.cwd() } = {}) {
  const ids = []
  let experimental = false
  let minutes = 6
  let wrong = false
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--include-experimental") experimental = true
    else if (argv[i] === "--minutes") minutes = Number(argv[++i])
    else if (/^[a-z0-9][a-z0-9-]*$/.test(argv[i])) ids.push(argv[i])
    else wrong = true
  }
  const app = resolve(cwd)
  if (wrong || !ids.length || !(minutes > 0 && minutes <= 120)) return (console.error(USAGE), 2)
  if (!["package.json", "scripts/ui.mjs"].every((f) => existsSync(join(app, f)))) return (console.error(`${app} is not an app made from the starter.\n${USAGE}`), 2)

  const stopper = new AbortController()
  let stopped = ""
  const stop = (why) => {
    stopped ||= why
    stopper.abort()
  }
  const onSignal = (name) => stop(`stopped by ${name}`)
  for (const name of SIGNALS) process.on(name, onSignal)
  const timer = setTimeout(() => stop(`the time limit of ${minutes} minutes was reached`), minutes * 60_000)

  let root = ""
  let store = ""
  let env = process.env
  /** One step: prints its line, and ends the run if time is up or it was interrupted. */
  async function step(name, work) {
    const from = Date.now()
    const check = () => {
      if (stopped) throw new Blocked(name, `${stopped[0].toUpperCase()}${stopped.slice(1)} while this step ran.`, stopped.startsWith("the time") ? "A server that is still building the registry takes about a minute: run again, or give more with --minutes." : "Run it again when ready.")
    }
    const say = (result) => console.log(`${name.padEnd(30)} ${((Date.now() - from) / 1000).toFixed(1)}s${result}`)
    await sleep(10) // let a signal that is waiting be heard
    try {
      check()
      const result = await work()
      check()
      say(result?.code ? "  failed" : "")
      return result
    } catch (error) {
      say("  failed")
      throw error
    }
  }
  const run = (command, args, dir) => exec(command, args, { cwd: dir, env, signal: stopper.signal })
  const packages = async (name, dir) => {
    const result = await step(name, () => run("pnpm", ["install", "--frozen-lockfile", "--prefer-offline"], dir))
    if (result.code) throw new Blocked(name, "The app's packages could not be installed in a clean copy.", "Check that `pnpm install --frozen-lockfile` works in the app and that the lockfile is up to date.", lines(result.output))
  }

  try {
    root = realpathSync(mkdtempSync(join(tmpdir(), "preflight-")))
    const copy = join(root, "app")
    await step("copy the app", () => {
      // What the steps put in the temporary folder goes away with the copy, also when they are killed.
      const temp = join(root, "tmp")
      mkdirSync(temp)
      env = { ...process.env, TMPDIR: temp, TEMP: temp, TMP: temp, ELECTRON_SKIP_BINARY_DOWNLOAD: "1", pnpm_config_prefer_offline: "true" }
      copyApp(app, copy)
    })
    // The copy may be on another disk, where pnpm would pick another store and download everything again.
    const found = await exec("pnpm", ["store", "path"], { cwd: app, env: process.env, signal: stopper.signal })
    store = found.code ? "" : (lines(found.output).at(-1) ?? "")
    if (store) env.pnpm_config_store_dir = store
    await packages("install packages", copy)

    const installed = await step("install items", () => run(process.execPath, ["scripts/ui.mjs", "install", ...ids, ...(experimental ? ["--include-experimental"] : [])], copy))
    if (installed.code) {
      const [what, next] = explainInstall(installed.output, ids)
      const all = lines(installed.output)
      throw new Blocked("install items", what, next, all.slice(Math.max(0, all.findIndex((l) => l.startsWith("ui:")))))
    }

    const checked = await step("type check", () => run("pnpm", ["run", "typecheck"], copy))
    if (checked.code) {
      // Is it the install's doing? Ask the app as it was.
      const before = join(root, "before")
      copyApp(app, before)
      await packages("packages, without the items", before)
      const own = await step("type check without the items", () => run("pnpm", ["run", "typecheck"], before))
      const errors = typeErrors(checked.output)
      const old = new Set(typeErrors(own.output).map(unplaced))
      const added = errors.filter((e) => !old.has(unplaced(e)))
      if (own.code)
        throw new Blocked(
          "type check",
          `The app already fails its type check before the install${added.length ? `, and the install adds ${added.length} error(s), shown first` : ""}.`,
          "Fix the app's own type check first, then run this again.",
          added.length ? [...added, ...typeErrors(own.output)] : lines(own.output),
        )
      const changed = (file) => existsSync(join(copy, file)) && !(existsSync(join(app, file)) && readFileSync(join(app, file)).equals(readFileSync(join(copy, file))))
      const inInstalled = added.some((e) => changed(e.split("(")[0]))
      throw new Blocked(
        "type check",
        inInstalled ? "The installed files have type errors." : "The app's type check passes without these items and fails with them.",
        `Report it to the owner as a catalog fault, with these lines.${inInstalled ? " Do not edit the installed file." : ""}`,
        errors.length ? errors : lines(checked.output),
      )
    }
    console.log(`Ready: ${ids.join(", ")} install and pass the type check here.`)
    return 0
  } catch (error) {
    const blocked = error instanceof Blocked ? error : new Blocked("preflight", error.message, "Report this to the owner.")
    console.log(`BLOCKED at ${blocked.step}: ${blocked.message}`)
    for (const line of blocked.lines.slice(0, 12)) console.log(`  ${line.slice(0, 300)}`)
    console.log(`Next: ${blocked.next}`)
    return 1
  } finally {
    clearTimeout(timer)
    try {
      if (root) rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
      // pnpm's store keeps a link to every project that uses it; drop the ones to the copy.
      for (const name of root && store ? readdirSync(join(store, "projects")) : []) {
        const link = join(store, "projects", name)
        if (lstatSync(link).isSymbolicLink() && readlinkSync(link).startsWith(root + sep)) unlinkSync(link)
      }
    } catch (error) {
      if (error.code !== "ENOENT") console.error(`preflight: could not clean up ${root}: ${error.message}`)
    }
    for (const name of SIGNALS) process.off(name, onSignal)
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => process.exit(code), (e) => {
    console.error(e)
    process.exit(1)
  })
}
