/**
 * The starter's preflight, against small fake apps: a stand-in for pnpm on PATH and a stand-in ui.mjs in the app act out each
 * case. It runs as its own process, as in an app.
 */
import { spawn, spawnSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

const SCRIPT = path.resolve(import.meta.dirname, "../../starters/electron/scripts/preflight.mjs")
const posix = process.platform !== "win32"

/** FAKE says which case to act out; LOG collects what the stand-ins saw. */
const PNPM = `
const fs = require("node:fs"), path = require("node:path"), { spawn } = require("node:child_process")
const args = process.argv.slice(2), has = (f) => fs.existsSync(f)
const note = (o) => fs.appendFileSync(process.env.LOG, JSON.stringify(o) + "\\n")
const walk = (d, pre = "") => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name), pre + e.name + "/") : [pre + e.name]))
if (args[0] === "store") console.log(process.env.STORE)
else if (args[0] === "install") {
  note({ step: "install", args, cwd: process.cwd(), tmp: process.env.TMPDIR, store: process.env.pnpm_config_store_dir, electron: process.env.ELECTRON_SKIP_BINARY_DOWNLOAD, files: walk(process.cwd()).sort() })
  fs.symlinkSync(process.cwd(), path.join(process.env.STORE, "projects", "p" + process.hrtime.bigint()), "junction")
  if (process.env.FAKE === "packages-fail") { console.log("ERR_PNPM_OUTDATED_LOCKFILE"); process.exit(1) }
} else {
  note({ step: "typecheck", installed: has("src/registry/x.tsx") })
  const fake = process.env.FAKE
  const errors = []
  if (fake.startsWith("app-broken")) errors.push("src/App.tsx(1,1): error TS1000: the app's own")
  if (has("src/registry/x.tsx") && (fake === "type-fail" || fake === "app-broken-more")) errors.push("src/registry/x.tsx(2,3): error TS2322: from the item")
  if (has("src/registry/x.tsx") && fake === "type-fail-app") errors.push("src/App.tsx(4,4): error TS2339: the app used something else")
  if (errors.length) { console.log(errors.join("\\n")); process.exit(2) }
}
`
const UI = `
import { spawn } from "node:child_process"
import fs from "node:fs"
const fake = process.env.FAKE
fs.appendFileSync(process.env.LOG, JSON.stringify({ step: "ui", args: process.argv.slice(2) }) + "\\n")
const fail = (text) => { console.error("ui: " + text + "\\nNothing was changed."); process.exit(1) }
if (fake === "server-down") fail("Could not reach the registry at http://127.0.0.1:1/r/index.json. Is it running?")
if (fake === "web-page") fail("http://x/r/a.json is not registry data (it is a web page).")
if (fake === "unknown") fail('No item called "nope".')
if (fake === "experimental") fail("draft is experimental, not approved.")
fs.mkdirSync("src/registry", { recursive: true })
fs.writeFileSync("src/registry/x.tsx", "x")
fs.writeFileSync("src/App.tsx", "changed in the copy")
if (fake === "hang") {
  const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "inherit" })
  fs.appendFileSync(process.env.LOG, JSON.stringify({ step: "hang", pid: child.pid }) + "\\n")
  setInterval(() => {}, 1000)
}
`

let temp: string, app: string, bin: string, scratch: string, log: string, store: string
const put = (file: string, text: string, mode?: number) => {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, text, { mode })
}
beforeEach(() => {
  temp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "preflight-test-")))
  ;[app, bin, scratch, log, store] = ["repo/app", "bin", "scratch", "log", "store"].map((n) => path.join(temp, n))
  for (const dir of [scratch, path.join(store, "projects")]) fs.mkdirSync(dir, { recursive: true })
  put(log, "")
  put(path.join(bin, "pnpm.cjs"), PNPM)
  if (posix) put(path.join(bin, "pnpm"), `#!/bin/sh\nexec "${process.execPath}" "$(dirname "$0")/pnpm.cjs" "$@"\n`, 0o755)
  else put(path.join(bin, "pnpm.cmd"), `@"${process.execPath}" "%~dp0pnpm.cjs" %*\r\n`)
  put(path.join(app, "package.json"), '{ "type": "module" }')
  put(path.join(app, "scripts/ui.mjs"), UI)
  put(path.join(app, "src/App.tsx"), "app")
})
afterEach(() => fs.rmSync(temp, { recursive: true, force: true }))

