import type { ReactNode } from "react"

/** One editable property in the catalog's Properties panel. */
export type Control =
  | { name: string; kind: "boolean"; label?: string }
  | { name: string; kind: "text"; label?: string }
  | { name: string; kind: "number"; label?: string; min?: number; max?: number; step?: number }
  | { name: string; kind: "select"; label?: string; options: string[] }

/** Story props are edited at runtime in the Properties panel, so they are untyped here; each story casts what it uses. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Props = Record<string, any>

export type StoryContext = {
  /** One of the component's `states` from its metadata; "default" when none is chosen. */
  state: string
}

/**
 * How the catalog previews one component. Stories are plain data plus a render function, kept next to the catalog
 * (never inside a registry item, so installs stay free of demo code).
 *
 * Controls: a story either lists them or, for registry components, omits `controls` and the catalog derives them from
 * the component's typed props (booleans, strings, numbers and string-literal unions). Props that need real data
 * (arrays, callbacks, nodes) come from `base`.
 */
export type Story = {
  id: string
  /** Props the preview starts from. */
  base?: Props
  controls?: Control[]
  /** Export whose props the derived controls come from, when the item has several. */
  main?: string
  /** Props merged over the controls when a state is chosen. A state without an entry is handled inside `render`. */
  states?: Record<string, Props>
  /**
   * "fill" gives shells a fixed-height area; "padded" (default) centres small components with padding. "window" leaves the
   * whole frame to a complete screen that uses `h-svh`; whoever embeds the preview decides its height.
   */
  frame?: "padded" | "fill" | "window"
  /** States that need room (open dialogs and menus) get the fixed-height frame even when `frame` is "padded". */
  fillStates?: string[]
  render: (props: Props, ctx: StoryContext) => ReactNode
}

/** Identity helper so a list of stories reads as data. */
export function story(id: string, def: Omit<Story, "id">): Story {
  return { id, ...def }
}
