import * as React from "react"

import { TagInput } from "@/registry/components/tag-input/tag-input"

/** Free-text labels; Enter or comma adds a tag. */
export function Example() {
  const [tags, setTags] = React.useState(["design", "draft"])
  return <TagInput ariaLabel="Labels" value={tags} onValueChange={setTags} maxTags={8} />
}
