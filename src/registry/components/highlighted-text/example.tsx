import { HighlightedText } from "@/registry/components/highlighted-text/highlighted-text"

/** Search term marked inside a result. */
export function Example() {
  return (
    <p className="text-sm">
      <HighlightedText text="Quarterly report for the finance team" query="report" />
    </p>
  )
}
