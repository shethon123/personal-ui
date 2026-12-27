import { createHash } from "node:crypto"
import fs from "node:fs"
import { describe, expect, it } from "vitest"

import { sameSource } from "../../scripts/ui.mjs"

// The starter's copies are the catalog's, and its manifest says so: an install in a new app then stops on none of them.
const STARTER = "starters/electron"
const REFRESH = `refresh the starter and its personal-ui.manifest.json as docs/contributing.md describes ("In the starter and in apps")`
type Manifest = { items: Record<string, { version: string; files: string[] }>; files?: Record<string, string> }
type RegistryItem = { name: string; files?: { path: string }[]; meta?: { version?: string } }
const read = (file: string) => fs.readFileSync(file, "utf8")
const registry = JSON.parse(read("registry.json")) as { items: RegistryItem[] }
const index = JSON.parse(read("src/catalog/registry-index.generated.json")) as Record<"items" | "primitives", { id: string; version: string }[]>
const manifestFile = `${STARTER}/personal-ui.manifest.json`
const manifest = (fs.existsSync(manifestFile) ? JSON.parse(read(manifestFile)) : { items: {} }) as Manifest
const hashes = manifest.files ?? {}

const files = ["src/registry", "src/components", "src/hooks"].flatMap((dir) =>
  fs.readdirSync(`${STARTER}/${dir}`, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`.replace(`${STARTER}/`, "")),
)

describe("the starter's manifest", () => {
  it("lists every item and primitive the starter has", () => {
    const ids = files.flatMap((f) => /^src\/registry\/\w+\/([^/]+)\//.exec(f)?.[1] ?? /^src\/components\/ui\/([^/]+)\.tsx$/.exec(f)?.[1] ?? [])
    expect([...new Set(ids)].filter((id) => !manifest.items[id]), `not in the manifest: ${REFRESH}`).toEqual([])
  })

  it("records the catalog's current versions", () => {
    const current = new Map([...registry.items.map((i) => [i.name, i.meta?.version] as const), ...[...index.items, ...index.primitives].map((i) => [i.id, i.version] as const)])
    const recorded = Object.entries(manifest.items).map(([id, i]) => [id, i.version])
    expect(recorded.length, `nothing recorded: ${REFRESH}`).toBeGreaterThan(0)
    expect(recorded, `another version than the catalog's: ${REFRESH}`).toEqual(recorded.map(([id]) => [id, current.get(id)]))
  })

  it("has the hash of every file, and names no other file", () => {
    // As scripts/ui.mjs hashes a file: LF, trimmed, without a leading "use client".
    const hash = (file: string) => createHash("sha256").update(read(`${STARTER}/${file}`).replace(/\r\n/g, "\n").trim().replace(/^(["'])use client\1;?[ \t]*(\n\s*|$)/, "")).digest("hex").slice(0, 16)
    const named = [...new Set([...files, ...Object.keys(hashes), ...Object.values(manifest.items).flatMap((i) => i.files)])]
    const wrong = named.filter((f) => !fs.existsSync(`${STARTER}/${f}`) || hashes[f] !== hash(f))
    expect(wrong, `missing, without a hash, or edited since: ${REFRESH}`).toEqual([])
  })

  it("records the two providers without the toasts, which the starter does not have", () => {
    expect([...(manifest.items["app-providers"]?.files ?? [])].sort(), REFRESH).toEqual(["src/components/density-provider.tsx", "src/components/theme-provider.tsx"])
    const { dependencies, devDependencies } = JSON.parse(read(`${STARTER}/package.json`)) as Record<string, Record<string, string>>
    expect({ ...dependencies, ...devDependencies }).not.toHaveProperty("sonner")
  })
})

// shadcn's own primitives are left out: the CLI downloads those, so an offline test cannot tell.
// Nor does a comment at the top of a file count: its installer drops that.
it("the starter has the catalog's text of every file the registry delivers", () => {
  const delivered = new Set(registry.items.flatMap((i) => (i.files ?? []).map((f) => f.path)))
  const text = (file: string) => read(file).replace(/^\/\*[\s\S]*?\*\/\s*/, "")
  const differs = files.filter((f) => delivered.has(f) && !sameSource(text(f), text(`${STARTER}/${f}`)))
  expect(differs, `not the catalog's: ${REFRESH}`).toEqual([])
})
