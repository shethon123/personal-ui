import raw from "@/catalog/registry-index.generated.json"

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
  example: string | null
  platforms: string[]
  status: "experimental" | "approved" | "deprecated"
  version: string
  source: string
  license: string
  added: string | null
  previews: { label: string; route: string }[]
  exports: string[]
  api: Record<string, PropInfo[]>
  dependencies: { npm: string[]; shadcn: string[]; requires: string[]; ships: string[] }
  files: { path: string; type: string; lines: number }[]
  install: { command: string; url: string }
}

export type HealthCheck = {
  key: number
  id: string
  item: string | null
  status: "pass" | "warn" | "fail"
  detail: string
}

type RegistryIndex = {
  namespace: string
  registryUrlTemplate: string
  themeItem: string
  providersItem: string
  categories: string[]
  items: CatalogItem[]
  primitives: CatalogItem[]
  levels: { level: CatalogItem["level"]; count: number }[]
  health: HealthCheck[]
}

export const registry = raw as unknown as RegistryIndex
export const items = registry.items

export const findItem = (id: string) => items.find((i) => i.id === id)

export function categoryCounts() {
  return registry.categories.map((category) => ({ category, count: items.filter((i) => i.category === category).length }))
}

export function healthSummary() {
  const count = (s: HealthCheck["status"]) => registry.health.filter((c) => c.status === s).length
  return { pass: count("pass"), warn: count("warn"), fail: count("fail"), total: registry.health.length }
}

export const platformsOf = () => [...new Set(items.flatMap((i) => i.platforms))].sort()

/** Components.json snippet a consumer adds once. */
export const registriesConfig = () =>
  JSON.stringify({ registries: { [registry.namespace]: registry.registryUrlTemplate } }, null, 2)
