import type { PropInfo } from "@/catalog/app/registry-data"
import type { Control } from "./types"

const stripUndefined = (type: string) => type.replace(/\s*\|\s*undefined/g, "").trim()

/**
 * Turn a typed prop into an editable control, or null when it needs real data (arrays, callbacks, nodes, objects).
 * Works on the type text the registry build extracts from the TypeScript props.
 */
export function controlFor(prop: PropInfo): Control | null {
  const type = stripUndefined(prop.type)
  const label = prop.name
  if (type === "boolean") return { name: prop.name, kind: "boolean", label }
  if (type === "string") return { name: prop.name, kind: "text", label }
  if (type === "number") return { name: prop.name, kind: "number", label }
  const literals = type.split("|").map((p) => p.trim())
  if (literals.length > 1 && literals.every((l) => /^"[^"]*"$/.test(l))) return { name: prop.name, kind: "select", label, options: literals.map((l) => l.slice(1, -1)) }
  return null
}

export function deriveControls(props: PropInfo[] | undefined): Control[] {
  return (props ?? []).flatMap((p) => controlFor(p) ?? [])
}
