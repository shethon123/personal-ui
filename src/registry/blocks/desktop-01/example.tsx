import { useEffect, useState } from "react"

import { CommandPalette, DesktopProvider, LogPanel, StatusBar, useDesktop, type LogEntry } from "@/registry/blocks/desktop-01"

function Screen() {
  const desktop = useDesktop() // a browser adapter by default; in Electron, pass the adapter to DesktopProvider
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [fileName, setFileName] = useState("No file open")

  useEffect(() => desktop.onLog((entry) => setLogs((l) => [...l, entry])), [desktop])

  const open = async () => {
    const file = await desktop.openFile({ extensions: ["txt"] }) // null if the user cancels
    if (file) {
      setFileName(file.name)
      desktop.log("info", `Opened ${file.name} (${file.size} bytes)`)
    }
  }

  return (
    <div className="flex h-96 flex-col">
      <div className="min-h-0 flex-1">
        <LogPanel entries={logs} onClear={() => setLogs([])} />
      </div>
      <StatusBar start={[{ id: "file", label: fileName }]} end={[{ id: "runtime", label: desktop.runtime }]} />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} commands={[{ id: "open", label: "Open file...", onSelect: () => void open() }]} />
    </div>
  )
}

/** Desktop shell pieces that work in the browser and in Electron through one adapter. */
export function Example() {
  return (
    <DesktopProvider>
      <Screen />
    </DesktopProvider>
  )
}
