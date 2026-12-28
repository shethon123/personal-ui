/**
 * `npm run dev` right after a clone, or after new items came in: the registry does not exist yet, the server starts first, and no
 * file event tells Vite about the files that the build then writes. A Windows folder in a dev container is like that, and new
 * items came back as the catalog's page with status 200. Runs the real start script and the real build in a copy, which takes a
 * minute on such a folder; `tests/registry/registry-server.test.ts` checks the answers themselves in a second.
 */
import { spawn, type ChildProcess } from "node:child_process"
import fs from "node:fs"
import net from "node:net"
import os from "node:os"
import path from "node:path"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

const REPO = path.resolve(import.meta.dirname, "../..")
const names = (JSON.parse(fs.readFileSync(path.join(REPO, "registry.json"), "utf8")) as { items: { name: string }[] }).items.map((i) => i.name)

// The project's own configuration, without what only the pages need, and deaf to file events.
const CONFIG = `
import project from "./vite.config.ts"
export default {
  ...project,
  devtools: false,
  plugins: project.plugins.flat().filter((plugin) => plugin.name === "personal-ui:registry"),
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { ...project.server, watch: null },
}
`

const freePort = () =>
  new Promise<number>((resolve) => {
    const server = net.createServer().listen(0, "127.0.0.1", () => {
      const { port } = server.address() as net.AddressInfo
      server.close(() => resolve(port))
    })
  })

/** A copy of what the start and the build read, without a built registry. */
function copyCatalog() {
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), "personal-ui-dev-"))
  for (const name of ["src", "scripts", "licenses", "docs", "index.html", "package.json", "package-lock.json", "components.json", "vite.config.ts", "tsconfig.json", "tsconfig.app.json", "tsconfig.node.json", "registry.json"])
    fs.cpSync(path.join(REPO, name), path.join(copy, name), { recursive: true })
  fs.mkdirSync(path.join(copy, "public"))
  fs.copyFileSync(path.join(REPO, "public/favicon.svg"), path.join(copy, "public/favicon.svg"))
  fs.symlinkSync(path.join(REPO, "node_modules"), path.join(copy, "node_modules"), "junction")
  fs.writeFileSync(path.join(copy, "vite.test.config.ts"), CONFIG)
  return copy
}

async function start(copy: string) {
  const port = await freePort()
  const child = spawn(process.execPath, ["scripts/dev.mjs", "--config", "vite.test.config.ts", "--port", String(port), "--strictPort"], { cwd: copy, stdio: ["ignore", "pipe", "pipe"] })
  const log = { text: "" }
  child.stdout.on("data", (data) => (log.text += data))
  child.stderr.on("data", (data) => (log.text += data))
  try {
    await vi.waitFor(() => expect(log.text).toContain(String(port)), { timeout: 30_000, interval: 50 })
  } catch (error) {
    await stop(child)
    throw error
  }
  return { child, log, url: `http://127.0.0.1:${port}` }
}
const stop = async (child?: ChildProcess) => {
  if (!child || child.exitCode !== null) return
  const ended = new Promise((resolve) => child.once("exit", resolve))
  child.kill("SIGTERM")
  await ended
}

describe("the registry after a first start", () => {
  let copy: string
  let server: Awaited<ReturnType<typeof start>>
  beforeAll(async () => {
    copy = copyCatalog()
    server = await start(copy)
  }, 60_000)
  afterAll(async () => {
    await stop(server?.child)
    fs.rmSync(copy, { recursive: true, force: true })
  })

  it("serves every item, its documentation and the lists, also to requests from before they were built", async () => {
    expect(fs.existsSync(path.join(copy, "public/r")), "nothing is built yet").toBe(false)
    const files = ["index", "patterns", "registry", ...names, ...names.filter((n) => fs.existsSync(path.join(REPO, `src/registry/components/${n}`))).map((n) => `docs/${n}`)]
    const answers = await Promise.all(
      files.map(async (file) => {
        const response = await fetch(`${server.url}/r/${file}.json`)
        const text = await response.text()
        return response.status === 200 && response.headers.get("content-type") === "application/json" && text.startsWith("{") && JSON.parse(text) ? null : `${file}: ${response.status} ${text.slice(0, 60)}`
      }),
    )
    expect(answers.filter(Boolean), server.log.text).toEqual([])
    expect(server.log.text).toContain("[registry] up to date")
    expect(files.length).toBeGreaterThan(100)
  }, 120_000)

  it("says 404 for what is not there, and serves nothing from outside the registry", async () => {
    for (const file of ["/r/no-such-item.json", "/r/docs/no-such-item.json", "/r/..%2f..%2fpackage.json", "/r/docs%2f..%2findex.json", "/r/index.txt", "/r/"]) {
      const response = await fetch(server.url + file)
      expect([file, response.status]).toEqual([file, 404])
    }
  })

  it("serves an item that is built later, while the server runs", async () => {
    fs.writeFileSync(path.join(copy, "public/r/added-later.json"), '{"name":"added-later"}')
    expect(await (await fetch(`${server.url}/r/added-later.json`)).json()).toEqual({ name: "added-later" })
  })
})

describe("the registry when its build fails", () => {
  it("answers instead of waiting for ever, with the files of the last good build", async () => {
    const copy = copyCatalog()
    let server: Awaited<ReturnType<typeof start>> | undefined
    try {
      fs.mkdirSync(path.join(copy, "public/r"))
      fs.writeFileSync(path.join(copy, "public/r/old.json"), '{"name":"old"}')
      fs.writeFileSync(path.join(copy, "scripts/build-registry.ts"), 'console.log("broken on purpose")\nprocess.exit(1)\n')
      server = await start(copy)
      expect(await (await fetch(`${server.url}/r/old.json`)).json()).toEqual({ name: "old" })
      expect((await fetch(`${server.url}/r/button.json`)).status).toBe(404)
      expect(server.log.text).toContain("[registry] BUILD FAILED")
    } finally {
      await stop(server?.child)
      fs.rmSync(copy, { recursive: true, force: true })
    }
  }, 90_000)
})
