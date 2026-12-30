/**
 * What an install may never do to an app: change it when it refuses, leave it half installed, lose the work of another install,
 * or touch what the app made its own. With the real shadcn CLI and package managers, in git repositories with work in progress.
 */
import { createHash } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"

import { type Kind, REPO, type Result, serve, sh, SHADCN, start } from "./apps.ts"
import { css, isOurs, newApp, ui, USE_MOBILE, write } from "./suite.ts"

const LOCK = ".personal-ui-install.lock"
const MANIFEST = "personal-ui.manifest.json"
const windows = process.platform === "win32"
/** Tests of one group share an app, so they run one after the other; the groups run side by side. */
const inTurn = { concurrent: false }
/** An item with packages of its own. data-table is another. */
const CHART = ["data-chart"]
const pm = (kind: Kind) => (kind === "npm" ? "npm" : "pnpm")

/** A copy of the registry with items that cannot be installed, or that bring one small package each that no app has. One has a newer file. */
const DOCTORED: Record<string, string> = { "confirm-dialog": "file:./no-such-package", "status-indicator": "ms", "key-value-list": "nanoevents" }
const STATUS_BAR = "src/registry/components/status-bar/status-bar.tsx"
let doctored: { url: string; close: () => void }
const fromDoctored = () => ["--registry", `${doctored.url}/r/{name}.json`]
beforeAll(async () => {
  const root = path.join(inject("work"), "doctored")
  fs.cpSync(path.join(REPO, "public/r"), path.join(root, "r"), { recursive: true })
  for (const [id, dependency] of Object.entries(DOCTORED)) {
    const file = path.join(root, "r", `${id}.json`)
    fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file, "utf8")), dependencies: [dependency] }))
  }
  const bar = path.join(root, "r/status-bar.json")
  const item = JSON.parse(fs.readFileSync(bar, "utf8")) as { files: { target: string; content: string }[] }
  for (const file of item.files) if (file.target === STATUS_BAR) file.content += "// newer\n"
  fs.writeFileSync(bar, JSON.stringify(item))
  doctored = await serve(root)
})
afterAll(() => doctored?.close())

