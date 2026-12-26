import { useEffect, useState } from "react"

export type Route =
  | { name: "overview" }
  | { name: "gallery"; scope: "components" | "templates"; query: URLSearchParams }
  | { name: "item"; id: string }
  | { name: "foundation"; id: string }
  | { name: "collections" }
  | { name: "health" }
  | { name: "lab"; id?: string }
  | { name: "patterns"; id?: string }

/** Catalog routes look like `#/catalog/items/<id>`; an empty hash is the overview. */
export function parseHash(hash: string): Route | null {
  const raw = hash.replace(/^#/, "")
  if (raw === "" || raw === "/" || raw === "/catalog") return { name: "overview" }
  if (!raw.startsWith("/catalog")) return null
  const [path, search = ""] = raw.split("?")
  const parts = path.split("/").filter(Boolean) // ["catalog", ...]
  if (parts[1] === "items" && parts[2]) return { name: "item", id: decodeURIComponent(parts[2]) }
  // `items` is the pre-components gallery path; it still opens the Components gallery so old links keep working.
  if (parts[1] === "items" || parts[1] === "components") return { name: "gallery", scope: "components", query: new URLSearchParams(search) }
  if (parts[1] === "templates") return { name: "gallery", scope: "templates", query: new URLSearchParams(search) }
  if (parts[1] === "foundations" && parts[2]) return { name: "foundation", id: decodeURIComponent(parts[2]) }
  if (parts[1] === "collections") return { name: "collections" }
  if (parts[1] === "health") return { name: "health" }
  if (parts[1] === "lab") return { name: "lab", id: parts[2] ? decodeURIComponent(parts[2]) : undefined }
  if (parts[1] === "patterns") return { name: "patterns", id: parts[2] ? decodeURIComponent(parts[2]) : undefined }
  return { name: "overview" }
}

export const href = {
  overview: () => "#/catalog",
  gallery: (query?: Record<string, string>) => `#/catalog/components${query ? `?${new URLSearchParams(query)}` : ""}`,
  templates: () => "#/catalog/templates",
  item: (id: string) => `#/catalog/items/${encodeURIComponent(id)}`,
  foundation: (id: string) => `#/catalog/foundations/${encodeURIComponent(id)}`,
  collections: () => "#/catalog/collections",
  health: () => "#/catalog/health",
  patterns: (id?: string) => `#/catalog/patterns${id ? `/${encodeURIComponent(id)}` : ""}`,
  lab: (id?: string) => `#/catalog/lab${id ? `/${encodeURIComponent(id)}` : ""}`,
}

export const go = (to: string) => {
  window.location.hash = to
}

/** Current hash as a string, updating on navigation. */
export function useHash() {
  const [hash, setHash] = useState(() => window.location.hash)
  useEffect(() => {
    const onChange = () => setHash(window.location.hash)
    window.addEventListener("hashchange", onChange)
    return () => window.removeEventListener("hashchange", onChange)
  }, [])
  return hash
}
