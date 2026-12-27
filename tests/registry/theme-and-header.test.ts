import fs from "node:fs"
import { describe, expect, it } from "vitest"

type RegistryItem = { name: string; css?: Record<string, Record<string, unknown>>; cssVars?: Record<string, Record<string, string>> }
const registry = JSON.parse(fs.readFileSync("registry.json", "utf8")) as { items: RegistryItem[] }
const theme = registry.items.find((i) => i.name === "calm-theme")

describe("the Calm theme item", () => {
  it("writes the density rules as custom properties, so compact density applies in installed apps", () => {
    const css = theme?.css ?? {}
    // The layer holds color-scheme, a real property: tests/registry/distribution.test.ts.
    expect(Object.keys(css).sort()).toEqual(["@layer base", 'html[data-density="comfortable"]', 'html[data-density="compact"]'])
    for (const [selector, rules] of Object.entries(css).filter(([s]) => s !== "@layer base")) {
      // `css` is written to the stylesheet as is: a name without the dashes (`spacing`) is not a custom property.
      for (const name of Object.keys(rules)) expect(name, `${selector} ${name}`).toMatch(/^--/)
    }
    expect(css['html[data-density="compact"]']["--spacing"]).toBe("0.21875rem")
  })

  it("keeps cssVars names without dashes, which is what shadcn expects there", () => {
    for (const vars of Object.values(theme?.cssVars ?? {})) for (const name of Object.keys(vars)) expect(name).not.toMatch(/^--/)
  })
})

describe("site-header", () => {
  it("has its own height fallback, so it works without a layout that sets --header-height", () => {
    const source = fs.readFileSync("src/registry/components/site-header/site-header.tsx", "utf8")
    expect(source).not.toMatch(/h-\(--header-height\)/)
    expect(source).toMatch(/var\(--header-height,calc\(var\(--spacing\)\*12\)\)/)
  })
})
