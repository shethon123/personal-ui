// @ts-nocheck -- dev-only script; it drives a browser and evaluates code inside the page, so it is not type-checked.
/**
 * Visual QA sweep: opens the preview of every component, primitive, layout (every declared state) and pattern in light and
 * dark, comfortable and compact, at a wide and a narrow width, and fails on console errors or horizontal overflow.
 *
 *   npm run dev            (in another terminal)
 *   npm run qa:previews    [-- --url http://localhost:5173] [--only <id>]
 *
 * Needs a Chromium that playwright-core can launch; it borrows playwright-core from starters/electron/node_modules.
 * It does not judge looks: review screenshots in the catalog for that. It catches crashes, console errors and layouts
 * that overflow the viewport.
 */
import fs from "node:fs"
import { createRequire } from "node:module"

const args = process.argv.slice(2)
const flag = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)
const base = flag("--url", "http://localhost:5173")
const only = flag("--only", null)

const require = createRequire(new URL("../starters/electron/package.json", import.meta.url))
const { chromium } = require("playwright-core")

const index = JSON.parse(fs.readFileSync(new URL("../src/catalog/registry-index.generated.json", import.meta.url), "utf8"))
const items = [...index.items.filter((i) => i.level !== "template"), ...index.primitives, ...index.patterns.map((p) => ({ id: `pattern-${p.id}`, states: ["default"] }))].filter((i) => !only || i.id === only)

const passes = [
  { width: 1100, theme: "light", density: "comfortable", states: false },
  { width: 360, theme: "dark", density: "compact", states: true },
]

const browser = await chromium.launch()
const findings = []
let pages = 0
for (const pass of passes) {
  const page = await (await browser.newContext({ viewport: { width: pass.width, height: 800 } })).newPage()
  let errors = []
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()))
  page.on("pageerror", (e) => errors.push(String(e)))
  for (const item of items) {
    for (const state of pass.states ? item.states : ["default"]) {
      errors = []
      await page.goto(`${base}/#preview/${item.id}?state=${state}&theme=${pass.theme}&density=${pass.density}`)
      await page.waitForTimeout(350)
      const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }))
      pages++
      if (errors.length) findings.push(`${item.id} [${state}, ${pass.theme}, ${pass.density}, ${pass.width}px]: console error: ${errors[0]}`)
      if (sw > cw + 1) findings.push(`${item.id} [${state}, ${pass.theme}, ${pass.density}, ${pass.width}px]: overflows horizontally (${sw}px in ${cw}px)`)
    }
  }
}
await browser.close()
console.log(`${pages} previews checked across ${items.length} items; ${findings.length} finding(s)`)
for (const f of findings) console.log(`  ${f}`)
process.exit(findings.length ? 1 : 0)
