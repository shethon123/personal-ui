import { asyncSearchDialogStories } from "./async-search-dialog"
import { changeReviewStories } from "./change-review"
import { composites } from "./composites"
import { patterns } from "./patterns"
import { primitives } from "./primitives"
import { rangeBarsStories } from "./range-bars"
import type { Story } from "./types"

/** Every previewable component by id. The registry build fails when a component or primitive has no story here. */
export const stories: Story[] = [...primitives, ...composites, ...rangeBarsStories, ...asyncSearchDialogStories, ...changeReviewStories, ...patterns]

const byId = new Map(stories.map((s) => [s.id, s]))
export const findStory = (id: string) => byId.get(id)
export type { Control, Story } from "./types"
