/** How the dev server answers for `/r/*.json`. The real start, with a registry still to be built: tests/install/dev-server.test.ts. */
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { createServer, type ViteDevServer } from "vite"
import { afterAll, beforeAll, expect, it } from "vitest"

import { registryServer } from "../../scripts/registry-server.ts"
import config from "../../vite.config.ts"

let root: string
let server: ViteDevServer
let url: string
beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "personal-ui-registry-"))
  fs.mkdirSync(path.join(root, "public/r/docs"), { recursive: true })
  fs.writeFileSync(path.join(root, "index.html"), "<p>The catalog</p>")
  fs.writeFileSync(path.join(root, "secret.json"), "{}")
  // Without a watcher, as in a Windows folder that sends no file events.
  server = await createServer({ root, configFile: false, logLevel: "silent", plugins: [registryServer()], server: { port: 0, host: "127.0.0.1", watch: null } })
  await server.listen()
  url = `http://127.0.0.1:${(server.httpServer!.address() as { port: number }).port}`
})
afterAll(async () => {
  await server?.close()
  fs.rmSync(root, { recursive: true, force: true })
})

it("serves a file that was built after the start, and its newer content", async () => {
  expect((await fetch(`${url}/r/late.json`)).status).toBe(404)
  for (const name of ["one", "two"]) {
    fs.writeFileSync(path.join(root, "public/r/late.json"), JSON.stringify({ name }))
    const response = await fetch(`${url}/r/late.json`)
    expect(response.headers.get("content-type")).toBe("application/json")
    expect(await response.json()).toEqual({ name })
  }
  fs.writeFileSync(path.join(root, "public/r/docs/late.json"), "{}")
  expect((await fetch(`${url}/r/docs/late.json`)).status).toBe(200)
})

it("never answers for the registry with a page, and reads nothing outside it", async () => {
  for (const address of ["/r/", "/r/no-such-item.json", "/r/docs/no-such-item.json", "/r/index.txt", "/r/..%2f..%2fsecret.json"]) {
    expect([address, (await fetch(url + address)).status]).toEqual([address, 404])
  }
  expect(await (await fetch(url)).text()).toContain("The catalog")
})

it("is part of the catalog's own configuration", () => {
  expect((config.plugins ?? []).flat().map((plugin) => plugin && "name" in plugin && plugin.name)).toContain("personal-ui:registry")
})
