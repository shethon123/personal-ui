import { composites } from "./composites"
import { patterns } from "./patterns"
import { primitives } from "./primitives"
import type { Story } from "./types"

/** Every previewable component by id. The registry build fails when a component or primitive has no story here. */
export const stories: Story[] = [...primitives, ...composites, ...patterns]

const byId = new Map(stories.map((s) => [s.id, s]))
export const findStory = (id: string) => byId.get(id)
export type { Control, Story } from "./types"
