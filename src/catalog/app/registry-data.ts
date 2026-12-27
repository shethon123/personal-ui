import raw from "@/catalog/registry-index.generated.json"
import { categoryOrder } from "./taxonomy"

export type PropInfo = { name: string; type: string; required: boolean; description: string }

export type CatalogItem = {
  id: string
  title: string
  category: string
  kind: "component" | "block" | "layout" | "primitive"
  level: "primitive" | "composite" | "layout" | "template"
  purpose: string
  scenarios: string[]
  states: string[]
  customized?: boolean
  summary: string
  tags: string[]
  keywords: string[]
  /** Items only: the registry build does not write it for primitives. */
  example?: string | null
  platforms: string[]
  status: "experimental" | "approved" | "deprecated"
  version: string
  source: string
  license: string
  /** Items only. */
  added?: string | null
  previews: { label: string; route: string }[]
  exports: string[]
  /** Items only: props are not extracted from shadcn's files. */
  api?: Record<string, PropInfo[]>
  dependencies: { npm: string[]; shadcn: string[]; requires: string[]; ships: string[] }
  files: { path: string; type: string; lines: number }[]
  /** `names`: primitives only, what the command gives shadcn. */
  install: { names?: string[]; command: string; url: string }
}

export type HealthCheck = {
  key: number
  id: string
  item: string | null
  status: "pass" | "warn" | "fail"
  detail: string
}

/** A recipe for a whole screen: described and previewed, not installed. */
export type Pattern = {
  id: string
  title: string
  summary: string
  useWhen: string[]
  considerInstead: string[]
  /** What stays the same in every app. */
  behavior: string[]
  /** What each app decides for itself. */
  flexible: string[]
  uses: { items: string[]; primitives: string[] }
  preview: string
  example: string
}

type RegistryIndex = {
  namespace: string
  registryUrlTemplate: string
  /** The pinned shadcn CLI, for example "shadcn@1.2.3". */
  shadcn: string
  themeItem: string
  providersItem: string
  categories: string[]
  items: CatalogItem[]
  primitives: CatalogItem[]
  patterns: Pattern[]
  levels: { level: CatalogItem["level"]; count: number }[]
  health: HealthCheck[]
}

export const registry = raw as unknown as RegistryIndex
/** Registry items (composites, layouts, templates). Primitives are listed separately: they are shadcn/ui, some of them customized. */
export const items = registry.items
export const primitives = registry.primitives
export const patterns = registry.patterns
export const everything: CatalogItem[] = [...items, ...primitives]
/** What the Components section shows: everything except complete templates. */
export const components = everything.filter((i) => i.level !== "template")
export const templates = items.filter((i) => i.level === "template")

export const findItem = (id: string) => everything.find((i) => i.id === id)

/** Items that list `id` as a dependency ("used by"). */
export const usedBy = (id: string) => items.filter((i) => i.dependencies.requires.includes(id))

export function categoryCounts(list: CatalogItem[] = everything) {
  return [...new Set(list.map((i) => i.category))].sort((a, b) => categoryOrder(a) - categoryOrder(b)).map((category) => ({ category, count: list.filter((i) => i.category === category).length }))
}

export const LEVEL_LABEL: Record<CatalogItem["level"], string> = { primitive: "Primitive", composite: "Composite", layout: "Layout", template: "Template" }

export function healthSummary() {
  const count = (s: HealthCheck["status"]) => registry.health.filter((c) => c.status === s).length
  return { pass: count("pass"), warn: count("warn"), fail: count("fail"), total: registry.health.length }
}

export const platformsOf = () => [...new Set(everything.flatMap((i) => i.platforms))].sort()

/** Components.json snippet a consumer adds once. */
export const registriesConfig = () =>
  JSON.stringify({ registries: { [registry.namespace]: registry.registryUrlTemplate } }, null, 2)
