/**
 * In an app made from the starter, `cmdk` has no types: its packages come from pnpm's global store, where a package finds only what
 * it declares, and `cmdk` does not declare React's types. A callback given to it must then name the type of its parameter, or the
 * app fails its type check, as `create-combobox` did. Checked here without an install; tests/install/starter.test.ts does the rest.
 */
import fs from "node:fs"
import path from "node:path"
import ts from "typescript"
import { expect, it } from "vitest"

const ROOT = path.resolve(import.meta.dirname, "../..")
/** Known faults: docs/issues/component-improvements.md. Take an item out of this list when it is fixed. */
const KNOWN = ["src/registry/layouts/command-stage-01/command-stage.tsx"]

it("callbacks given to cmdk have written types", { timeout: 60_000 }, () => {
  const files = fs.globSync("src/registry/**/*.tsx", { cwd: ROOT }).map((f) => f.replaceAll("\\", "/"))
  const users = files.filter((f) => fs.readFileSync(path.join(ROOT, f), "utf8").includes('"@/components/ui/command"'))
  expect(users).toContain("src/registry/components/create-combobox/create-combobox.tsx")
  const { config } = ts.readConfigFile(path.join(ROOT, "tsconfig.app.json"), ts.sys.readFile)
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, ROOT)
  const untyped = path.join(import.meta.dirname, "fixtures/untyped-cmdk.d.ts")
  const program = ts.createProgram(users.map((f) => path.join(ROOT, f)), { ...options, noEmit: true, composite: false, incremental: false, tsBuildInfoFile: undefined, paths: { ...options.paths, cmdk: [untyped] } })
  const faults = users.flatMap((f) =>
    program.getSemanticDiagnostics(program.getSourceFile(path.join(ROOT, f))).map((d) => `${f}:${d.file!.getLineAndCharacterOfPosition(d.start!).line + 1} ${ts.flattenDiagnosticMessageText(d.messageText, " ")}`),
  )
  const isKnown = (fault: string) => KNOWN.some((f) => fault.startsWith(f))
  expect(faults.filter((f) => !isKnown(f))).toEqual([])
  expect(KNOWN.filter((f) => !faults.some((fault) => fault.startsWith(f))), "fixed: take it out of KNOWN here and in tests/install/starter.test.ts, and out of the backlog").toEqual([])
})
