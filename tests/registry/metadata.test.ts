import fs from "node:fs"
import { describe, expect, it } from "vitest"

const index = JSON.parse(fs.readFileSync("src/catalog/registry-index.generated.json", "utf8")) as {
  items: { id: string; level: string; dependencies: { requires: string[] }; purpose: string; scenarios: string[]; states: string[] }[]
  primitives: { id: string; level: string; states: string[]; customized: boolean; dependencies: { ships: string[] }; files: { path: string }[]; install: { names: string[]; command: string } }[]
  levels: { level: string; count: number }[]
}

describe("component metadata", () => {
  it("gives every item a level, purpose, scenarios and states", () => {
    for (const item of index.items) {
      expect(["composite", "layout", "template"], item.id).toContain(item.level)
      expect(item.purpose, item.id).toBeTruthy()
      expect(item.scenarios.length, item.id).toBeGreaterThan(0)
      expect(item.states.length, item.id).toBeGreaterThan(0)
    }
  })

  it("catalogues every shadcn primitive, and delivers only those we changed", () => {
    const files = fs.readdirSync("src/components/ui").filter((f) => f.endsWith(".tsx")).map((f) => f.replace(".tsx", "")).sort()
    expect(index.primitives.map((p) => p.id).sort()).toEqual(files)
    expect(index.primitives.every((p) => p.level === "primitive" && p.states.length > 0)).toBe(true)
    const registry = JSON.parse(fs.readFileSync("registry.json", "utf8")) as { items: { name: string }[] }
    const delivered = index.primitives.filter((p) => registry.items.some((i) => i.name === p.id)).map((p) => p.id)
    expect(delivered).toEqual(["button", "checkbox", "command", "input", "input-group", "radio-group", "scroll-area", "select", "slider", "switch", "tabs", "textarea", "toggle"])
    // Our sonner needs our theme provider, so app-providers delivers it.
    expect(index.primitives.filter((p) => p.customized).map((p) => p.id)).toEqual([...delivered, "sonner"].sort())
  })

  it("says what to give shadcn for a primitive, and which files of ours come with it", () => {
    const primitive = (id: string) => index.primitives.find((p) => p.id === id)!
    const names = { badge: ["badge"], tabs: ["@personal-ui/tabs"], sidebar: ["sidebar", "@personal-ui/button", "@personal-ui/input", "@personal-ui/use-mobile"], "toggle-group": ["toggle-group", "@personal-ui/toggle"], button: ["@personal-ui/button"], checkbox: ["@personal-ui/checkbox"], sonner: ["@personal-ui/app-providers"] }
    for (const [id, expected] of Object.entries(names)) {
      expect(primitive(id).install.names, id).toEqual(expected)
      expect(primitive(id).install.command, id).toMatch(new RegExp(`^npx shadcn@\\S+ add ${expected.join(" ")}$`))
    }
    expect(primitive("sidebar").dependencies.ships).toEqual(["src/components/ui/button.tsx", "src/components/ui/input.tsx", "src/hooks/use-mobile.ts"])
    expect(primitive("sidebar").files.map((f) => f.path)).toEqual(["src/components/ui/sidebar.tsx", "src/components/ui/button.tsx", "src/components/ui/input.tsx", "src/hooks/use-mobile.ts"])
  })

  it("reports a count per level", () => {
    expect(index.levels.map((l) => l.level)).toEqual(["primitive", "composite", "layout", "template"])
  })

  it("keeps templates independent of each other: they compose components, not other templates", () => {
    const level = new Map(index.items.map((i) => [i.id, i.level]))
    for (const item of index.items.filter((i) => i.level === "template")) {
      for (const dep of item.dependencies.requires) expect(level.get(dep), `${item.id} requires ${dep}`).not.toBe("template")
    }
  })
})
