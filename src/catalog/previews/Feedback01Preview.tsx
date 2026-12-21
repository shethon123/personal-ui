import { useState } from "react"
import { FolderOpenIcon, InboxIcon, SearchXIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { ConfirmDialog, EmptyState, ErrorPanel } from "@/registry/blocks/feedback-01"
import { DensityToggle } from "@/catalog/DensityToggle"
import { ThemeToggle } from "@/catalog/ThemeToggle"

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
      {children}
    </section>
  )
}

export function Feedback01Preview() {
  const [confirm, setConfirm] = useState<"delete" | "discard" | null>(null)
  const [retries, setRetries] = useState(0)

  return (
    <div className="mx-auto my-4 flex max-w-3xl flex-col gap-8 rounded-xl border bg-card p-6">
      <header className="flex items-start gap-2">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-lg font-semibold">Feedback states</h1>
          <p className="text-sm text-muted-foreground">Empty, error and confirmation patterns used across the system.</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <DensityToggle />
          <ThemeToggle />
        </div>
      </header>

      <Section title="Empty state">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-dashed">
            <EmptyState title="No projects yet" description="Create a project to start collecting records." icon={<FolderOpenIcon />}>
              <Button size="sm" onClick={() => toast("New project")}>
                New project
              </Button>
            </EmptyState>
          </div>
          <div className="rounded-lg border border-dashed">
            <EmptyState title="No matches" description="Nothing matches the current search and filters." icon={<SearchXIcon />}>
              <Button size="sm" variant="outline">
                Clear filters
              </Button>
            </EmptyState>
          </div>
          <div className="rounded-lg border border-dashed sm:col-span-2">
            <EmptyState title="You're all caught up" icon={<InboxIcon />} />
          </div>
        </div>
      </Section>

      <Section title="Error panel">
        <ErrorPanel
          message={retries ? `Still unavailable after ${retries} ${retries === 1 ? "retry" : "retries"}.` : "The report could not be loaded. Check your connection and try again."}
          onRetry={() => setRetries((n) => n + 1)}
          details="GET /api/report 503 (request 7f3a)"
        />
        <ErrorPanel title="Import failed" message="Row 14 has an invalid date. Fix the file and import it again." />
      </Section>

      <Section title="Confirmation">
        <div className="flex flex-wrap gap-2">
          <Button variant="destructive" onClick={() => setConfirm("delete")}>
            Delete project
          </Button>
          <Button variant="outline" onClick={() => setConfirm("discard")}>
            Discard changes
          </Button>
        </div>
      </Section>

      <ConfirmDialog
        open={confirm === "delete"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title='Delete "Quarterly plan"?'
        description="This permanently removes the project and its records. This cannot be undone."
        confirmLabel="Delete"
        destructive
        onConfirm={() => toast("Project deleted")}
      />
      <ConfirmDialog
        open={confirm === "discard"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Discard unsaved changes?"
        description="Your edits to this page will be lost."
        confirmLabel="Discard changes"
        onConfirm={() => toast("Changes discarded")}
      />
    </div>
  )
}
