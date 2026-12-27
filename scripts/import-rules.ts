/** How the files of registry items may name each other, given what the shadcn CLI does to them on install. */
import path from "node:path"
import ts from "typescript"

/** `import` is an import statement; the others name a module in some other way. */
export type ModuleUse = { spec: string; form: "import" | "re-export" | "import() call" | "import() type" }

/** Every module a file names, in order. */
export function moduleUses(file: string, text: string): ModuleUse[] {
  const uses: ModuleUse[] = []
  const add = (node: ts.Node | undefined, form: ModuleUse["form"]) => {
    if (node && ts.isStringLiteralLike(node)) uses.push({ spec: node.text, form })
  }
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node)) add(node.moduleSpecifier, "import")
    else if (ts.isExportDeclaration(node)) add(node.moduleSpecifier, "re-export")
    else if (ts.isImportTypeNode(node)) add(ts.isLiteralTypeNode(node.argument) ? node.argument.literal : undefined, "import() type")
    else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) add(node.arguments[0], "import() call")
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS))
  return uses
}

const ITEM_PATH = /^src\/registry\/(?:components|blocks|layouts)\/([a-z0-9-]+)(?:\/|$)/

/** The registry item that a module of `file` belongs to, whether it is named by alias or by a relative path. */
export function itemOf(file: string, spec: string): string | null {
  const target = spec.startsWith("@/") ? `src/${spec.slice(2)}` : spec.startsWith(".") ? path.posix.join(path.posix.dirname(file), spec) : null
  return target?.match(ITEM_PATH)?.[1] ?? null
}

/**
 * What the shadcn CLI would break. It turns `@/registry/components/<item>/<file>` into `@/components/<item>/<file>`, which
 * does not exist, and afterwards repairs only import statements, and not those that name a bare item folder.
 */
export function brokenOnInstall(file: string, { spec, form }: ModuleUse): string | null {
  if (!spec.startsWith("@/registry/")) return null
  if (form !== "import") {
    const relative = path.posix.relative(path.posix.dirname(file), `src/${spec.slice(2)}`)
    return `${file}: a ${form} of "${spec}" would point nowhere in an app, because the shadcn CLI rewrites it; use the relative path "${relative.startsWith(".") ? relative : `./${relative}`}"`
  }
  if (/^@\/registry\/(?:components|blocks|layouts)\/[a-z0-9-]+\/?$/.test(spec)) return `${file}: import "${spec}" must name a file (for example "${spec}/<file>"); the shadcn CLI rewrites bare item folders`
  return null
}
