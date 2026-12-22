import type { PreviewParams } from "@/catalog/preview/params"
import { concepts } from "./concepts"

/** One draft filling the window, as it would in an app. The lab page shows it in an iframe. */
export function LabFrame({ params }: { params: PreviewParams }) {
  const concept = concepts.find((c) => c.id === params.id)
  if (!concept) return <p className="p-6 text-sm text-muted-foreground">No draft called “{params.id}”.</p>
  return (
    <div className="h-svh overflow-hidden bg-background text-foreground">
      {/* A different example starts fresh; every other property changes the running layout in place. */}
      <concept.Demo key={`${concept.id}-${String(params.props.view)}`} {...concept.presets[0].props} {...params.props} />
    </div>
  )
}
