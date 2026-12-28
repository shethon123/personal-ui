/**
 * Everything the catalog offers, in an app made from the starter. Its packages come from pnpm's global store, where a package finds
 * only what it declares, so an item can fail its type check there and pass in the npm and pnpm apps of the other tests.
 */
import fs from "node:fs"
import path from "node:path"
import { beforeAll, describe, expect, it } from "vitest"

import { REPO, sh } from "./apps.ts"
import { example, newApp, ui, write } from "./suite.ts"

const { items } = JSON.parse(fs.readFileSync(path.join(REPO, "public/r/index.json"), "utf8")) as { items: { id: string; level: string }[] }
const components = items.filter((i) => i.level !== "primitive").map((i) => i.id)
/** `sonner` comes with app-providers, and the CLI refuses it by name. */
const primitives = items.filter((i) => i.level === "primitive" && i.id !== "sonner").map((i) => i.id)

describe("every item in an app made from the starter", () => {
  let app: string
  beforeAll(async () => {
    app = await newApp("starter", "every-item")
    // app-providers brings the toasts, which the starter does not have.
    await ui(app, "install", "app-providers", ...components, ...primitives, "--include-experimental")
    // One after the other: 60 processes at once are too much for a small machine.
    for (const id of components) write(app, `src/examples/${id}.tsx`, await example(app, id))
  })

  it("is really there", () => {
    const { items: recorded } = JSON.parse(fs.readFileSync(path.join(app, "personal-ui.manifest.json"), "utf8")) as { items: Record<string, unknown> }
    expect([...components, ...primitives].filter((id) => !recorded[id])).toEqual([])
    expect(components.length).toBeGreaterThan(60)
  })

  it("passes the type check, with every documented example", async () => {
    await sh(app, "pnpm", "run", "typecheck")
  })

  it("has no lint errors, and builds", async () => {
    await sh(app, "pnpm", "run", "lint")
    await sh(app, "pnpm", "run", "build")
  })
})
