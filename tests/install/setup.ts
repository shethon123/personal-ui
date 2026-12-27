/**
 * Builds the registry as `npm run build` does and serves `public/r`, so the apps get what is really distributed. Beside that,
 * makes one new app per package manager by steps 1 to 3 of the setup in docs/ai-integration.md, and a copy of the Electron
 * starter with its packages; every test works in a copy of one.
 */
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import type { TestProject } from "vitest/node"

import { REPO, serve, sh, SHADCN } from "./apps.ts"

export default async function setup({ provide }: TestProject) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "personal-ui-install-"))
  const init = ["init", "-t", "vite", "-b", "base", "-p", "nova", "-n", "new", "--no-monorepo", "-y"]
  const starter = path.join(work, "starter", "new")
  try {
    for (const manager of ["npm", "pnpm"]) fs.mkdirSync(path.join(work, manager))
    // Without what a developer's own copy holds: pnpm notes where its packages are, so a copied node_modules would not do.
    fs.cpSync(path.join(REPO, "starters/electron"), starter, { recursive: true, filter: (file) => !["node_modules", "dist", "out"].includes(path.basename(file)) })
    await Promise.all([
      sh(REPO, "npm", "run", "registry:build"),
      sh(path.join(work, "npm"), "npx", "--yes", SHADCN, ...init),
      sh(path.join(work, "pnpm"), "pnpm", "dlx", SHADCN, ...init),
      sh(starter, "pnpm", "install"),
    ])
  } catch (error) {
    fs.rmSync(work, { recursive: true, force: true })
    throw error
  }
  const server = await serve(path.join(REPO, "public"))
  const registryUrl = `${server.url}/r/{name}.json`
  const end = () => {
    server.close()
    fs.rmSync(work, { recursive: true, force: true })
  }
  const pointToServer = (app: string) => {
    const file = path.join(app, "components.json")
    const config = JSON.parse(fs.readFileSync(file, "utf8"))
    fs.writeFileSync(file, `${JSON.stringify({ ...config, registries: { "@personal-ui": registryUrl } }, null, 2)}\n`)
  }
  try {
    pointToServer(starter)
    await Promise.all(["npm", "pnpm"].map(async (manager) => {
      const app = path.join(work, manager, "new")
      pointToServer(app)
      await sh(app, "npx", "--yes", SHADCN, "add", "@personal-ui/ui-cli", "-y")
    }))
  } catch (error) {
    end()
    throw error
  }
  provide("work", work)
  return end
}
