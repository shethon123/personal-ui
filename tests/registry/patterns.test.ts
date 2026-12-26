import fs from "node:fs"
import { describe, expect, it } from "vitest"

import { patternProblems } from "../../scripts/pattern-rules.ts"
import { formatPattern, formatPatterns } from "../../scripts/ui.mjs"

type Pattern = Parameters<typeof formatPattern>[0]
const index = JSON.parse(fs.readFileSync("src/catalog/registry-index.generated.json", "utf8")) as { patterns: Pattern[]; items: { id: string; level: string; status: string }[]; primitives: { id: string }[] }
const registry = JSON.parse(fs.readFileSync("registry.json", "utf8")) as { items: { name: string; files?: { path: string }[] }[] }
const read = (file: string) => fs.readFileSync(file, "utf8")
const flat = (file: string) => read(file).replace(/\s+/g, " ")

describe("patterns are recipes", () => {
  it("has the two approved ones", () => {
    expect(index.patterns.map((p) => p.id)).toEqual(["master-detail", "task-focused"])
  })

  it("makes them only of approved items, read from the example", () => {
    const status = new Map(index.items.map((i) => [i.id, i.status]))
    for (const p of index.patterns) {
      expect(p.uses.items.length, p.id).toBeGreaterThan(0)
      for (const id of p.uses.items) expect(status.get(id), `${p.id} uses ${id}`).toBe("approved")
      for (const id of p.uses.items) expect(p.example, `${p.id} imports ${id}`).toContain(`/${id}/`)
    }
  })

  it("never offers them for install or in search", () => {
    const names = registry.items.map((i) => i.name)
    const files = registry.items.flatMap((i) => i.files ?? []).map((f) => f.path)
    for (const p of index.patterns) {
      expect(names, p.id).not.toContain(p.id)
      expect([...index.items, ...index.primitives].map((i) => i.id), p.id).not.toContain(p.id)
    }
    expect(files.filter((f) => f.includes("/patterns/"))).toEqual([])
  })

  it("is not something an item depends on", () => {
    for (const file of registry.items.flatMap((i) => i.files ?? []).map((f) => f.path)) expect(read(file), file).not.toContain("@/registry/patterns")
  })
})

describe("patterns leave room for different apps", () => {
  it("says what is free to change, not only what to keep, and names alternatives", () => {
    for (const p of index.patterns) {
      expect(p.flexible.length, p.id).toBeGreaterThanOrEqual(p.behavior.length - 1)
      expect(p.considerInstead.length, p.id).toBeGreaterThan(1)
      expect(p.flexible.join(" "), p.id).toMatch(/navigation|sidebar/i)
    }
  })

  it("keeps layout out of the behavior every app shares", () => {
    for (const p of index.patterns) expect(p.behavior.join(" "), p.id).not.toMatch(/sidebar|dashboard|card|column|header|app-frame/i)
  })

  it("says so wherever an agent chooses one", () => {
    for (const text of [formatPatterns(index.patterns), ...index.patterns.map((p) => formatPattern(p))]) {
      expect(text).toMatch(/starting points, not templates/)
      expect(text).toMatch(/design your own layout/)
    }
    const planning = ["AGENTS.md", "docs/ai-integration.md", "docs/design/patterns.md", "starters/electron/AGENTS.md", "starters/electron/.claude/skills/app-plan/SKILL.md"]
    for (const file of planning) {
      expect(flat(file), file).toMatch(/starting points?/i)
      expect(flat(file), file).toMatch(/own layout|custom layout/i)
      expect(flat(file), `${file}: a pattern is never required`).not.toMatch(/(must|always) (use|follow|choose) (a|one of the) patterns?/i)
    }
  })

  it("puts the pattern before the layout and the components when planning", () => {
    const plan = flat("starters/electron/.claude/skills/app-plan/SKILL.md")
    expect(plan.indexOf("ui.mjs patterns")).toBeGreaterThan(0)
    expect(plan.indexOf("ui.mjs patterns")).toBeLessThan(plan.indexOf("--level layout"))
  })
})

describe("the registry build", () => {
  const good = { id: "sample", title: "Sample", summary: "A sample.", useWhen: ["x"], considerInstead: ["x"], behavior: ["x"], flexible: ["x"] }
  const context = { folder: "sample", uses: ["ready"], exported: ["Example"], statusOf: new Map([["ready", "approved"], ["draft", "experimental"]]), taken: new Set(["ready", "draft", "button"]), storyIds: new Set(["pattern-sample"]) }

  it("accepts a complete pattern", () => {
    expect(patternProblems(good, context)).toEqual([])
  })

  it("refuses one that is incomplete, unpreviewed, adds a component or uses something unapproved", () => {
    const only = (pattern: object, over: object) => patternProblems({ ...good, ...pattern }, { ...context, ...over })
    expect(only({ id: "other" }, {})).toEqual(['id "other" does not match its folder'])
    expect(only({ summary: " " }, {})).toEqual(["needs a title and a summary"])
    expect(only({ flexible: [] }, {})).toEqual(['"flexible" must be a list of sentences'])
    expect(only({}, { taken: new Set(["sample"]) })).toEqual(["an item has the same id"])
    expect(only({}, { storyIds: new Set() })[0]).toContain('no story("pattern-sample"')
    expect(only({}, { exported: ["Example", "Part"] })[0]).toContain("must export only Example")
    expect(only({}, { uses: ["draft"] })[0]).toContain("experimental")
    expect(only({}, { uses: ["gone"] })[0]).toContain("does not exist")
  })
})
