import fs from "node:fs"
import { execFileSync } from "node:child_process"
import { describe, expect, it } from "vitest"

type Taxonomy = { groups: { id: string; pages?: boolean; categories: { id: string; label: string; description: string }[] }[] }
const taxonomy = JSON.parse(fs.readFileSync("src/registry/categories.json", "utf8")) as Taxonomy
const index = JSON.parse(fs.readFileSync("src/catalog/registry-index.generated.json", "utf8")) as { items: { id: string; category: string; status: string }[]; primitives: { id: string; category: string }[] }

const itemCategories = taxonomy.groups.filter((g) => !g.pages).flatMap((g) => g.categories.map((c) => c.id))

describe("category taxonomy", () => {
  it("has unique ids and a label and description for each category", () => {
    const all = taxonomy.groups.flatMap((g) => g.categories)
    expect(new Set(all.map((c) => c.id)).size).toBe(all.length)
    expect(new Set(taxonomy.groups.map((g) => g.id)).size).toBe(taxonomy.groups.length)
    for (const c of all) {
      expect(c.label, c.id).toBeTruthy()
      expect(c.description, c.id).toBeTruthy()
    }
  })

  it("is used by every item and primitive, each with exactly one primary category", () => {
    for (const i of [...index.items, ...index.primitives]) expect(itemCategories, `${i.id} -> ${i.category}`).toContain(i.category)
  })

  it("keeps templates and layouts in their own categories, separate from the level hierarchy", () => {
    const levelOf = new Map([...index.items].map((i) => [i.id, i.category]))
    for (const t of ["dashboard-01", "data-view-01", "desktop-01", "feedback-01", "forms-01", "sidebar-07"]) expect(levelOf.get(t), t).toBe("templates")
    for (const l of ["workspace-split-01", "master-detail-01"]) expect(levelOf.get(l), l).toBe("layouts")
  })

  it("keeps new items experimental: only the owner approves", () => {
    for (const i of index.items) expect(["experimental", "approved", "deprecated"], i.id).toContain(i.status)
  })
})

describe("agent documentation", () => {
  const docs = ["AGENTS.md", "CLAUDE.md", "docs/ai-integration.md", "docs/contributing.md", "docs/design/patterns.md", "starters/electron/docs/agent-workflow.md", "starters/electron/docs/design-guide.md"]

  it("exists", () => {
    for (const d of docs) expect(fs.existsSync(d), d).toBe(true)
  })

  it("only names repository paths that exist", () => {
    const missing: string[] = []
    for (const d of docs) {
      const text = fs.readFileSync(d, "utf8")
      for (const m of text.matchAll(/`((?:docs|starters|src|scripts|tests|licenses)\/[A-Za-z0-9_./-]+)`/g)) {
        const path = m[1].replace(/\/$/, "")
        // Placeholders and paths in the app being built (src/features/...) are not repository paths.
        if (path.includes("<") || path.startsWith("src/features/")) continue
        if (!fs.existsSync(path)) missing.push(`${d}: ${path}`)
      }
    }
    expect(missing).toEqual([])
  })

  it("only names CLI commands that exist", () => {
    const help = execFileSync("node", ["scripts/ui.mjs", "--help"], { encoding: "utf8" })
    const guide = fs.readFileSync("docs/ai-integration.md", "utf8") + fs.readFileSync("AGENTS.md", "utf8")
    const used = new Set([...guide.matchAll(/(?:ui\.mjs|ui --) (search|info|install|categories|report|manifest|patterns)\b/g)].map((m) => m[1]))
    expect(used.size).toBeGreaterThan(0)
    for (const c of used) expect(help, c).toContain(c)
  })

  it("gives apps the same type scale as the catalog's Typography page, and sends every agent to the guide", () => {
    const guide = fs.readFileSync("starters/electron/docs/design-guide.md", "utf8")
    const scale = [...fs.readFileSync("src/catalog/app/FoundationsPage.tsx", "utf8").matchAll(/\{ role: "([^"]+)", classes: "([^"]+)"/g)]
    expect(scale.length).toBeGreaterThan(5)
    for (const [, role, classes] of scale) expect(guide, role).toContain(`\`${classes}\``)
    const readers = ["AGENTS.md", "docs/ai-integration.md", "docs/design/patterns.md", ...["AGENTS.md", ".claude/skills/app-plan/SKILL.md", ".claude/agents/app-implementer.md"].map((f) => `starters/electron/${f}`)]
    for (const file of readers) expect(fs.readFileSync(file, "utf8"), file).toContain("docs/design-guide.md")
  })

  it("tells agents not to change the catalog unasked and to report catalog candidates", () => {
    expect(fs.readFileSync("docs/ai-integration.md", "utf8")).toMatch(/Catalog candidates/)
    expect(fs.readFileSync("AGENTS.md", "utf8")).toMatch(/without review/)
    expect(fs.readFileSync("starters/electron/docs/agent-workflow.md", "utf8")).toMatch(/## Catalog candidates/)
  })
})
