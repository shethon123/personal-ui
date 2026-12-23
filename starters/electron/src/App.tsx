import { useCallback, useEffect, useState } from "react"
import { FileTextIcon, FolderOpenIcon, MonitorIcon, SunMoonIcon } from "lucide-react"

import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { CommandPalette, type PaletteCommand } from "@/registry/components/command-palette/command-palette"
import type { DesktopInfo, LogEntry } from "@/registry/components/desktop-adapter/desktop-adapter-types"
import { useDesktop } from "@/registry/components/desktop-adapter/use-desktop"
import { EmptyState } from "@/registry/components/empty-state/empty-state"
import { ErrorPanel } from "@/registry/components/error-panel/error-panel"
import { LogPanel } from "@/registry/components/log-panel/log-panel"
import { StatusBar } from "@/registry/components/status-bar/status-bar"
import { WorkspacePane, WorkspaceSplit } from "@/registry/layouts/workspace-split-01"

type OpenFile = { name: string; size: number; preview: string }

const MAX_PREVIEW_LINES = 200
const formatSize = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`)

/** Merge two log lists by id, oldest first. */
const mergeLogs = (a: LogEntry[], b: LogEntry[]) =>
  [...new Map([...a, ...b].map((e) => [e.id, e])).values()].sort((x, y) => x.time.localeCompare(y.time) || x.id.localeCompare(y.id))

export default function App() {
  const desktop = useDesktop()
  const { resolvedTheme, setTheme } = useTheme()
  const [info, setInfo] = useState<DesktopInfo | null>(null)
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [file, setFile] = useState<OpenFile | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)

  // The host owns the saved theme: load it, and follow changes made from the native menu.
  useEffect(() => {
    let live = true
    void desktop.getTheme().then((t) => live && setTheme(t))
    const off = desktop.onThemeChange(setTheme)
    return () => {
      live = false
      off()
    }
  }, [desktop, setTheme])

  useEffect(() => {
    let live = true
    void desktop.getInfo().then((i) => live && setInfo(i))
    const off = desktop.onLog((entry) => setLogs((l) => mergeLogs(l, [entry])))
    void desktop.getLogs().then((l) => live && setLogs((cur) => mergeLogs(cur, l)))
    return () => {
      live = false
      off()
    }
  }, [desktop])

  const openFile = useCallback(async () => {
    setError(null)
    try {
      const opened = await desktop.openFile({ extensions: ["txt", "csv", "json", "md", "log"] })
      if (!opened) return
      const text = await opened.read()
      setFile({ name: opened.name, size: opened.size, preview: text.split("\n").slice(0, MAX_PREVIEW_LINES).join("\n") })
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      setError(message)
      desktop.log("error", `Open file failed: ${message}`)
    }
  }, [desktop])

  // Commands from the native menu (File > Open File..., View > Command Palette...)
  useEffect(
    () =>
      desktop.onCommand((command) => {
        if (command === "open-file") void openFile()
        else setPaletteOpen(true)
      }),
    [desktop, openFile],
  )

  const toggleTheme = () => {
    const next = resolvedTheme === "dark" ? "light" : "dark"
    setTheme(next)
    void desktop.setTheme(next)
  }

  const commands: PaletteCommand[] = [
    { id: "open", label: "Open file...", group: "File", shortcut: "Ctrl O", onSelect: () => void openFile() },
    { id: "theme", label: `Switch to ${resolvedTheme === "dark" ? "light" : "dark"} theme`, group: "View", onSelect: toggleTheme },
    { id: "clear", label: "Clear log view", group: "View", onSelect: () => setLogs([]) },
  ]

  return (
    <div className="flex h-svh flex-col bg-background text-foreground">
      <div className="min-h-0 flex-1 p-3 pb-0">
        <div className="h-full overflow-hidden rounded-xl border bg-card">
          <WorkspaceSplit
            id="main"
            orientation="vertical"
            stackOnMobile={false}
            defaultSecondarySize={34}
            secondaryLabel="log"
            primary={
              <WorkspacePane
                title={file?.name ?? "Document"}
                actions={
                  <Button size="sm" variant="outline" onClick={() => void openFile()}>
                    <FolderOpenIcon /> Open file
                  </Button>
                }
              >
                {error ? (
                  <ErrorPanel title="Could not open the file" message={error} onRetry={() => void openFile()} retryLabel="Choose another file" />
                ) : file ? (
                  <pre className="font-mono text-xs leading-relaxed">{file.preview || "(empty file)"}</pre>
                ) : (
                  <EmptyState
                    title="No file open"
                    description={info ? `${info.name} ${info.version} on ${info.platform}. Open a text file to preview it.` : "Open a text file to preview it."}
                    icon={<FileTextIcon />}
                  >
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
      </div>
      <StatusBar
        className="mt-3"
        start={[{ id: "file", label: file ? `${file.name} · ${formatSize(file.size)}` : "No file open" }]}
        end={[
          { id: "runtime", label: desktop.runtime === "electron" ? "Desktop" : "Browser", icon: <MonitorIcon /> },
          { id: "theme", label: resolvedTheme, icon: <SunMoonIcon />, onSelect: toggleTheme },
          { id: "logs", label: `${logs.length} log entries`, tone: logs.some((l) => l.level === "error") ? "error" : "default" },
        ]}
      />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} commands={commands} />
    </div>
  )
}
