import type { SelectedItem } from "./manifest"

/** What the catalog remembers: the working selection, and named collections saved from it. */
export type SavedCollection = { id: string; name: string; items: SelectedItem[]; savedAt: string }
export type CollectionsState = { selection: SelectedItem[]; saved: SavedCollection[] }

export const EMPTY: CollectionsState = { selection: [], saved: [] }

export const isSelected = (s: CollectionsState, id: string) => s.selection.some((i) => i.id === id)

/** Adding an item that is already selected updates its configuration instead of duplicating it. */
export function addItem(s: CollectionsState, id: string, config: Record<string, unknown> = {}): CollectionsState {
  const exists = isSelected(s, id)
  return { ...s, selection: exists ? s.selection.map((i) => (i.id === id ? { id, config } : i)) : [...s.selection, { id, config }] }
}

export const removeItem = (s: CollectionsState, id: string): CollectionsState => ({ ...s, selection: s.selection.filter((i) => i.id !== id) })

export const toggleItem = (s: CollectionsState, id: string): CollectionsState => (isSelected(s, id) ? removeItem(s, id) : addItem(s, id))

export const clearSelection = (s: CollectionsState): CollectionsState => ({ ...s, selection: [] })

/** Saving with an existing name replaces that collection, so repeated saves do not pile up copies. */
export function saveCollection(s: CollectionsState, name: string, now: string): CollectionsState {
  const clean = name.trim() || "collection"
  const existing = s.saved.find((c) => c.name.toLowerCase() === clean.toLowerCase())
  const entry: SavedCollection = { id: existing?.id ?? `c-${now}-${s.saved.length}`, name: clean, items: s.selection, savedAt: now }
  return { ...s, saved: existing ? s.saved.map((c) => (c.id === existing.id ? entry : c)) : [...s.saved, entry] }
}

export const loadCollection = (s: CollectionsState, id: string): CollectionsState => {
  const found = s.saved.find((c) => c.id === id)
  return found ? { ...s, selection: found.items } : s
}

export const deleteCollection = (s: CollectionsState, id: string): CollectionsState => ({ ...s, saved: s.saved.filter((c) => c.id !== id) })

/** Parse what was stored, keeping only well-formed entries whose ids still exist. A corrupt value becomes an empty state. */
export function sanitize(raw: unknown, knownIds: Set<string>): CollectionsState {
  const r = raw as Partial<CollectionsState> | null
  const items = (list: unknown): SelectedItem[] =>
    Array.isArray(list)
      ? list.flatMap((i) => (i && typeof i.id === "string" && knownIds.has(i.id) ? [{ id: i.id as string, config: i.config && typeof i.config === "object" && !Array.isArray(i.config) ? (i.config as Record<string, unknown>) : {} }] : []))
      : []
  return {
    selection: items(r?.selection),
    saved: Array.isArray(r?.saved)
      ? r.saved.flatMap((c) => (c && typeof c.id === "string" && typeof c.name === "string" ? [{ id: c.id, name: c.name, items: items(c.items), savedAt: typeof c.savedAt === "string" ? c.savedAt : "" }] : []))
      : [],
  }
}
