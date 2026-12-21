import raw from "@/registry/categories.json"

export type CategoryDef = { id: string; label: string; description: string }
export type CategoryGroup = { id: string; label: string; pages?: boolean; categories: CategoryDef[] }

/** Sidebar groups and categories, from the one shared definition (src/registry/categories.json). */
export const groups = (raw as { groups: CategoryGroup[] }).groups
const all = groups.flatMap((g) => g.categories)

export const categoryLabel = (id: string) => all.find((c) => c.id === id)?.label ?? id
export const categoryDescription = (id: string) => all.find((c) => c.id === id)?.description ?? ""
export const categoryOrder = (id: string) => {
  const i = all.findIndex((c) => c.id === id)
  return i < 0 ? all.length : i
}