const tree = () =>
  fs
    .readdirSync(app, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.join(e.parentPath, e.name))
    .sort()
    .map((f) => [f, fs.readFileSync(f, "base64")])
type Seen = { step: string; args: string[]; cwd: string; tmp: string; store: string; electron: string; files: string[]; installed: boolean; pid: number }
const seen = () => fs.readFileSync(log, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Seen)
const alive = (pid: number) => {
  try {
    process.kill(pid, 0)
    // A killed process that nobody has collected yet still answers.
    return !/\) Z /.test(fs.existsSync(`/proc/${pid}/stat`) ? fs.readFileSync(`/proc/${pid}/stat`, "utf8") : "")
  } catch {
    return false
  }
}

/** Run it, then check what holds in every case: the app is as it was, and nothing of the copy is left. */
async function preflight(fake: string, args = ["thing"], interrupt?: NodeJS.Signals) {
  const before = tree()
  const key = Object.keys(process.env).find((k) => k.toLowerCase() === "path") ?? "PATH"
  const env = { ...process.env, [key]: `${bin}${path.delimiter}${process.env[key]}`, FAKE: fake, LOG: log, STORE: store, TMPDIR: scratch, TEMP: scratch, TMP: scratch }
  const child = spawn(process.execPath, [SCRIPT, ...args], { cwd: app, env })
  let text = ""
  for (const s of [child.stdout, child.stderr]) s.on("data", (d) => (text += d))
  const watch = interrupt && setInterval(() => seen().some((s) => s.step === "hang") && (clearInterval(watch), child.kill(interrupt)), 20)
  const code = await new Promise<number | null>((done) => child.on("close", done))
  clearInterval(watch)
  expect(tree()).toEqual(before)
  expect(fs.readdirSync(scratch)).toEqual([])
  expect(fs.readdirSync(path.join(store, "projects"))).toEqual([])
  return { code, text }
}

