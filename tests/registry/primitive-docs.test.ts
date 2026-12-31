import fs from "node:fs"
import ts from "typescript"
import { beforeAll, describe, expect, it } from "vitest"

import { formatInfo } from "../../scripts/ui.mjs"

// What `ui info` says about a primitive, and the change notes it passes on. public/r is what `npm run registry:build` wrote.
type Prop = { name: string; type: string; required: boolean; description: string }
type Entry = { id: string; api: Record<string, Prop[]>; changes?: { version: string; note: string }[]; version: string }
const read = (file: string) => fs.readFileSync(file, "utf8")
const index = JSON.parse(read("src/catalog/registry-index.generated.json")) as { primitives: Entry[]; items: (Entry & { changes?: unknown })[] }
const primitive = (id: string) => index.primitives.find((p) => p.id === id)!

/** Every variant value of every `cva` in a file. */
function variantKeys(file: string) {
  const found: { variant: string; value: string }[] = []
  const name = (node: ts.PropertyName) => (ts.isStringLiteral(node) || ts.isIdentifier(node) ? node.text : node.getText())
  const members = (node: ts.Expression | undefined) => (node && ts.isObjectLiteralExpression(node) ? node.properties.filter(ts.isPropertyAssignment) : [])
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && node.expression.getText() === "cva") {
      for (const variants of members(node.arguments[1]).filter((p) => name(p.name) === "variants"))
        for (const variant of members(variants.initializer)) for (const value of members(variant.initializer)) found.push({ variant: name(variant.name), value: name(value.name) })
    }
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile(file, read(file), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX))
  return found
}

describe("the documented props of primitives", () => {
  it("name every variant and size that a cva declares", () => {
    const missing: string[] = []
    let checked = 0
    for (const { id, api } of index.primitives) {
      const props = Object.values(api).flat()
      for (const { variant, value } of variantKeys(`src/components/ui/${id}.tsx`)) {
        checked++
        if (!props.some((p) => p.name === variant && p.type.includes(`"${value}"`))) missing.push(`${id}: ${variant}="${value}"`)
      }
    }
    expect(checked).toBeGreaterThan(30)
    expect(missing).toEqual([])
  })

  it("list the library's props that primitives.json has a note for", () => {
    const names = (id: string, component: string) => primitive(id).api[component].map((p) => p.name)
    expect(names("button", "Button")).toEqual(expect.arrayContaining(["variant", "size", "disabled", "focusableWhenDisabled", "render"]))
    expect(names("checkbox", "Checkbox")).toEqual(expect.arrayContaining(["checked", "indeterminate", "onCheckedChange"]))
  })

  it("claim no loading state for button, which has none", () => {
    const meta = JSON.parse(read("src/registry/primitives.json")) as Record<string, { states: string[] }>
    expect(meta.button.states).not.toContain("loading")
  })

  describe("as `ui info` prints them", () => {
    const docs = (id: string) => JSON.parse(read(`public/r/docs/${id}.json`)) as Parameters<typeof formatInfo>[0] & { changes?: unknown }
    beforeAll(() => expect(fs.existsSync("public/r/docs/button.json"), "run `npm run registry:build` first").toBe(true))

    it.each(["button", "checkbox", "dropdown-menu", "input-group", "toggle"])("%s fits in 1,200 characters", (id) => {
      const out = formatInfo(docs(id))
      expect(out.length).toBeLessThan(1200)
      expect(out).toContain("An app's copy may differ.")
    })

    it("carries the change notes, as the catalog index does", () => {
      for (const id of ["button", "checkbox", "command"]) {
        expect(primitive(id).changes?.[0].version, id).toMatch(/^\d{4}-\d{2}-\d{2}$/)
        expect(docs(id).changes, id).toEqual(primitive(id).changes)
      }
      for (const item of index.items.filter((i) => i.changes)) expect(docs(item.id).changes, item.id).toEqual(item.changes)
    })
  })
})
