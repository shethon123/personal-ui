import { FileTextIcon } from "lucide-react"

import { CommandStage } from "@/registry/layouts/command-stage-01/command-stage"

const notes = [
  { id: "plan", title: "Launch plan", text: "Three steps, two owners." },
  { id: "ideas", title: "Ideas", text: "Everything that did not fit yet." },
]

/** A floating launcher. Use `presentation="window"` to fill the area, and leave out `renderPreview` for results only. */
export function Example() {
  return (
    <div className="h-svh">
      <CommandStage
        label="Search notes"
        placeholder="Find a note"
        presentation="panel"
        panel={{ width: 720, maxHeight: 440, position: "top" }}
        items={notes.map((n) => ({
          id: n.id,
          label: n.title,
          icon: <FileTextIcon />,
          group: "Notes",
          // The first action runs on Enter or click; all of them are in the Actions menu.
          actions: [
            { id: "open", label: "Open", onSelect: () => console.log("open", n.id) },
            { id: "copy", label: "Copy text", shortcut: "alt+c", onSelect: () => void navigator.clipboard.writeText(n.text).catch(() => console.error("Could not copy")) },
          ],
        }))}
        renderPreview={(item) => <p className="p-4 text-sm">{notes.find((n) => n.id === item.id)?.text}</p>}
        onDismiss={() => console.log("hide the launcher")}
      />
    </div>
  )
}
