/**
 * The collection manifest: a machine-readable list of chosen components. The catalog writes it, and
 * `node scripts/ui.mjs install --manifest <file>` reads it. The shape is the same one `ui manifest create` writes
 * (see COLLECTION_SCHEMA in scripts/ui.mjs; tests/catalog/collections.test.ts keeps the two identical).
 *
 * Pure functions on plain data, so they can be tested without a browser.
 */
export const COLLECTION_SCHEMA = "personal-ui/collection@1"
export const COLLECTION_FILE = "personal-ui.collection.json"

export type CatalogEntry = { id: string; version: string; level: string; status: string; dependencies: { requires: string[]; shadcn: string[]; ships: string[] } }

/** One selected component and the configuration chosen for it (property values that differ from the defaults). */
export type SelectedItem = { id: string; config: Record<string, unknown> }

export type Collection = {
  schema: typeof COLLECTION_SCHEMA
  name: string
  items: { id: string; version: string; level: string | null; status: string; config: Record<string, unknown> }[]
}

export function buildCollection(catalog: CatalogEntry[], selected: SelectedItem[], name: string): Collection {
  const seen = new Set<string>()
  const items = selected.flatMap(({ id, config }) => {
    const entry = catalog.find((c) => c.id === id)
    if (!entry || seen.has(id)) return []
    seen.add(id)
    return [{ id, version: entry.version, level: entry.level ?? null, status: entry.status, config }]
  })
  return { schema: COLLECTION_SCHEMA, name: name.trim() || "collection", items }
}

export type CollectionCheck = { errors: string[]; warnings: string[] }

/** Validate parsed JSON against the catalog. Unknown ids are errors; version drift and unapproved items are warnings. */
export function checkCollection(catalog: CatalogEntry[], value: unknown): CollectionCheck {
  const errors: string[] = []
  const warnings: string[] = []
  const c = value as { schema?: unknown; items?: unknown } | null
  if (!c || c.schema !== COLLECTION_SCHEMA) errors.push(`schema must be "${COLLECTION_SCHEMA}"`)
  if (!Array.isArray(c?.items)) {
    errors.push("items must be a list")
    return { errors, warnings }
  }
  const seen = new Set<string>()
  for (const raw of c.items as { id?: unknown; version?: unknown; config?: unknown }[]) {
    const id = raw?.id
    if (typeof id !== "string") {
      errors.push("every item needs an id")
      continue
    }
    if (seen.has(id)) errors.push(`${id} is listed twice`)
    seen.add(id)
    const entry = catalog.find((e) => e.id === id)
    if (!entry) errors.push(`${id} is not in the registry`)
    else {
      if (typeof raw.version === "string" && raw.version !== entry.version) warnings.push(`${id}: collection has v${raw.version}, registry has v${entry.version}`)
      if (entry.status !== "approved") warnings.push(`${id} is ${entry.status}, not approved`)
    }
    if (raw.config !== undefined && (typeof raw.config !== "object" || raw.config === null || Array.isArray(raw.config))) errors.push(`${id}: config must be an object`)
  }
  return { errors, warnings }
}

/** Everything installing `ids` brings in: the items they require (transitively) and the shadcn primitives all of it uses. */
export function installFootprint(catalog: CatalogEntry[], ids: string[]) {
  const byId = new Map(catalog.map((c) => [c.id, c]))
  const items = new Set<string>()
  const primitives = new Set<string>()
  const visit = (id: string) => {
    const e = byId.get(id)
    if (!e || items.has(id)) return
    items.add(id)
    e.dependencies.shadcn.forEach((p) => primitives.add(p))
    // Primitives that are our own files come with the item and not from shadcn: they are installed all the same.
    e.dependencies.ships.forEach((f) => {
      const id = /\/ui\/([a-z0-9-]+)\.tsx$/.exec(f)?.[1]
      if (id) primitives.add(id)
    })
    e.dependencies.requires.forEach(visit)
  }
  ids.forEach(visit)
  const extra = [...items].filter((i) => !ids.includes(i))
  return { alsoInstalls: extra.sort(), primitives: [...primitives].sort() }
}

/** The command that installs a saved collection. Experimental items need the flag, exactly as with `ui install`. */
export function installCommand(catalog: CatalogEntry[], collection: Collection, file = COLLECTION_FILE) {
  const experimental = collection.items.some((i) => catalog.find((c) => c.id === i.id)?.status !== "approved")
  return `node scripts/ui.mjs install --manifest ${file}${experimental ? " --include-experimental" : ""}`
}
