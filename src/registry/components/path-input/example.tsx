import * as React from "react"

import { PathInput } from "@/registry/components/path-input/path-input"

/** An output folder. `onBrowse` is where a native dialog (Electron) or other chooser plugs in. */
export function Example() {
  const [path, setPath] = React.useState("")
  return <PathInput ariaLabel="Output folder" kind="directory" value={path} onValueChange={setPath} onBrowse={async () => "/home/ada/exports"} />
}
