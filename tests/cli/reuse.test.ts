import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

// @ts-expect-error: a plain script of the starter, without types.
import { main, measure } from "../../starters/electron/scripts/reuse.mjs"

const catalog = fileURLToPath(new URL("../..", import.meta.url))
const made: string[] = []

function app(files: Record<string, string>) {
  const folder = mkdtempSync(join(tmpdir(), "reuse-"))
  made.push(folder)
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, file)), { recursive: true })
    writeFileSync(join(folder, file), text)
  }
  mkdirSync(join(folder, "node_modules"), { recursive: true })
  symlinkSync(join(catalog, "node_modules/typescript"), join(folder, "node_modules/typescript"), "junction")
  return folder
}

const item = (version: string, ...files: string[]) => ({ version, status: "approved", installedAt: "2026-01-01", files })
const c = "src/registry/components"

const FILES: Record<string, string> = {
  "index.html": `<!-- <script type="module" src="/no.ts"></script> --><script type="module" src="/src/main.tsx"></script>`,
  "tsconfig.app.json": `{ /* comment */ "compilerOptions": { "paths": { "@/*": ["./src/*"], "@shared/*": ["./electron/shared/*"] } } }`,
  "personal-ui.manifest.json": JSON.stringify({
    items: {
      button: item("base-nova", "src/components/ui/button.tsx"),
      card: item("base-nova", "src/components/ui/card.tsx"),
      outer: item("1.0.0", `${c}/outer/index.ts`, `${c}/outer/outer.tsx`, "src/components/ui/button.tsx"),
      inner: item("1.0.0", `${c}/inner/inner.tsx`, "src/hooks/use-inner.ts"),
      idle: item("1.0.0", `${c}/idle/idle.tsx`),
      theme: item("1.0.0"),
    },
  }),
  "src/main.tsx": [
    `import "react"`,
    `import "./index.css"`,
    `import logo from "./logo.svg?url"`,
    `import "./setup"`,
    `import { Outer } from "@/registry/components/outer"`,
    `import { a } from "@/features/a/a"`,
    `import type { Shape } from "./shape"`,
    `import { type Wire } from "@shared/wire"`,
    `import { gone } from "./gone"`,
    `const later = () => import("./later")`,
  ].join("\n\n"),
  "src/index.css": "body {}",
  "src/setup.ts": "window.ready = true",
  "src/later.ts": "export const later = 1\r\n\r\n   \r\n// a comment counts\r\n",
  "src/shape.ts": `import { deep } from "./deep"\nexport type Shape = typeof deep`,
  "src/deep.ts": "export const deep = 1",
  "electron/shared/wire.ts": "export type Wire = string",
  "electron/main/index.ts": "export {}\n\nexport const main = 1",
  "src/features/a/a.ts": `export * from "./b"`,
  "src/features/a/b.ts": `import { a } from "./a"\nimport "../../components/ui/button"\nexport const b = a`,
  "src/features/a/a.test.ts": `import "../../only-tested"`,
  "src/only-tested.ts": "export {}",
  "src/components/ui/button.tsx": "export const Button = 1\nexport const b = 2",
  "src/components/ui/card.tsx": "export const Card = 1",
  "src/lib/utils.ts": "export const cn = 1",
  [`${c}/outer/index.ts`]: `export { Outer } from "./outer"`,
  [`${c}/outer/outer.tsx`]: `import { Inner } from "../inner/inner"\nimport { cn } from "@/lib/utils"\nexport const Outer = () => <Inner className={cn} />`,
  [`${c}/inner/inner.tsx`]: `import "@/hooks/use-inner"\nexport const Inner = () => null`,
  "src/hooks/use-inner.ts": "export {}",
  [`${c}/idle/idle.tsx`]: "export const Idle = 1",
}

afterAll(() => made.forEach((folder) => rmSync(folder, { recursive: true, force: true })))

describe("reuse", () => {
  let folder: string
  let result: ReturnType<typeof measure>
  beforeAll(() => {
    folder = app(FILES)
    result = measure(folder)
  })

  it("splits the used files into three groups whose shares add up", () => {
    // outer (index.ts and its file), inner and its hook; button.tsx and utils.ts.
    expect(result.groups.map((g: { files: number; lines: number }) => [g.files, g.lines])).toEqual([
      [4, 7],
      [2, 3],
      // main, setup, later, a, b
      [5, 17],
    ])
    expect(result.total).toEqual({ files: 11, lines: 27, share: 100 })
    expect(result.groups.reduce((sum: number, g: { share: number }) => sum + g.share, 0)).toBe(100)
  })

  it("names what is used and what is only installed", () => {
    expect(result.items).toEqual(["inner", "outer"])
    expect(result.basics).toEqual(["button", "utils"])
    expect(result.unused).toEqual({ ids: ["card", "idle"], files: 2, lines: 2 })
  })

  it("keeps type-only, feature and main process code apart, and reports what it cannot resolve", () => {
    expect(result.typeOnly.paths).toEqual(["electron/shared/wire.ts", "src/deep.ts", "src/shape.ts"])
    expect(result.features.total).toMatchObject({ files: 3, lines: 6 })
    expect(result.main).toEqual({ files: 2, lines: 3 })
    expect(result.unresolved).toEqual([`src/main.tsx: "./gone"`])
  })

  it("prints markdown or JSON, and exits with 2 when it cannot run", () => {
    const run = (...argv: string[]) => {
      const out: string[] = []
      const code = main(argv, { log: (s: string) => out.push(s), error: (s: string) => out.push(s), cwd: folder })
      return { code, text: out.join("\n") }
    }
    expect(run().text).toContain("| Personal UI | 4 | 7 |")
    expect(JSON.parse(run("--json").text)).toEqual(result)
    expect(run("--nope").code).toBe(2)
    const bare = app({ "index.html": "<div></div>" })
    expect(run(bare)).toMatchObject({ code: 2, text: expect.stringContaining("no personal-ui.manifest.json") })
    writeFileSync(join(bare, "personal-ui.manifest.json"), `{"items":{}}`)
    expect(run(bare)).toMatchObject({ code: 2, text: expect.stringContaining("no index.html") })
  })

  it("resolves every import of the starter", () => {
    const starter = measure(join(catalog, "starters/electron"))
    expect(starter.unresolved).toEqual([])
    expect(starter.total.files).toBeGreaterThan(0)
  })
})
