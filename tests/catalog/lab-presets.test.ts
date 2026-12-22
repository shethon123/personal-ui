import { describe, expect, it } from "vitest"

import { change, fromPreset, isEdited } from "../../src/catalog/lab/preset-state.ts"

const rail = { id: "rail", label: "Icon rail", props: { navigation: "rail", contentWidth: "full", sectionPanel: false } }
const railSections = { id: "rail-sections", label: "Icon rail + sections", props: { navigation: "rail", contentWidth: "full", sectionPanel: true } }
const presets = [rail, railSections]

describe("layout lab presets", () => {
  it("starts unedited on the preset's own properties", () => {
    const state = fromPreset(rail)
    expect(state).toEqual({ presetId: "rail", props: rail.props })
    expect(isEdited(state, presets)).toBe(false)
  })

  it("becomes the other preset when a change makes it identical", () => {
    const state = change(fromPreset(rail), "sectionPanel", true, presets)
    expect(state.presetId).toBe("rail-sections")
    expect(isEdited(state, presets)).toBe(false)
  })

  it("keeps the starting preset, as edited, when nothing matches", () => {
    const state = change(fromPreset(rail), "contentWidth", "reading", presets)
    expect(state.presetId).toBe("rail")
    expect(isEdited(state, presets)).toBe(true)
  })

  it("is unedited again once the change is undone", () => {
    const edited = change(fromPreset(rail), "contentWidth", "reading", presets)
    expect(isEdited(change(edited, "contentWidth", "full", presets), presets)).toBe(false)
  })

  it("does not alter the preset itself", () => {
    change(fromPreset(rail), "contentWidth", "reading", presets)
    expect(rail.props.contentWidth).toBe("full")
  })
})
