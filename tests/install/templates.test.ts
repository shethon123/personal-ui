import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { sh } from "./apps.ts"
import { example, newApp, templates, ui, write } from "./suite.ts"

describe.each(["npm", "pnpm"] as const)("a template on its own in a new app made with %s", (manager) => {
  it.concurrent.each(templates)("%s installs, passes the type check and builds", async (id) => {
    const app = await newApp(manager, id)
    expect(await ui(app, "install", id)).toContain("Applied the Calm theme")
    write(app, "src/App.tsx", `${(await example(app, id)).trimEnd()}\n\nexport default Example\n`)
    await sh(app, manager, "run", "build")
    expect(fs.existsSync(path.join(app, "dist/index.html"))).toBe(true)
  })
})
