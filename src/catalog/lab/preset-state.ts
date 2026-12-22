import type { Props } from "@/catalog/stories/types"
import type { LabPreset } from "./concepts"

/** What is being previewed: the preset it started from, and the properties as they are now. */
export type PresetState = { presetId: string; props: Props }

export const fromPreset = (preset: LabPreset): PresetState => ({ presetId: preset.id, props: preset.props })

const same = (a: Props, b: Props) => Object.keys({ ...a, ...b }).every((k) => a[k] === b[k])

/**
 * Change one property and keep the preset name true: when the result is exactly another preset (turning on the section
 * panel for "Icon rail"), that preset becomes the current one; otherwise the starting preset stays, as edited.
 */
export function change(state: PresetState, name: string, value: unknown, presets: LabPreset[]): PresetState {
  const props = { ...state.props, [name]: value }
  const match = presets.find((p) => same(p.props, props))
  return { presetId: match?.id ?? state.presetId, props }
}

export const isEdited = (state: PresetState, presets: LabPreset[]) => !presets.some((p) => p.id === state.presetId && same(p.props, state.props))
