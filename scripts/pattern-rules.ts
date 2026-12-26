/** What a pattern (src/registry/patterns/<id>) must be. Used by the registry build, which fails on any problem found here. */
export const PATTERN_LISTS = ["useWhen", "considerInstead", "behavior", "flexible"] as const
export type PatternText = { id: string; title: string; summary: string } & Record<(typeof PATTERN_LISTS)[number], string[]>

export type PatternContext = {
  folder: string
  /** Ids of the registry items the example imports. */
  uses: string[]
  /** What the example exports. */
  exported: string[]
  /** Status of every registry item, by id. */
  statusOf: Map<string, string>
  /** Ids of items and primitives, which a pattern may not repeat. */
  taken: Set<string>
  storyIds: Set<string>
}

const isText = (value: unknown) => typeof value === "string" && value.trim() !== ""

export function patternProblems(pattern: Partial<PatternText>, { folder, uses, exported, statusOf, taken, storyIds }: PatternContext): string[] {
  const problems: string[] = []
  if (pattern.id !== folder) problems.push(`id "${pattern.id}" does not match its folder`)
  if (taken.has(folder)) problems.push("an item has the same id")
  if (!isText(pattern.title) || !isText(pattern.summary)) problems.push("needs a title and a summary")
  for (const key of PATTERN_LISTS) {
    const list = pattern[key]
    if (!Array.isArray(list) || !list.length || !list.every(isText)) problems.push(`"${key}" must be a list of sentences`)
  }
  if (!storyIds.has(`pattern-${folder}`)) problems.push(`no story("pattern-${folder}", ...) in src/catalog/stories`)
  if (exported.join() !== "Example") problems.push(`example.tsx must export only Example, not ${exported.join(", ") || "nothing"}: a reusable part belongs in src/registry/components`)
  for (const id of uses) {
    const status = statusOf.get(id)
    if (!status) problems.push(`uses "${id}", which does not exist`)
    else if (status !== "approved") problems.push(`uses "${id}", which is ${status}; a pattern may only use approved items`)
  }
  return problems
}
