import { useRef, useState } from "react"
import { DownloadIcon, FolderOpenIcon, ShoppingBasketIcon, Trash2Icon, UploadIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ConfirmDialog } from "@/registry/components/confirm-dialog/confirm-dialog"
import { EmptyState } from "@/registry/components/empty-state/empty-state"
import { collections, useCollections } from "@/catalog/collections/store"
import { downloadText, fileNameFor, manifestText } from "@/catalog/collections/export"
import { buildCollection, checkCollection, type CollectionCheck, type SelectedItem } from "@/catalog/collections/manifest"
import { everything } from "./registry-data"
import { href } from "./router"
import { Page } from "./shared"

type Imported = { name: string; items: SelectedItem[]; check: CollectionCheck }

/** Saved collections, plus importing a manifest written by the catalog or by `ui manifest create`. */
export function CollectionsPage() {
  const { saved } = useCollections()
  const [deleting, setDeleting] = useState<string | null>(null)
  const [imported, setImported] = useState<Imported | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)

  const onFile = async (file: File | undefined) => {
    setImported(null)
    setImportError(null)
    if (!file) return
    try {
      const parsed = JSON.parse(await file.text())
      const check = checkCollection(everything, parsed)
      const items: SelectedItem[] = Array.isArray(parsed?.items)
        ? parsed.items.flatMap((i: { id?: unknown; config?: unknown }) => (typeof i?.id === "string" && everything.some((e) => e.id === i.id) ? [{ id: i.id, config: i.config && typeof i.config === "object" && !Array.isArray(i.config) ? (i.config as Record<string, unknown>) : {} }] : []))
        : []
      setImported({ name: typeof parsed?.name === "string" ? parsed.name : file.name.replace(/\.json$/, ""), items, check })
    } catch {
      setImportError("That file is not valid JSON.")
    }
  }

  return (
    <Page title="Collections" description="Sets of components you saved. Load one back into the selection, or export it as a manifest.">
      {saved.length === 0 ? (
        <div className="rounded-lg border border-dashed">
          <EmptyState title="No saved collections" description="Select components, then choose Save collection in the Collection panel." icon={<ShoppingBasketIcon />}>
            <Button size="sm" variant="outline" nativeButton={false} render={<a href={href.gallery()} />}>
              Browse components
            </Button>
          </EmptyState>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {saved.map((c) => (
            <li key={c.id}>
              <Card>
                <CardHeader>
                  <CardTitle>{c.name}</CardTitle>
                  <CardDescription>
                    {c.items.length} component{c.items.length === 1 ? "" : "s"}
                    {c.savedAt && ` · saved ${c.savedAt.slice(0, 10)}`}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <p className="font-mono text-xs break-words text-muted-foreground">{c.items.map((i) => i.id).join(", ") || "(empty)"}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      onClick={() => {
                        collections.load(c.id)
                        toast(`Loaded “${c.name}” into the selection`)
                      }}
                    >
                      <FolderOpenIcon /> Load
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => downloadText(fileNameFor(c.name), manifestText(buildCollection(everything, c.items, c.name)))}>
                      <DownloadIcon /> Export
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setDeleting(c.id)}>
                      <Trash2Icon /> Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Import a manifest</CardTitle>
          <CardDescription>Open a collection file to check it against this registry and use it as your selection.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div>
            <input ref={input} type="file" accept="application/json,.json" className="sr-only" aria-label="Manifest file" onChange={(e) => onFile(e.target.files?.[0])} />
            <Button size="sm" variant="outline" onClick={() => input.current?.click()}>
              <UploadIcon /> Choose file
            </Button>
          </div>
          {importError && (
            <p role="alert" className="text-sm text-destructive">
              {importError}
            </p>
          )}
          {imported && (
            <div className="flex flex-col gap-2 text-sm" role="status">
              <p>
                <span className="font-medium">{imported.name}</span>: {imported.items.length} recognised component{imported.items.length === 1 ? "" : "s"}.
              </p>
              {imported.check.errors.map((e) => (
                <p key={e} className="text-destructive">
                  {e}
                </p>
              ))}
              {imported.check.warnings.map((w) => (
                <p key={w} className="text-muted-foreground">
                  {w}
                </p>
              ))}
              <div>
                <Button
                  size="sm"
                  disabled={imported.items.length === 0}
                  onClick={() => {
                    collections.setSelection(imported.items)
                    toast(`Using “${imported.name}” as the selection`)
                    setImported(null)
                  }}
                >
                  Use as selection
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this collection?"
        description="The saved collection is removed. Your current selection is not affected."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleting) collections.delete(deleting)
          setDeleting(null)
        }}
      />
    </Page>
  )
}
