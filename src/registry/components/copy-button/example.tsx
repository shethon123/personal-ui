import { CopyButton } from "@/registry/components/copy-button/copy-button"

const ORDER = "0045-XY-118"

/** Beside the text it copies, with a name that says which one. */
export function Example() {
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="font-mono">{ORDER}</span>
      <CopyButton value={ORDER} ariaLabel="Copy order number" size="sm" />
    </div>
  )
}
