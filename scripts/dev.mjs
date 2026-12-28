/**
 * `npm run dev`: start Vite at once and rebuild the registry beside it.
 *
 * The registry build takes over a minute on a slow disk (a Windows folder mounted in a dev container). Run first, it keeps
 * port 5173 closed for all that time and the server looks broken. Vite only needs the committed index to start. Requests for
 * `/r/*.json` wait until the build has ended (`registry-server.ts`), so an install that comes too early gets no old or missing files.
 * Arguments go to Vite: `npm run dev -- --port 5174`.
 */
import { spawn } from "node:child_process"
import path from "node:path"

const ROOT = path.resolve(import.meta.dirname, "..")
const bin = (/** @type {string} */ file) => path.join(ROOT, "node_modules", file)

const vite = spawn(process.execPath, [bin("vite/bin/vite.js"), ...process.argv.slice(2)], {
  cwd: ROOT,
  env: { ...process.env, PERSONAL_UI_REGISTRY_BUILDING: "1" },
  stdio: ["inherit", "inherit", "inherit", "ipc"],
})
/** @type {import("node:child_process").ChildProcess | undefined} */
let building
let stopping = false

/**
 * Runs one build step quietly; its output is shown only if it fails.
 * @param {string[]} args
 * @returns {Promise<{ ok: boolean, output: string }>}
 */
function step(args) {
  return new Promise((resolve) => {
    let output = ""
    const child = spawn(process.execPath, args, { cwd: ROOT, stdio: ["ignore", "pipe", "pipe"] })
    building = child
    child.stdout.on("data", (data) => (output += data))
    child.stderr.on("data", (data) => (output += data))
    child.on("error", (error) => resolve({ ok: false, output: String(error) }))
    child.on("close", (code) => resolve({ ok: code === 0, output }))
  })
}

/** @param {NodeJS.Signals} signal */
function stop(signal) {
  stopping = true
  building?.kill(signal)
  vite.kill(signal)
}
for (const signal of /** @type {const} */ (["SIGINT", "SIGTERM", "SIGHUP"])) process.on(signal, () => stop(signal))

vite.on("error", (error) => {
  console.error(error)
  stop("SIGTERM")
  process.exitCode = 1
})
vite.on("exit", (code) => {
  stopping = true
  building?.kill()
  process.exitCode = code ?? 0
})

// The same two steps as `npm run registry:build`.
for (const args of [["scripts/build-registry.ts", "--check"], [bin("shadcn/dist/index.js"), "build"]]) {
  if (stopping) break
  const { ok, output } = await step(args)
  if (stopping) break
  if (!ok) {
    console.error(`\n${output}\n[registry] BUILD FAILED. The catalog is still served, but its index and /r/*.json may be out of date.\n`)
    break
  }
  if (args.includes("build")) console.log("[registry] up to date")
}
// Also after a failure: the files of the last good build are then all there is.
if (vite.connected) vite.send("registry build ended")