describe("preflight", () => {
  it("is ready: installs for real in a copy, with the app's own store", async () => {
    const { code, text } = await preflight("ready", ["one", "two", "--include-experimental"])
    expect(code, text).toBe(0)
    expect(text).toContain("Ready: one, two install and pass the type check here.")
    expect(text).toMatch(/install items +\d+\.\ds\n/)
    const [install, ui, check] = seen()
    expect(install).toMatchObject({ args: ["install", "--frozen-lockfile", "--prefer-offline"], store, electron: "1" })
    expect(install.cwd).not.toBe(app)
    expect(path.dirname(install.tmp)).toBe(path.dirname(install.cwd))
    expect(ui.args).toEqual(["install", "one", "two", "--include-experimental"])
    expect(check.installed).toBe(true)
    expect(seen()).toHaveLength(3)
  })

  it.each([
    ["server-down", "cannot be reached", "npm run dev"],
    ["web-page", "does not answer with registry data", "npm run dev"],
    ["unknown", "does not exist", "ui.mjs search"],
    ["experimental", "not approved", "thing --include-experimental"],
  ])("is blocked when the install fails: %s", async (fake, what, next) => {
    const { code, text } = await preflight(fake)
    expect(code, text).toBe(1)
    expect(text).toMatch(new RegExp(`BLOCKED at install items: .*${what}`))
    expect(text).toContain("  ui: ")
    expect(text).toMatch(new RegExp(`Next: .*${next}`))
    expect(seen().map((s) => s.step)).toEqual(["install", "ui"])
  })

  it("is blocked when the packages cannot be installed", async () => {
    const { code, text } = await preflight("packages-fail")
    expect(code, text).toBe(1)
    expect(text).toContain("BLOCKED at install packages:")
    expect(text).toContain("ERR_PNPM_OUTDATED_LOCKFILE")
  })

  it("blames installed files only when the app passed without them", async () => {
    const { code, text } = await preflight("type-fail")
    expect(code, text).toBe(1)
    expect(text).toContain("BLOCKED at type check: The installed files have type errors.")
    expect(text).toContain("src/registry/x.tsx(2,3): error TS2322")
    expect(text).toContain("catalog fault")
    expect(text).toContain("Do not edit the installed file")
    expect(seen().filter((s) => s.step === "typecheck").map((s) => s.installed)).toEqual([true, false])
  })

  it("says so when the items break a file of the app", async () => {
    fs.writeFileSync(path.join(app, "scripts/ui.mjs"), UI.replace('fs.writeFileSync("src/App.tsx", "changed in the copy")', ""))
    const { code, text } = await preflight("type-fail-app")
    expect(code, text).toBe(1)
    expect(text).toContain("passes without these items and fails with them")
    expect(text).not.toContain("Do not edit")
  })

  it.each([
    ["app-broken", "before the install."],
    ["app-broken-more", "and the install adds 1 error(s), shown first."],
  ])("tells an app that already fails apart: %s", async (fake, what) => {
    const { code, text } = await preflight(fake)
    expect(code, text).toBe(1)
    expect(text).toContain("The app already fails its type check")
    expect(text).toContain(what)
    expect(text).toContain("error TS1000")
    expect(text).not.toContain("catalog fault")
  })

  it("stops at the time limit, with everything the step started", async () => {
    const { code, text } = await preflight("hang", ["thing", "--minutes", "0.03"])
    expect(code, text).toBe(1)
    expect(text).toContain("BLOCKED at install items: The time limit of 0.03 minutes was reached")
    const { pid } = seen().find((s) => s.step === "hang")!
    await expect.poll(() => alive(pid)).toBe(false)
  })

  it.skipIf(!posix).each(["SIGINT", "SIGTERM"] as const)("cleans up after %s", async (signal) => {
    const { code, text } = await preflight("hang", ["thing"], signal)
    expect(code, text).toBe(1)
    expect(text).toContain(`BLOCKED at install items: Stopped by ${signal}`)
    const { pid } = seen().find((s) => s.step === "hang")!
    await expect.poll(() => alive(pid)).toBe(false)
  })

  it.each([[[]], [["a;rm -rf /"]], [["../x"]], [["$(id)"]], [["--overwrite"]], [["-x"]], [["a", "--minutes", "0"]], [["a", "--minutes"]]])("refuses wrong use: %j", async (args) => {
    const { code, text } = await preflight("ready", args)
    expect(code, text).toBe(2)
    expect(text).toContain("Usage")
    expect(seen()).toEqual([])
  })

  it("refuses a folder that is no app", async () => {
    fs.rmSync(path.join(app, "scripts"), { recursive: true })
    const { code, text } = await preflight("ready")
    expect(code, text).toBe(2)
    expect(text).toContain("not an app")
  })

  const FILES = ["package.json", "scripts/ui.mjs", "src/App.tsx"]
  const clutter = () => {
    for (const f of [".env", ".env.local", "node_modules/dep/index.js"]) put(path.join(app, f), "secret")
  }

  it("copies what git tracks or would track, of an app in a folder of a repository", async () => {
    const git = (...args: string[]) => expect(spawnSync("git", args, { cwd: path.dirname(app) }).status).toBe(0)
    put(path.join(app, ".gitignore"), "ignored.txt\n")
    put(path.join(app, "gone.txt"), "x")
    put(path.join(temp, "repo/outside.txt"), "x")
    git("init", "-q")
    git("add", "-A")
    fs.rmSync(path.join(app, "gone.txt"))
    clutter() // none of these is ignored, so git would list them
    put(path.join(app, "ignored.txt"), "x")
    put(path.join(app, "new.txt"), "x")
    const { code, text } = await preflight("ready")
    expect(code, text).toBe(0)
    expect(seen()[0].files).toEqual([".gitignore", "new.txt", ...FILES])
  })

  it("copies all but the generated folders of an app without git", async () => {
    clutter()
    for (const f of ["dist/a", "out/a", ".git/a"]) put(path.join(app, f), "x")
    const { code, text } = await preflight("ready")
    expect(code, text).toBe(0)
    expect(seen()[0].files).toEqual(FILES)
  })
})
