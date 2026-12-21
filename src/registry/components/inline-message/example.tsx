import { InlineMessage } from "@/registry/components/inline-message/inline-message"

/** A warning above a form. */
export function Example() {
  return (
    <InlineMessage tone="warning" title="Unsaved changes">
      Leaving this page discards your edits.
    </InlineMessage>
  )
}
