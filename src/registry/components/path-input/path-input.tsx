import * as React from "react"
import { FolderOpenIcon, LoaderCircleIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export type PathInputProps = {
  value: string
  onValueChange: (path: string) => void
  /** What the path points at; changes the default placeholder and the Browse label. */
  kind?: "file" | "directory"
  /**
   * Opens a chooser (a native dialog in Electron, a file input in a browser) and resolves to the chosen path,
   * or null/undefined if cancelled. Omit it to accept typed paths only; the Browse button is then hidden.
   */
  onBrowse?: () => Promise<string | null | undefined> | string | null | undefined
  ariaLabel: string
  placeholder?: string
  browseLabel?: string
  disabled?: boolean
  /** Message shown under the field, for example "Folder does not exist". */
  error?: string
  className?: string
}

/** Text field for a file or folder path, with an optional Browse button. Paths are shown in monospace and never normalised. */
export function PathInput({ value, onValueChange, kind = "file", onBrowse, ariaLabel, placeholder, browseLabel, disabled, error, className }: PathInputProps) {
  const [busy, setBusy] = React.useState(false)
  const label = browseLabel ?? (kind === "directory" ? "Choose folder" : "Choose file")

  const browse = async () => {
    if (!onBrowse) return
    setBusy(true)
    try {
      const picked = await onBrowse()
      if (picked) onValueChange(picked)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-center gap-2">
        <Input
          aria-label={ariaLabel}
          aria-invalid={error ? true : undefined}
          className="font-mono text-xs"
          spellCheck={false}
          autoComplete="off"
          value={value}
          placeholder={placeholder ?? (kind === "directory" ? "/path/to/folder" : "/path/to/file")}
          disabled={disabled}
          onChange={(e) => onValueChange(e.target.value)}
        />
        {onBrowse && (
          <Button type="button" variant="outline" disabled={disabled || busy} aria-busy={busy || undefined} onClick={browse}>
            {busy ? <LoaderCircleIcon data-icon="inline-start" className="animate-spin motion-reduce:animate-none" /> : <FolderOpenIcon data-icon="inline-start" />}
            {label}
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
