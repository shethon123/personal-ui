import * as React from "react"
import { InboxIcon, LayersIcon, SettingsIcon } from "lucide-react"

import { AppFrame } from "@/registry/layouts/app-frame-01/app-frame"

/** A whole app: change `navigation` to "rail", "top" or "none" and the same items follow. Give the parent a height. */
export function Example() {
  const [place, setPlace] = React.useState({ id: "inbox", section: "open" })
  return (
    <div className="h-svh">
      <AppFrame
        navigation="sidebar"
        brand={{ name: "My app", icon: <LayersIcon className="size-5" /> }}
        nav={[{ id: "inbox", label: "Inbox", icon: <InboxIcon />, sections: [{ id: "open", label: "Open" }, { id: "done", label: "Done" }] }]}
        navEnd={[{ id: "settings", label: "Settings", icon: <SettingsIcon /> }]}
        activeId={place.id}
        activeSectionId={place.section}
        // Choosing an item without a section gives `undefined`: pick the item's first one.
        onNavigate={(id, section) => setPlace({ id, section: section ?? (id === "inbox" ? "open" : "") })}
        title="Inbox"
        contentWidth="medium"
      >
        <p className="text-sm">The page scrolls; the header stays.</p>
      </AppFrame>
    </div>
  )
}
