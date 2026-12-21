import { useEffect, useState } from "react"
import { FileTextIcon, FolderOpenIcon, MonitorIcon, SunMoonIcon } from "lucide-react"

import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import {
  CommandPalette,
  DesktopProvider,
  LogPanel,
  StatusBar,
  useDesktop,
  type LogEntry,
  type OpenedFile,
  type PaletteCommand,
} from "@/registry/blocks/desktop-01"
import { EmptyState } from "@/registry/blocks/feedback-01"
import { WorkspacePane, WorkspaceSplit } from "@/registry/layouts/workspace-split-01"
import { DensityToggle } from "@/catalog/DensityToggle"
import { ThemeToggle } from "@/catalog/ThemeToggle"

const formatSize = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`)

function Shell() {
  const desktop = useDesktop()
  const { resolvedTheme, setTheme } = useTheme()
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [file, setFile] = useState<{ name: string; size: number; preview: string } | null>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    let live = true
    void desktop.getLogs().then((l) => live && setLogs(l))
    const off = desktop.onLog((e) => setLogs((l) => [...l, e]))
    desktop.log("info", `Started in ${desktop.runtime} mode`)
    return () => {
      live = false
      off()
    }
  }, [desktop])

  const openFile = async () => {
    const opened: OpenedFile | null = await desktop.openFile({ extensions: ["txt", "csv", "json", "md"] })
    if (!opened) return desktop.log("info", "Open file cancelled")
    try {
      const text = await opened.read()
      setFile({ name: opened.name, size: opened.size, preview: text.split("\n").slice(0, 20).join("\n") })
      desktop.log("info", `Opened ${opened.name} (${formatSize(opened.size)})`)
    } catch (err) {
      desktop.log("error", `Could not read ${opened.name}: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const commands: PaletteCommand[] = [
    { id: "open", label: "Open file...", group: "File", shortcut: "Ctrl O", onSelect: () => void openFile() },
    { id: "theme", label: `Switch to ${resolvedTheme === "dark" ? "light" : "dark"} theme`, group: "View", onSelect: () => setTheme(resolvedTheme === "dark" ? "light" : "dark") },
    { id: "clear", label: "Clear log", group: "View", onSelect: () => setLogs([]) },
  ]

  return (
    <div className="flex h-svh flex-col gap-3 p-3">
      <header className="flex min-h-10 flex-wrap items-center gap-2 px-1">
        <h1 className="text-sm font-medium">desktop-01</h1>
        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setPaletteOpen(true)}>
            Commands <kbd className="ml-1 rounded border bg-muted px-1.5 font-mono text-[10px]">Ctrl K</kbd>
          </Button>
          <DensityToggle />
          <ThemeToggle />
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card">
        <div className="min-h-0 flex-1">
          <WorkspaceSplit
            id="desktop-preview"
            orientation="vertical"
            stackOnMobile={false}
            defaultSecondarySize={38}
            secondaryLabel="log"
            primary={
              <WorkspacePane
                title={file ? file.name : "Document"}
                actions={
                  <Button size="sm" variant="outline" onClick={() => void openFile()}>
                    <FolderOpenIcon /> Open file
                  </Button>
                }
              >
                {file ? (
                  <pre className="font-mono text-xs leading-relaxed">{file.preview || "(empty file)"}</pre>
                ) : (
                  <EmptyState title="No file open" description="Open a text, CSV, JSON or Markdown file to preview it." icon={<FileTextIcon />}>
                    <Button size="sm" onClick={() => void openFile()}>
                      Open file
                    </Button>
                  </EmptyState>
                )}
              </WorkspacePane>
            }
            secondary={<LogPanel entries={logs} onClear={() => setLogs([])} />}
          />
        </div>
        <StatusBar
          start={[{ id: "file", label: file ? `${file.name} · ${formatSize(file.size)}` : "No file open" }]}
          end={[
            { id: "runtime", label: desktop.runtime === "electron" ? "Desktop" : "Browser", icon: <MonitorIcon /> },
            { id: "theme", label: resolvedTheme, icon: <SunMoonIcon />, onSelect: () => setTheme(resolvedTheme === "dark" ? "light" : "dark") },
            { id: "logs", label: `${logs.length} log entries`, tone: logs.some((l) => l.level === "error") ? "error" : "default" },
          ]}
        />
      </div>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} commands={commands} />
    </div>
  )
}

export function Desktop01Preview() {
  return (
    <DesktopProvider>
      <Shell />
    </DesktopProvider>
  )
}