const read = (app: string, file: string) => fs.readFileSync(path.join(app, file), "utf8")
const json = (app: string, file: string) => JSON.parse(read(app, file))
const has = (app: string, file: string) => fs.existsSync(path.join(app, file))
const append = (app: string, file: string, text: string) => fs.appendFileSync(path.join(app, file), text)
const git = (app: string, ...args: string[]) => sh(app, "git", "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "--no-optional-locks", ...args)

/** A copy of the prepared app, as a repository with staged, unstaged and untracked work, also in the files that an install changes. */
async function workingApp(kind: Kind, name: string) {
  const app = await newApp(kind, name)
  await git(app, "init", "-q")
  await git(app, "add", "-A")
  await git(app, "commit", "-qm", "start")
  const field = (key: string) => write(app, "package.json", `${JSON.stringify({ ...json(app, "package.json"), [key]: "mine" }, null, 2)}\n`)
  field("staged")
  append(app, "src/index.css", "\n.staged {\n  outline: none;\n}\n")
  write(app, "src/staged.ts", "export const staged = 1\n")
  await git(app, "add", "-A")
  field("unstaged")
  append(app, "src/index.css", ".unstaged {\n  outline: none;\n}\n")
  append(app, "src/staged.ts", "export const unstaged = 1\n")
  write(app, "src/untracked.ts", "export const untracked = 1\n")
  return app
}

const hash = (file: string) => createHash("sha256").update(fs.readFileSync(file)).digest("hex")
/** Every file and folder outside node_modules by its content, and what git holds. */
async function snapshot(app: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {}
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === ".git") continue
      const file = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(file)
      files[path.relative(app, file).split(path.sep).join("/")] = entry.isDirectory() ? "folder" : hash(file)
    }
  }
  walk(app)
  return { ...files, "git index": hash(path.join(app, ".git/index")), "git status": await git(app, "status", "--porcelain"), "git staged": await git(app, "diff", "--cached") }
}
const changes = (before: Record<string, string>, after: Record<string, string>) =>
  [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((name) => before[name] !== after[name] && before[name] !== "folder" && after[name] !== "folder" && !name.startsWith("git ")).sort()
/** The packages that code of the app can import. */
const packages = (app: string) =>
  fs.readdirSync(path.join(app, "node_modules")).filter((name) => !name.startsWith("."))
    .flatMap((name) => (name.startsWith("@") ? fs.readdirSync(path.join(app, "node_modules", name)).map((n) => `${name}/${n}`) : [name])).sort()

/** Starts `ui install` with a temp folder of its own, in which it must leave no folder behind unless it is killed. */
function startInstall(app: string, options: { env?: Record<string, string>; detached?: boolean }, ...args: string[]) {
  const temp = fs.mkdtempSync(path.join(inject("work"), "temp-"))
  const { child, end } = start(app, { ...options, env: { ...options.env, TMPDIR: temp, TEMP: temp, TMP: temp } }, "node", "scripts/ui.mjs", "install", ...args)
  const checked = end.then((result) => {
    if (result.signal !== "SIGKILL") expect(fs.readdirSync(temp).filter((name) => name.startsWith("personal-ui-")), `left in the temp folder by: install ${args.join(" ")}`).toEqual([])
    return result
  })
  return { child, temp, end: checked }
}
const install = (app: string, ...args: string[]): Promise<Result> => startInstall(app, {}, ...args).end
/** One that must succeed. Returns what it said. */
async function installed(app: string, ...args: string[]) {
  const { code, output } = await install(app, ...args)
  expect(code, output).toBe(0)
  return output
}

/** The hash that the manifest should have for a file: line endings, outer blank space and a leading "use client" do not count. */
const recordedHash = (app: string, file: string) =>
  createHash("sha256").update(read(app, file).replace(/\r\n/g, "\n").trim().replace(/^(["'])use client\1;?\s*/, "")).digest("hex").slice(0, 16)
function expectHashes(app: string, files: string[]) {
  expect(json(app, MANIFEST).files).toMatchObject(Object.fromEntries(files.map((file) => [file, recordedHash(app, file)])))
}

/** An item is complete when it is recorded with the primitives it brings, its files exist, and its packages are both asked for and there. */
function expectComplete(app: string, id: string, registry = path.join(REPO, "public/r")) {
  const item = JSON.parse(fs.readFileSync(path.join(registry, `${id}.json`), "utf8")) as {
    meta: { version: string; status?: string; kind?: string }
    dependencies?: string[]
    registryDependencies?: string[]
    files?: { target: string }[]
  }
  const targets = (item.files ?? []).map((f) => f.target)
  expect(targets.filter((file) => !has(app, file))).toEqual([])
  const { items } = json(app, MANIFEST)
  // The setup items have a kind and no status.
  expect(items[id]).toMatchObject({ version: item.meta.version, status: item.meta.kind ? "setup" : item.meta.status, files: expect.arrayContaining(targets) })
  const primitives = (item.registryDependencies ?? []).filter((name) => !name.startsWith("@"))
  for (const name of primitives) expect(items[name], name).toMatchObject({ version: "base-nova", files: [`src/components/ui/${name}.tsx`] })
  expectHashes(app, [...targets, ...primitives.map((name) => `src/components/ui/${name}.tsx`)])
  if (!item.meta.kind) {
    // Its docs also list the files of ours that come from other items.
    const docs = JSON.parse(fs.readFileSync(path.join(registry, `docs/${id}.json`), "utf8")) as { files: { path: string }[] }
    expect(docs.files.filter((f) => !has(app, f.path))).toEqual([])
  }
  const names = (item.dependencies ?? []).map((d) => d.replace(/(.)@.*$/, "$1"))
  expect(Object.keys(json(app, "package.json").dependencies)).toEqual(expect.arrayContaining(names))
  expect(names.filter((name) => !has(app, `node_modules/${name}/package.json`))).toEqual([])
}

/**
 * Runs the CLI with a package manager that does the real work and also what `before` and `after` say, in the app only: `mark` tells
 * that this point was reached, and `hold` waits there until `go`. A shell script, so not for Windows,
 * which has no signals to send to a program either.
 */
async function startWith(app: string, kind: Kind, steps: { before?: string; after?: string }, ...args: string[]) {
  const bin = fs.mkdtempSync(path.join(inject("work"), "bin-"))
  const mark = path.join(bin, "mark")
  const real = (await sh(app, "sh", "-c", `command -v ${pm(kind)}`)).trim()
  fs.writeFileSync(path.join(bin, pm(kind)), `#!/bin/sh
case "$PWD:$1" in "${app}:install"|"${app}:i"|"${app}:add") ;; *) exec "${real}" "$@";; esac
mark() { : > "${mark}"; }
hold() { mark; while [ ! -e "${bin}/go" ]; do sleep 0.1; done; }
${steps.before ?? ":"}
"${real}" "$@" || exit
${steps.after ?? ":"}
`, { mode: 0o755 })
  const { child, end } = startInstall(app, { env: { PATH: `${bin}${path.delimiter}${process.env.PATH}` }, detached: true }, ...args)
  let ended = false
  const over = () => void (ended = true)
  end.then(over, over)
  const reached = async () => {
    while (!fs.existsSync(mark)) {
      if (ended) throw new Error(`The install ended before its package step:\n${(await end).output}`)
      await wait(20)
    }
  }
  return { end, reached, go: () => fs.writeFileSync(path.join(bin, "go"), ""), signal: (signal: NodeJS.Signals, whole = false) => process.kill(whole ? -child.pid! : child.pid!, signal) }
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/** Runs the package manager command that the message of a failed install gives. */
async function runPrintedCommand(app: string, kind: Kind, output: string) {
  const command = output.match(/node_modules may still differ.*?run (npm|pnpm) install/s)
  expect(command?.[1], output).toBe(pm(kind))
  await sh(app, command![1], "install")
}

describe.concurrent.each<Kind>(["npm", "pnpm", "starter"])("%s app", (kind) => {
  /** The build of the starter does not check types. */
  const build = async (app: string) => {
    if (kind === "starter") await sh(app, "pnpm", "run", "typecheck")
    await sh(app, pm(kind), "run", "build")
  }
  /** An app for the tests of one group, which run one after the other in it. */
  const groupApp = (name: string) => {
    const at = { app: "" }
    beforeAll(async () => {
      at.app = await workingApp(kind, name)
    })
    afterAll(() => fs.promises.rm(at.app, { recursive: true, force: true }))
    return at
  }

  describe.concurrent("refused and failed", () => {
    const at = groupApp("refused")

    it("a refusal and a dry run change nothing", inTurn, async () => {
      const { app } = at
      const providers = "src/components/theme-provider.tsx"
      const editProviders = () => {
        const text = read(app, providers)
        append(app, providers, "// mine\n")
        return () => write(app, providers, text)
      }
      const place = (file: string, text: string) => () => {
        // The starter has a manifest already.
        const old = has(app, file) ? read(app, file) : null
        write(app, file, text)
        return () => (old === null ? fs.rmSync(path.join(app, file)) : write(app, file, old))
      }
      const live = JSON.stringify({ pid: process.pid, host: os.hostname(), token: "other", at: new Date().toISOString() })
      const cases: { args: string[]; code: number; says: (string | RegExp)[]; edit?: () => () => void }[] = [
        { args: [...CHART, "--dryrun"], code: 1, says: ["Did you mean --dry-run?", "Nothing was changed."] },
        { args: [...CHART, "app-providers", "onne", "data-tabel"], code: 1, says: ["onne", "data-tabel"] },
        { args: ["calm-theme", "--skip-theme"], code: 1, says: ["--skip-theme"] },
        { args: ["app-providers"], code: 1, says: ["Nothing was installed", providers, "--overwrite"], edit: editProviders },
        { args: [...CHART, "app-providers"], code: 1, says: ["Nothing was installed", providers], edit: editProviders },
        { args: ["app-providers", "--dry-run"], code: 0, says: [providers, "Nothing was changed."], edit: editProviders },
        { args: CHART, code: 1, says: [MANIFEST], edit: place(MANIFEST, '{ "items": {,} }') },
        { args: CHART, code: 1, says: ["Another install is running", LOCK], edit: place(LOCK, live) },
        { args: [...CHART, "--dry-run"], code: 0, says: ["src/registry/components/data-chart/", "package.json", "Nothing was changed."] },
        { args: ["data-table", "--dry-run"], code: 0, says: ["src/components/ui/table.tsx", "Nothing was changed."] },
      ]
      for (const { args, code, says, edit } of cases) {
        const undo = edit?.()
        const before = await snapshot(app)
        const result = await install(app, ...args)
        expect({ args, code: result.code, output: result.output }).toEqual({ args, code, output: result.output })
        for (const text of says) expect(result.output).toMatch(text)
        expect({ args, app: await snapshot(app) }).toEqual({ args, app: before })
        undo?.()
      }
    })

    it.skipIf(kind !== "starter")("the starter records every file it has of the registry, and none is behind it", inTurn, async () => {
      const { app } = at
      const before = await snapshot(app)
      const { items, files } = json(app, MANIFEST) as { items: Record<string, unknown>; files: Record<string, string> }
      const shared = Object.keys(before).filter((file) => /^src\/(registry|components|hooks)\/.*\.tsx?$/.test(file))
      expect(Object.keys(files)).toEqual(expect.arrayContaining(shared))
      expectHashes(app, Object.keys(files))
      // Without the providers: the starter has no toasts, which come with them ("an app with colours of its own" installs them).
      const ids = Object.keys(items).filter((id) => id !== "app-providers")
      expect(await installed(app, ...ids, "--include-experimental")).toContain("No files changed")
      expect(await snapshot(app)).toEqual(before)
    })

    it("a package that cannot be installed leaves the files as they were", inTurn, async () => {
      const { app } = at
      const before = await snapshot(app)
      const { code, output } = await install(app, "confirm-dialog", ...fromDoctored())
      expect(code, output).toBe(1)
      expect(output).toContain("Install failed")
      expect(output).toContain("The files this command changed are back as they were.")
      expect(await snapshot(app)).toEqual(before)
      await runPrintedCommand(app, kind, output)
      expect(await snapshot(app)).toEqual(before)
    })

    // Skipped on Windows, here and below: see startWith.
    it.skipIf(windows)("a file that cannot be written leaves the files as they were, but for an edit made meanwhile", inTurn, async () => {
      const { app } = at
      const before = await snapshot(app)
      const known = packages(app)
      const blocked = "src/registry/components/data-chart/index.ts"
      const failed = await (await startWith(app, kind, { after: `mkdir -p ${blocked}` }, ...CHART)).end
      expect(failed.code, failed.output).toBe(1)
      expect(failed.output).toContain("Install failed")
      // The folder is not the install's own, so it stays.
      expect(fs.readdirSync(path.join(app, blocked))).toEqual([])
      fs.rmSync(path.join(app, "src/registry/components/data-chart"), { recursive: true })
      const parents = ["src/registry/components", "src/registry"].filter((dir) => !(dir in before) && has(app, dir))
      for (const dir of parents) fs.rmdirSync(path.join(app, dir))
      expect(await snapshot(app)).toEqual(before)
      await runPrintedCommand(app, kind, failed.output)
      expect(packages(app)).toEqual(known)
      expect(await snapshot(app)).toEqual(before)

      const edit = `node -e 'const fs = require("fs"); const p = JSON.parse(fs.readFileSync("package.json")); p.meanwhile = "mine"; fs.writeFileSync("package.json", JSON.stringify(p, null, 2))'`
      const original = Object.fromEntries(["package.json", kind === "npm" ? "package-lock.json" : "pnpm-lock.yaml"].map((file) => [file, read(app, file)]))
      const edited = await (await startWith(app, kind, { after: `mkdir -p ${blocked}; ${edit}` }, ...CHART)).end
      expect(edited.code, edited.output).toBe(1)
      expect(edited.output).toMatch(/Not restored.*package\.json/)
      expect(json(app, "package.json").meanwhile).toBe("mine")
      fs.rmSync(path.join(app, "src/registry/components/data-chart"), { recursive: true })
      for (const dir of parents) fs.rmdirSync(path.join(app, dir))
      for (const [file, text] of Object.entries(original)) write(app, file, text)
      expect(await snapshot(app)).toEqual(before)
      await sh(app, pm(kind), "install")
    })

    it.skipIf(windows)("a signal before the app is changed ends the install at once", inTurn, async () => {
      const { app } = at
      const before = await snapshot(app)
      for (const whole of [false, true]) {
        const { child, temp, end } = startInstall(app, { detached: true }, ...CHART)
        while (!fs.readdirSync(temp).some((name) => name.startsWith("personal-ui-bin-"))) await wait(20)
        process.kill(whole ? -child.pid! : child.pid!, "SIGINT")
        const { code, output } = await end
        expect(code, output).toBe(130)
        expect(output).toContain("Nothing was changed.")
        expect(await snapshot(app)).toEqual(before)
      }
    })

    it.skipIf(windows)("a signal during the package step undoes the install, and nothing goes on after it", inTurn, async () => {
      const { app } = at
      const before = await snapshot(app)
      const known = packages(app)
      const early = { before: "mark; sleep 1" }
      const late = { after: "mark; sleep 1" }
      let output = ""
      for (const [signal, whole, steps] of [["SIGINT", false, early], ["SIGTERM", false, late], ["SIGINT", true, late], ["SIGTERM", true, early], ["SIGHUP", false, late]] as const) {
        const running = await startWith(app, kind, steps, ...CHART)
        await running.reached()
        running.signal(signal, whole)
        const result = await running.end
        output = result.output
        const name = `${signal} to ${whole ? "the group" : "the CLI"}, ${steps === early ? "before" : "after"} the packages`
        expect({ name, code: result.code, signal: result.signal, output }).toEqual({ name, code: 1, signal: null, output })
        expect(output).toContain("The files this command changed are back as they were.")
        expect({ name, app: await snapshot(app) }).toEqual({ name, app: before })
        // A package manager that was left running would write its files now.
        if (steps === early) await wait(4000)
        expect({ name, app: await snapshot(app) }).toEqual({ name, app: before })
      }
      await runPrintedCommand(app, kind, output)
      expect(packages(app)).toEqual(known)
      expect(await snapshot(app)).toEqual(before)
    })
  })

  describe.concurrent("installed", () => {
    const at = groupApp("installed")

    it("--skip-theme leaves the stylesheet as it is", inTurn, async () => {
      const before = css(at.app)
      const output = await installed(at.app, "status-bar", "--skip-theme")
      expect(css(at.app)).toBe(before)
      expect(output).not.toContain("Applied")
      expectComplete(at.app, "status-bar")
      if (kind !== "starter") expect(Object.keys(json(at.app, MANIFEST).items)).toEqual(["status-bar"])
    })

    it.skipIf(windows)("an install that was killed leaves a lock, which the next one takes over", inTurn, async () => {
      const { app } = at
      const running = await startWith(app, kind, { before: "hold" }, ...CHART)
      await running.reached()
      running.signal("SIGKILL", true)
      expect((await running.end).signal).toBe("SIGKILL")
      expect(has(app, LOCK)).toBe(true)
      const output = await installed(app, ...CHART)
      expect(output).toContain("an earlier install here was cut off")
      expect(output).toContain("Installed data-chart")
      expect(has(app, LOCK)).toBe(false)
      expectComplete(app, "data-chart")
      // A new app gets the Calm theme with its first item; the starter has it already.
      expect(css(app)).toMatch(/--primary: oklch\(0\.54 0\.2 262\)/)
      if (kind !== "starter") expectComplete(app, "calm-theme")
    })

    it("changes the files that the dry run lists, and nothing the second time", inTurn, async () => {
      const { app } = at
      // In the starter one of them is replaced: its hook, which is ours, with an edit.
      const replaces = kind === "starter"
      if (replaces) append(app, USE_MOBILE, "// mine\n")
      const args = ["data-table", ...(replaces ? ["--overwrite"] : [])]
      const dry = await installed(app, ...args, "--dry-run")
      const listed = [...new Set(dry.match(/[\w@./-]+\.(?:tsx?|css|json|yaml)\b/g))].sort()
      const before = await snapshot(app)
      const output = await installed(app, ...args)
      const after = await snapshot(app)
      expect(listed, dry).toEqual(changes(before, after))
      expect(output).toContain("Installed ")
      expect([after["git index"], after["git staged"]]).toEqual([before["git index"], before["git staged"]])
      expectComplete(app, "data-table")
      expectHashes(app, listed.filter((file) => /\.tsx?$/.test(file)))
      expect(listed).toContain(USE_MOBILE)
      expect(isOurs(app, USE_MOBILE)).toBe(true)

      // Without --overwrite: nothing differs any more.
      expect(await installed(app, "data-table")).toContain("No files changed")
      expect(await snapshot(app)).toEqual(after)
    })

    it("changes nothing the second time when shadcn asks for an exact version of a package", inTurn, async () => {
      const before = await snapshot(at.app)
      expect(await installed(at.app, ...CHART)).toContain("No files changed")
      expect(await snapshot(at.app)).toEqual(before)
    })

    it("metric-comparison goes with data-table, but a real edit is a conflict, and so is a file that is only older", inTurn, async () => {
      const { app } = at
      await installed(app, "metric-comparison", "--include-experimental")
      const file = "src/components/ui/table.tsx"
      write(app, file, read(app, file).replace("w-full", "h-full"))
      const before = await snapshot(app)
      for (const ids of [["metric-comparison"], ["data-table", "status-bar"]]) {
        const { code, output } = await install(app, ...ids, "--include-experimental", ...fromDoctored())
        expect(code, output).toBe(1)
        expect(output).toContain(`Edited in this app, or installed before this was recorded: ${file}.`)
        if (ids.includes("status-bar")) expect(output).toContain(`Not edited since they were installed; the registry has another version: ${STATUS_BAR}.`)
        else expect(output).not.toContain("Not edited since")
        expect(await snapshot(app)).toEqual(before)
      }
      await installed(app, "status-bar", "--overwrite", ...fromDoctored())
      expect(read(app, STATUS_BAR)).toContain("// newer")
      expectComplete(app, "status-bar", path.join(inject("work"), "doctored/r"))
    })

    it("report sets an item apart when its files were deleted", inTurn, async () => {
      fs.rmSync(path.join(at.app, "src/registry/components/metric-comparison"), { recursive: true })
      const lines = (await ui(at.app, "report")).split("\n").filter((line) => line.includes("metric-comparison"))
      expect(lines).toEqual([expect.stringContaining("Recorded, but its files are gone")])
    })

    it("the app builds", inTurn, async () => {
      await build(at.app)
    })
  })

  describe.concurrent("two installs at once", () => {
    const at = groupApp("at-once")
    const refused = "Another install is running"

    it.skipIf(windows)("one that fails leaves the other complete", inTurn, async () => {
      const { app } = at
      const failing = await startWith(app, kind, { before: "hold" }, "confirm-dialog", ...fromDoctored())
      await failing.reached()
      const early = await install(app, ...CHART)
      expect(early.code, early.output).toBe(1)
      expect(early.output).toContain(refused)
      failing.go()
      // As soon as it may, while the other is still cleaning up.
      for (;;) {
        const { code, output } = await install(app, ...CHART)
        if (code === 0) break
        expect(output).toContain(refused)
      }
      const { code, output } = await failing.end
      expect(code, output).toBe(1)
      expect(output).toContain("The files this command changed are back as they were.")
      expectComplete(app, "data-chart")
      expect(has(app, "src/registry/components/confirm-dialog")).toBe(false)
      expect(json(app, MANIFEST).items).not.toHaveProperty("confirm-dialog")
    })

    it("nothing is lost, whichever comes first", inTurn, async () => {
      const { app } = at
      const asked = [["data-table"], ["app-providers"]]
      const results = await Promise.all(asked.map((args) => install(app, ...args)))
      expect(results.some((r) => r.code === 0), results.map((r) => r.output).join("\n")).toBe(true)
      for (const [i, { code, output }] of results.entries()) {
        if (code === 0) expectComplete(app, asked[i][0])
        else {
          expect(output).toContain(refused)
          await installed(app, ...asked[i])
        }
      }
      for (const id of ["data-chart", "data-table", "app-providers"]) expectComplete(app, id)
      expect(has(app, LOCK)).toBe(false)
    })

    it.skipIf(windows)("also when somebody deleted the lock, a stopped install leaves the other's work", inTurn, async () => {
      const { app } = at
      const stopped = await startWith(app, kind, { after: "hold" }, "status-indicator", ...fromDoctored())
      await stopped.reached()
      fs.rmSync(path.join(app, LOCK))
      await installed(app, "key-value-list", ...fromDoctored())
      const manifest = read(app, MANIFEST)
      stopped.signal("SIGTERM")
      stopped.go()
      const { code, output } = await stopped.end
      expect(code, output).toBe(1)
      expect(output).toMatch(/Not restored.*package\.json/)
      expect(read(app, MANIFEST)).toBe(manifest)
      for (const id of ["data-chart", "data-table", "app-providers"]) expectComplete(app, id)
      expectComplete(app, "key-value-list", path.join(inject("work"), "doctored/r"))
    })
  })

  describe.concurrent("an app with colours of its own", () => {
    const at = groupApp("colours")
    const own = ["oklch(0.6 0.2 150)", "oklch(0.7 0.2 150)"]
    /** Every declaration as [rule and property, value]. */
    const declarations = (text: string) => {
      const found: [string, string][] = []
      const rules: string[] = []
      for (const [, part, end] of text.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{};]*)([{};])/g)) {
        if (end === "{") rules.push(part.trim())
        else if (/^\s*[\w-]+\s*:/.test(part)) found.push([[...rules, part.slice(0, part.indexOf(":")).trim()].join(" > "), part.slice(part.indexOf(":") + 1).trim()])
        if (end === "}") rules.pop()
      }
      return found
    }

    it("keeps them, its density and its color-scheme, and gets what is missing once", inTurn, async () => {
      const { app } = at
      let n = 0
      let text = css(app).replace(/--primary: .*;/g, () => `--primary: ${own[n++]};`).replace(/^:root \{/m, ":root {\n    color-scheme: only light;")
      const compact = /(html\[data-density="compact"\] \{\s*--spacing: ).*;/
      text = compact.test(text) ? text.replace(compact, "$10.2rem;") : `${text}html[data-density="compact"] {\n  --spacing: 0.2rem;\n}\n`
      write(app, "src/index.css", text)
      const before = declarations(text)

      await installed(app, "empty-state")
      const once = css(app)
      const bare = await snapshot(app)
      await installed(app, "app-providers")
      expectComplete(app, "app-providers")
      // It delivers sonner.tsx, so that is not a primitive that came along.
      expect(json(app, MANIFEST).items).not.toHaveProperty("sonner")
      // The starter has the providers, but no toasts.
      if (kind === "starter") expect(changes(bare, await snapshot(app))).toEqual(["package.json", MANIFEST, "pnpm-lock.yaml", "src/components/ui/sonner.tsx"])
      await installed(app, "app-providers", "--overwrite")
      // The tokens came with the first item.
      expect(css(app)).toBe(once)
      const after = declarations(once)
      expect(after).toEqual(expect.arrayContaining(before))
      const names = after.map(([name]) => name)
      expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([])
      expect(names).toEqual(expect.arrayContaining([":root > --success", ".dark > --success"]))
      expect(after.filter(([name]) => /density="compact"/.test(name))).toEqual([expect.arrayContaining(["0.2rem"])])
      expect(after.filter(([name]) => name.endsWith("--primary")).map(([, value]) => value)).toEqual(own)
    })

    it("calm-theme refuses to replace them, unless it is told to", inTurn, async () => {
      const { app } = at
      const before = await snapshot(app)
      const recorded = "calm-theme" in json(app, MANIFEST).items
      // Adding what was missing did not make the colours Calm's.
      if (kind !== "starter") expect(recorded).toBe(false)
      const { code, output } = await install(app, "calm-theme")
      expect(code, output).toBe(1)
      expect(output).toContain("--primary")
      expect(await snapshot(app)).toEqual(before)
      await installed(app, "calm-theme", "--overwrite")
      expect(changes(before, await snapshot(app))).toEqual([...(recorded ? [] : [MANIFEST]), "src/index.css"])
      expectComplete(app, "calm-theme")
      expect(declarations(css(app)).filter(([name]) => name.endsWith("--primary")).map(([, value]) => value)).toEqual(["oklch(0.54 0.2 262)", "oklch(0.68 0.16 262)"])
    })

    it.skipIf(kind === "starter")("data-table goes with metric-comparison that came first", inTurn, async () => {
      const { app } = at
      await installed(app, "metric-comparison", "--include-experimental")
      await installed(app, "data-table")
      expectComplete(app, "data-table")
    })

    it("the app builds", inTurn, async () => {
      await build(at.app)
    })
  })
})

it("our use-mobile comes with plain shadcn too, and replaces shadcn's only when told to", { concurrent: true }, async () => {
  const app = await workingApp("npm", "use-mobile")
  // sidebar-nav uses shadcn's sidebar, which brings shadcn's hook to the same path.
  // --overwrite: the app has shadcn's own button, and this item brings ours.
  await sh(app, "npx", "--yes", SHADCN, "add", "@personal-ui/sidebar-nav", "-y", "--overwrite")
  expect(has(app, "src/components/ui/sidebar.tsx")).toBe(true)
  expect(isOurs(app, USE_MOBILE)).toBe(true)

  await sh(app, "npx", "--yes", SHADCN, "add", "use-mobile", "-y", "--overwrite")
  expect(isOurs(app, USE_MOBILE)).toBe(false)
  const before = await snapshot(app)
  const { code, output } = await install(app, "data-table")
  expect(code, output).toBe(1)
  expect(output).toContain("Nothing was installed")
  expect(output).toContain(`These existing files differ from the registry's version: ${USE_MOBILE}.`)
  // This app has no manifest yet.
  expect(output).toContain(`Edited in this app, or installed before this was recorded: ${USE_MOBILE}.`)
  expect(await snapshot(app)).toEqual(before)
  await installed(app, "data-table", "--overwrite")
  expect(isOurs(app, USE_MOBILE)).toBe(true)
  expectComplete(app, "data-table")
})

it("our button comes with shadcn's primitives, replaces the template's unasked and an edited one only when told to", { concurrent: true }, async () => {
  const BUTTON = "src/components/ui/button.tsx"
  const app = await workingApp("npm", "button")
  // `shadcn init` wrote shadcn's own, and shadcn's dialog brings it again: ours has to be written last.
  expect(isOurs(app, BUTTON)).toBe(false)
  await installed(app, "dialog")
  expect(isOurs(app, BUTTON)).toBe(true)
  // shadcn alone, asked for ours beside primitives that bring theirs, in any order.
  await sh(app, "npx", "--yes", SHADCN, "add", "@personal-ui/button", "sidebar", "input-group", "-y", "--overwrite")
  expect(isOurs(app, BUTTON)).toBe(true)

  append(app, BUTTON, "// mine\n")
  const before = await snapshot(app)
  const { code, output } = await install(app, "confirm-dialog")
  expect(code, output).toBe(1)
  expect(output).toContain("Nothing was installed")
  expect(output).toContain(BUTTON)
  expect(await snapshot(app)).toEqual(before)
  await installed(app, "confirm-dialog", "--overwrite")
  expect(isOurs(app, BUTTON)).toBe(true)
  expectComplete(app, "confirm-dialog")
})

it.skipIf(windows)("a failed install in one app of a pnpm workspace keeps what another app got in the shared lockfile", { concurrent: true }, async () => {
  const root = path.join(inject("work"), "workspace")
  const [one, two] = ["one", "two"].map((name) => path.join(root, name))
  for (const app of [one, two]) {
    fs.cpSync(path.join(inject("work"), "pnpm", "new"), app, { recursive: true, filter: (file) => !["node_modules", ".git", "pnpm-lock.yaml", "pnpm-workspace.yaml"].includes(path.basename(file)) })
    write(app, "package.json", JSON.stringify({ ...json(app, "package.json"), name: path.basename(app) }, null, 2))
  }
  write(root, "package.json", JSON.stringify({ name: "workspace", private: true }))
  write(root, "pnpm-workspace.yaml", "packages:\n  - one\n  - two\nallowBuilds:\n  esbuild: true\n  msw: false\n")
  await sh(root, "pnpm", "install")
  const packageJson = read(one, "package.json")
  const blocked = "src/registry/components/key-value-list/index.ts"

  // The first fails after its package was added to the shared lockfile; the other one is asked for meanwhile, and again at the end.
  const failing = await startWith(one, "pnpm", { after: `hold; mkdir -p ${blocked}` }, "key-value-list", ...fromDoctored())
  await failing.reached()
  const early = await install(two, ...CHART)
  expect(early.code, early.output).toBe(1)
  expect(early.output).toContain("Another install is running")
  failing.go()
  for (;;) {
    const { code, output } = await install(two, ...CHART)
    if (code === 0) break
    expect(output).toContain("Another install is running")
  }
  const { code, output } = await failing.end
  expect(code, output).toBe(1)
  expect(output).toContain("The files this command changed are back as they were.")
  expect(read(one, "package.json")).toBe(packageJson)
  expectComplete(two, "data-chart")
  const lockfile = read(root, "pnpm-lock.yaml")
  expect(lockfile).toContain("recharts")
  expect(lockfile).not.toContain("nanoevents")

  // And one that fails when the other's work is already in the lockfile.
  const late = await install(one, "confirm-dialog", ...fromDoctored())
  expect(late.code, late.output).toBe(1)
  expect(read(root, "pnpm-lock.yaml")).toBe(lockfile)
  await sh(root, "pnpm", "install", "--frozen-lockfile")
  expectComplete(two, "data-chart")
})
