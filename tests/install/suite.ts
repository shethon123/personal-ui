/** What the install tests share: a prepared app per package manager, and the steps an agent takes in it. */
import fs from "node:fs"
import path from "node:path"
import { beforeAll, describe, expect, inject, it } from "vitest"

import { launch } from "../browser/browser.ts"
import { attempt, type Manager, REPO, serve, sh, SHADCN } from "./apps.ts"

const { items } = JSON.parse(fs.readFileSync(path.join(REPO, "public/r/index.json"), "utf8")) as { items: { id: string; level: string }[] }
const components = items.filter((i) => i.level !== "primitive").map((i) => i.id)
export const templates = items.filter((i) => i.level === "template").map((i) => i.id)
/** Issue 7 in docs/issues/install-reliability.md: apps still get shadcn's hook. Empty this list when they get ours. */
const KNOWN_LINT_ERRORS = ["src/hooks/use-mobile.ts"]

/** The app that setup.ts prepared. */
const readyApp = (manager: Manager) => path.join(inject("work"), manager, "new")
/** A copy of it with its own node_modules, so that a package an install forgot is really missing. */
export async function newApp(manager: Manager, name: string) {
  const app = path.join(inject("work"), manager, name)
  await fs.promises.cp(readyApp(manager), app, { recursive: true, verbatimSymlinks: true })
  return app
}
export function write(app: string, file: string, text: string) {
  fs.mkdirSync(path.dirname(path.join(app, file)), { recursive: true })
  fs.writeFileSync(path.join(app, file), text)
}
const css = (app: string) => fs.readFileSync(path.join(app, "src/index.css"), "utf8")
/** The app's own copy of the CLI, as an agent runs it. */
export const ui = (app: string, ...args: string[]) => sh(app, "node", "scripts/ui.mjs", ...args)
/** The example that `info` prints: what an agent starts from. */
export const example = async (app: string, id: string) => (JSON.parse(await ui(app, "info", id, "--json")) as { example: string }).example

/** The same tests for an npm and a pnpm app: npm.test.ts and pnpm.test.ts run them side by side. */
export function installTests(manager: Manager) {
  /** Type check and production build, by the app's own script. */
  const build = (app: string) => sh(app, manager, "run", "build")

  it("the installed CLI is the current one, and runs the shadcn version the registry is built with", () => {
    const cli = fs.readFileSync(path.join(readyApp(manager), "scripts/ui.mjs"), "utf8")
    expect(cli).toBe(fs.readFileSync(path.join(REPO, "scripts/ui.mjs"), "utf8"))
    expect(cli).toContain(`"${SHADCN}"`)
    expect(cli).not.toContain("shadcn@latest")
  })

  describe("every item in one app", () => {
    let app: string
    beforeAll(async () => {
      app = await newApp(manager, "every-item")
      // The template's own theme-provider.tsx is replaced: step 4 of the setup.
      await ui(app, "install", "app-providers", "--overwrite")
      await ui(app, "install", ...components, "--include-experimental")
      await Promise.all(components.map(async (id) => write(app, `src/examples/${id}.tsx`, await example(app, id))))
      write(app, "src/App.tsx", `export default function App() {\n  return <input type="date" aria-label="Native" />\n}\n`)
    })

    it("passes the type check and builds, with every documented example", async () => {
      await build(app)
    })

    it("has no lint errors in what was installed, but for the known ones", async () => {
      const { output } = await attempt(app, "npx", "eslint", "src/registry", "src/components", "src/hooks", "--format", "json")
      const results = JSON.parse(output.slice(output.indexOf("[{"))) as { filePath: string; errorCount: number }[]
      expect(results.length).toBeGreaterThan(components.length)
      expect(results.filter((r) => r.errorCount > 0).map((r) => path.relative(app, r.filePath).split(path.sep).join("/"))).toEqual(KNOWN_LINT_ERRORS)
    })

    it("changes nothing when it is installed again", async () => {
      const before = css(app)
      expect(await ui(app, "install", ...components, "--include-experimental")).toContain("No files changed")
      expect(css(app)).toBe(before)
    })

    it("shows native controls in the colours of the theme, light and dark", async () => {
      if (!fs.existsSync(path.join(app, "dist/index.html"))) await build(app)
      const [server, browser] = await Promise.all([serve(path.join(app, "dist")), launch()])
      try {
        const look = async (theme: string) => {
          const page = await browser.newPage()
          await page.addInitScript((t: string) => localStorage.setItem("theme", t), theme)
          await page.goto(server.url)
          return page.getByLabel("Native").evaluate((el: Element) => ({ scheme: getComputedStyle(el).colorScheme, text: getComputedStyle(document.body).color }))
        }
        const [light, dark] = [await look("light"), await look("dark")]
        expect([light.scheme, dark.scheme]).toEqual(["light", "dark"])
        expect(light.text).not.toBe(dark.text)
      } finally {
        await browser.close()
        server.close()
      }
    })
  })

  it("an app's own color-scheme stays as it was when an item is installed", async () => {
    const app = await newApp(manager, "own-scheme")
    write(app, "src/index.css", css(app).replace(/^:root \{/m, ":root {\n    color-scheme: only light;"))
    await ui(app, "install", "empty-state")
    const text = css(app)
    expect(text).toMatch(/^:root \{\s*color-scheme: only light;/m)
    // In a layer, so any rule of the app's own comes first, whatever its selector.
    expect(text.slice(text.indexOf("@layer base"))).toMatch(/:where\(\.dark\) \{\s*color-scheme: dark;/)
  })
}
