type Searchable = { label: string; description?: string; group?: string; keywords?: string[] }

const words = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u)

/** How well one item answers the query; 0 when a word of the query is nowhere in it. A match in the label counts most. */
export function score(item: Searchable, query: string): number {
  const q = query.trim().toLowerCase()
  if (!q) return 1
  const label = item.label.toLowerCase()
  const rest = [item.description, item.group, ...(item.keywords ?? [])].join(" ").toLowerCase()
  if (!q.split(/\s+/).every((w) => label.includes(w) || rest.includes(w))) return 0
  if (label === q) return 6
  if (label.startsWith(q)) return 5
  if (words(label).some((w) => w.startsWith(q)) || label.includes(` ${q}`)) return 4
  if (label.includes(q)) return 3
  return q.split(/\s+/).some((w) => label.includes(w)) ? 2 : 1
}

/** Best match first; equally good matches keep their order. */
export const rank = <T extends Searchable>(items: T[], query: string): T[] =>
  items
    .map((item) => ({ item, score: score(item, query) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.item)

/** Items by heading. A group stands where its best item does, so the first row is always the best match. */
export function groupItems<T extends Searchable>(items: T[], grouped: boolean): [name: string, rows: T[]][] {
  const groups = new Map<string, T[]>()
  for (const item of items) {
    const name = (grouped && item.group) || ""
    const rows = groups.get(name)
    if (rows) rows.push(item)
    else groups.set(name, [item])
  }
  return [...groups]
}
