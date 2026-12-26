import { Button } from "@/components/ui/button"
import { LongText } from "@/registry/components/long-text/long-text"

const NAME = "Minutes of the quarterly planning meeting, with the appendices and the corrected attendance list from the second session.pdf"

/** On its own, and as the text of a control. */
export function Example() {
  return (
    <div className="flex w-56 flex-col gap-4 text-sm">
      <LongText text={NAME} />
      <LongText text={NAME} lines={1} render={<Button variant="link" className="h-auto justify-start p-0" />} />
    </div>
  )
}
