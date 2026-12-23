import { useState } from "react"
import { DownloadIcon, PackageOpenIcon, SaveIcon, Trash2Icon, XIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { EmptyState } from "@/registry/components/empty-state/empty-state"
import { collections, useCollections } from "@/catalog/collections/store"
import { downloadText, fileNameFor, manifestText } from "@/catalog/collections/export"
import { buildCollection, installCommand, installFootprint } from "@/catalog/collections/manifest"
import { everything, findItem } from "./registry-data"
import { href } from "./router"
import { CodeBlock, LevelPill } from "./shared"

/** The working selection: review it, name it, save it, or export it as a manifest. */
export function CollectionSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { selection } = useCollections()
  const [name, setName] = useState("my-collection")
  const collection = buildCollection(everything, selection, name)
  const footprint = installFootprint(everything, selection.map((s) => s.id))
  const unapproved = selection.filter((s) => findItem(s.id)?.status !== "approved")
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast(`${what} copied`)
    } catch {
      toast.error(`Could not copy the ${what.toLowerCase()}`)
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Collection ({selection.length})</SheetTitle>
          <SheetDescription>The components you picked. Save it, or export a manifest for the CLI or an agent.</SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-4">
          {selection.length === 0 ? (
            <div className="rounded-lg border border-dashed">
              <EmptyState title="Nothing selected" description="Use Add on a component card or page to start a collection." icon={<PackageOpenIcon />}>
                <Button size="sm" variant="outline" nativeButton={false} render={<a href={href.gallery()} onClick={() => onOpenChange(false)} />}>
                  Browse components
                </Button>
              </EmptyState>
            </div>
          ) : (
            <>
              <ul className="flex flex-col divide-y rounded-lg border" aria-label="Selected components">
                {selection.map((s) => {
                  const item = findItem(s.id)
                  const configured = Object.keys(s.config).length
                  return (
                    <li key={s.id} className="flex items-center gap-2 px-3 py-2">
                      <div className="flex min-w-0 flex-1 flex-col">
                        <a href={href.item(s.id)} onClick={() => onOpenChange(false)} className="truncate text-sm font-medium hover:text-primary">
                          {item?.title ?? s.id}
                        </a>
                        <span className="truncate font-mono text-xs text-muted-foreground">
                          {s.id}
                          {configured > 0 && ` · ${configured} propert${configured === 1 ? "y" : "ies"} set`}
                        </span>
                      </div>
                      {item && <LevelPill level={item.level} />}
                      <Button variant="ghost" size="icon-sm" aria-label={`Remove ${item?.title ?? s.id}`} onClick={() => collections.remove(s.id)}>
                        <XIcon />
                      </Button>
                    </li>
                  )
                })}
              </ul>
              <p className="text-xs text-muted-foreground">
                {footprint.alsoInstalls.length > 0 ? `Also installs ${footprint.alsoInstalls.join(", ")}. ` : ""}
                Uses {footprint.primitives.length} shadcn primitive{footprint.primitives.length === 1 ? "" : "s"}.
                {unapproved.length > 0 && ` ${unapproved.length} item${unapproved.length === 1 ? " is" : "s are"} not approved yet, so installing needs --include-experimental.`}
              </p>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="collection-name">Name</Label>
                <Input id="collection-name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() => {
                    collections.save(name)
                    toast(`Saved “${name.trim() || "collection"}”`)
                  }}
                >
                  <SaveIcon /> Save collection
                </Button>
                <Button size="sm" variant="outline" onClick={() => downloadText(fileNameFor(name), manifestText(collection))}>
                  <DownloadIcon /> Download manifest
                </Button>
                <Button size="sm" variant="outline" onClick={() => copy(manifestText(collection), "Manifest")}>
                  Copy JSON
                </Button>
                <Button size="sm" variant="ghost" onClick={() => collections.clear()}>
                  <Trash2Icon /> Clear
                </Button>
              </div>
              <CodeBlock label={`Install it (run in your project, next to ${fileNameFor(name)})`} code={installCommand(everything, collection, fileNameFor(name))} />
              <a href={href.collections()} onClick={() => onOpenChange(false)} className="text-sm font-medium text-primary hover:underline">
                Saved collections and import
              </a>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
