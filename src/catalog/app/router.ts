import { useEffect, useState } from "react"

export type Route =
  | { name: "overview" }
  | { name: "gallery"; query: URLSearchParams }
  | { name: "item"; id: string }
  | { name: "health" }

/** Catalog routes look like `#/catalog/items/<id>`; an empty hash is the overview. */
export function parseHash(hash: string): Route | null {
  const raw = hash.replace(/^#/, "")
  if (raw === "" || raw === "/" || raw === "/catalog") return { name: "overview" }
  if (!raw.startsWith("/catalog")) return null
  const [path, search = ""] = raw.split("?")
  const parts = path.split("/").filter(Boolean) // ["catalog", ...]
  if (parts[1] === "items" && parts[2]) return { name: "item", id: decodeURIComponent(parts[2]) }
  if (parts[1] === "items") return { name: "gallery", query: new URLSearchParams(search) }
  if (parts[1] === "health") return { name: "health" }
  return { name: "overview" }
}

export const href = {
  overview: () => "#/catalog",
  gallery: (query?: Record<string, string>) => `#/catalog/items${query ? `?${new URLSearchParams(query)}` : ""}`,
  item: (id: string) => `#/catalog/items/${encodeURIComponent(id)}`,
  health: () => "#/catalog/health",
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
