import fs from "node:fs"
import { describe, expect, it } from "vitest"

const index = JSON.parse(fs.readFileSync("src/catalog/registry-index.generated.json", "utf8")) as {
  items: { id: string; level: string; dependencies: { requires: string[] }; purpose: string; scenarios: string[]; states: string[] }[]
  primitives: { id: string; level: string; states: string[]; install: { command: string } }[]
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

  it("catalogues every shadcn primitive without copying its source", () => {
    const files = fs.readdirSync("src/components/ui").filter((f) => f.endsWith(".tsx")).map((f) => f.replace(".tsx", "")).sort()
    expect(index.primitives.map((p) => p.id).sort()).toEqual(files)
    expect(index.primitives.every((p) => p.level === "primitive" && p.states.length > 0)).toBe(true)
    const registry = JSON.parse(fs.readFileSync("registry.json", "utf8")) as { items: { name: string }[] }
    for (const p of index.primitives) expect(registry.items.map((i) => i.name), p.id).not.toContain(p.id)
  })

  it("ships our customized command primitive, with what it imports, to the items that use it", () => {
    type Item = { name: string; dependencies: string[]; registryDependencies: string[]; files: { path: string }[] }
    const { items } = JSON.parse(fs.readFileSync("registry.json", "utf8")) as { items: Item[] }
    for (const id of ["command-palette", "command-stage-01"]) {
      const item = items.find((i) => i.name === id)!
      expect(item.files.map((f) => f.path), id).toContain("src/components/ui/command.tsx")
      expect(item.registryDependencies, id).toEqual(expect.arrayContaining(["dialog", "input-group"]))
      expect(item.registryDependencies, id).not.toContain("command")
      expect(item.dependencies.some((d) => d.startsWith("cmdk@")), id).toBe(true)
    }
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
