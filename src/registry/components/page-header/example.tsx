import { Button } from "@/components/ui/button"
import { PageHeader } from "@/registry/components/page-header/page-header"

/** A screen title with a primary action; use variant="section" for groups inside it. */
export function Example() {
  return <PageHeader title="Datasets" description="Files available to your experiments." actions={<Button size="sm">Import</Button>} />
}
