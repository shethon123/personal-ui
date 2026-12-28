/**
 * Items in an app made from the starter. Its packages come from pnpm's global store, where a package finds only what it declares:
 * `cmdk` does not declare React's types, so a callback given to it has no types there, while npm and plain pnpm apps have them.
 * Not every item is here, because `create-combobox` still fails (C5 in docs/issues/component-improvements.md).
 */
import { expect, it } from "vitest"

import { sh } from "./apps.ts"
import { example, newApp, ui, write } from "./suite.ts"

const ITEMS = ["range-bars", "async-search-dialog"]

it("range-bars and async-search-dialog pass the starter's type check and lint, with their examples", async () => {
  const app = await newApp("starter", "new-items")
  expect(await ui(app, "install", ...ITEMS, "--include-experimental")).toContain("Installed range-bars, async-search-dialog")
  for (const id of ITEMS) write(app, `src/examples/${id}.tsx`, await example(app, id))
  await Promise.all([sh(app, "pnpm", "run", "typecheck"), sh(app, "pnpm", "run", "lint")])
})
