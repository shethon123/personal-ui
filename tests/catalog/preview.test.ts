import { describe, expect, it } from "vitest"

import { parsePreviewHash, previewHref } from "../../src/catalog/preview/params"
import { controlFor, deriveControls } from "../../src/catalog/stories/derive-controls"

describe("preview params", () => {
  it("round-trips state, theme, density and props through the hash", () => {
    const params = { id: "data-table", state: "loading", theme: "dark" as const, density: "compact" as const, props: { selectable: true, label: "a&b" } }
    expect(parsePreviewHash(previewHref(params))).toEqual(params)
  })
  it("ignores anything that is not a preview route and survives malformed props", () => {
    expect(parsePreviewHash("#/catalog")).toBeNull()
    expect(parsePreviewHash("#preview/button?p=%7Bnot-json")).toMatchObject({ id: "button", state: "default", props: {} })
    expect(parsePreviewHash('#preview/button?p=[1,2]')?.props).toEqual({})
    expect(parsePreviewHash("#preview/button?theme=neon")?.theme).toBeUndefined()
  })
})

describe("derived controls", () => {
  const prop = (type: string, name = "p") => ({ name, type, required: false, description: "" })
  it("maps simple prop types to controls and skips props that need real data", () => {
    expect(controlFor(prop("boolean | undefined"))).toMatchObject({ kind: "boolean" })
    expect(controlFor(prop("string | undefined"))).toMatchObject({ kind: "text" })
    expect(controlFor(prop("number | undefined"))).toMatchObject({ kind: "number" })
    expect(controlFor(prop('"left" | "right" | undefined'))).toMatchObject({ kind: "select", options: ["left", "right"] })
    for (const t of ["React.ReactNode", "(open: boolean) => void", "Row[]", "Record<string, string>", "string | number"]) expect(controlFor(prop(t)), t).toBeNull()
    expect(deriveControls([prop("boolean", "a"), prop("Row[]", "b")]).map((c) => c.name)).toEqual(["a"])
    expect(deriveControls(undefined)).toEqual([])
  })
})
