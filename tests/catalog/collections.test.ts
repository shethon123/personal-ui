import { describe, expect, it } from "vitest"

import index from "../../src/catalog/registry-index.generated.json"
import { buildCollection as cliBuild, checkCollection as cliCheck } from "../../scripts/ui.mjs"
import { buildCollection, checkCollection, installCommand, installFootprint, type CatalogEntry } from "../../src/catalog/collections/manifest"
import * as model from "../../src/catalog/collections/model"

const catalog = [...index.items, ...index.primitives] as unknown as CatalogEntry[]
const ids = ["data-table", "filter-bar", "empty-state", "button"]

describe("collection manifest", () => {
  it("is identical to what `ui manifest create` writes, so either can be read by the other", () => {
    const mine = buildCollection(catalog, ids.map((id) => ({ id, config: {} })), "csv-explorer")
    const cli = cliBuild({ items: catalog } as never, ids, { name: "csv-explorer" })
    expect(mine).toEqual(cli)
  })

  it("carries per-component configuration through", () => {
    const c = buildCollection(catalog, [{ id: "button", config: { props: { variant: "outline" } } }], "x")
    expect(c.items[0].config).toEqual({ props: { variant: "outline" } })
    expect(cliCheck({ items: catalog } as never, c).errors).toEqual([])
  })

  it("drops unknown ids and duplicates, and names an unnamed collection", () => {
    const c = buildCollection(catalog, [{ id: "button", config: {} }, { id: "button", config: {} }, { id: "nope", config: {} }], "  ")
    expect(c.items.map((i) => i.id)).toEqual(["button"])
    expect(c.name).toBe("collection")
  })

  it("validates the same way as the CLI", () => {
    const bad = { schema: "personal-ui/collection@1", items: [{ id: "nope" }, { id: "button", version: "0.0.1" }, { id: "button" }] }
    const mine = checkCollection(catalog, bad)
    expect(mine).toEqual(cliCheck({ items: catalog } as never, bad))
    expect(mine.errors).toContain("nope is not in the registry")
    expect(checkCollection(catalog, { items: [] }).errors[0]).toContain("schema must be")
    expect(checkCollection(catalog, { schema: "personal-ui/collection@1" }).errors).toContain("items must be a list")
  })

  it("lists what installing pulls in, and asks for the experimental flag only when needed", () => {
    const f = installFootprint(catalog, ["data-table"])
    expect(f.alsoInstalls).toEqual(["menu-actions"])
    expect(f.primitives).toContain("button")
    const approvedOnly = buildCollection(catalog, [{ id: "button", config: {} }], "a")
    expect(installCommand(catalog, approvedOnly)).toBe("node scripts/ui.mjs install --manifest personal-ui.collection.json")
    // Made experimental here, so approving items does not break the test.
    const mixed = catalog.map((i) => (i.id === "metric-comparison" ? { ...i, status: "experimental" } : i)) as CatalogEntry[]
    const withExperimental = buildCollection(mixed, [{ id: "metric-comparison", config: {} }], "a")
    expect(installCommand(mixed, withExperimental, "c.json")).toBe("node scripts/ui.mjs install --manifest c.json --include-experimental")
  })
})

describe("collections model", () => {
  const start = model.EMPTY
  it("toggles, updates configuration instead of duplicating, and removes", () => {
    let s = model.addItem(start, "button")
    s = model.addItem(s, "button", { props: { size: "lg" } })
    expect(s.selection).toEqual([{ id: "button", config: { props: { size: "lg" } } }])
    s = model.toggleItem(s, "input")
    expect(model.isSelected(s, "input")).toBe(true)
    s = model.toggleItem(s, "button")
    expect(s.selection.map((i) => i.id)).toEqual(["input"])
    expect(model.clearSelection(s).selection).toEqual([])
  })

  it("saves, replaces by name, loads and deletes", () => {
    let s = model.addItem(model.addItem(start, "button"), "input")
    s = model.saveCollection(s, "Forms kit", "2026-12-20T00:00:00Z")
    expect(s.saved).toHaveLength(1)
    s = model.saveCollection(model.removeItem(s, "input"), "forms kit", "2026-12-21T00:00:00Z")
    expect(s.saved).toHaveLength(1)
    expect(s.saved[0].items.map((i) => i.id)).toEqual(["button"])
    const loaded = model.loadCollection(model.clearSelection(s), s.saved[0].id)
    expect(loaded.selection.map((i) => i.id)).toEqual(["button"])
    expect(model.deleteCollection(s, s.saved[0].id).saved).toEqual([])
  })

  it("survives corrupt or outdated stored data", () => {
    const known = new Set(["button"])
    expect(model.sanitize("garbage", known)).toEqual(model.EMPTY)
    expect(model.sanitize(null, known)).toEqual(model.EMPTY)
    const s = model.sanitize({ selection: [{ id: "button", config: [] }, { id: "removed-item" }, 7], saved: [{ id: "a", name: "n", items: [{ id: "button" }, { id: "gone" }] }, { name: "no id" }] }, known)
    expect(s.selection).toEqual([{ id: "button", config: {} }])
    expect(s.saved).toEqual([{ id: "a", name: "n", items: [{ id: "button", config: {} }], savedAt: "" }])
  })
})
