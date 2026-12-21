import * as React from "react"
import { CircleCheckIcon, FileIcon, UploadCloudIcon, XIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { formatBytes } from "./format-bytes"

export type UploadItem = {
  id: string
  name: string
  /** Bytes. */
  size: number
  status?: "pending" | "uploading" | "done" | "error"
  /** 0-100, shown while `status` is "uploading". */
  progress?: number
  error?: string
}

export type FileRejection = {
  name: string
  reason: "type" | "size" | "count"
  message: string
}

export type FileUploadProps = {
  /** Files to list. The host owns this list and any upload work. */
  items: UploadItem[]
  /** Accepted browser `File`s that passed validation. */
  onAddFiles: (files: File[]) => void
  onRemove: (id: string) => void
  /** Same syntax as `<input accept>`: ".csv,text/csv,image/*". */
  accept?: string
  multiple?: boolean
  maxSizeBytes?: number
  /** Maximum total files, counting `items`. */
  maxFiles?: number
  /** Called with files that failed validation (they are also listed inline). */
  onReject?: (rejections: FileRejection[]) => void
  /**
   * Replaces the built-in file picker. Use it to open a native dialog (for example in
   * Electron) and then add the results to `items` yourself.
   */
  onBrowse?: () => void
  disabled?: boolean
  label?: string
  hint?: string
  className?: string
}

function matchesAccept(file: File, accept?: string) {
  if (!accept) return true
  const name = file.name.toLowerCase()
  return accept
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
    .some((token) => {
      if (token.startsWith(".")) return name.endsWith(token)
      if (token.endsWith("/*")) return file.type.toLowerCase().startsWith(token.slice(0, -1))
      return file.type.toLowerCase() === token
    })
}

/** Drag-and-drop zone with a browse button and a list of selected files. */
export function FileUpload({
  items,
  onAddFiles,
  onRemove,
  accept,
  multiple = true,
  maxSizeBytes,
  maxFiles,
  onReject,
  onBrowse,
  disabled = false,
  label = "Upload files",
  hint,
  className,
}: FileUploadProps) {
  const inputRef = React.useRef<HTMLInputElement>(null)
  const dragDepth = React.useRef(0)
  const [dragging, setDragging] = React.useState(false)
  const [rejections, setRejections] = React.useState<FileRejection[]>([])
  const hintId = React.useId()

  const browse = () => (onBrowse ? onBrowse() : inputRef.current?.click())

  const handleFiles = (incoming: File[]) => {
    const accepted: File[] = []
    const rejected: FileRejection[] = []
    let room = maxFiles === undefined ? Infinity : Math.max(0, maxFiles - items.length)
    const candidates = multiple ? incoming : incoming.slice(0, 1)

    for (const file of candidates) {
      if (!matchesAccept(file, accept)) {
        rejected.push({ name: file.name, reason: "type", message: `${file.name}: file type not allowed` })
      } else if (maxSizeBytes !== undefined && file.size > maxSizeBytes) {
        rejected.push({
          name: file.name,
          reason: "size",
          message: `${file.name}: larger than ${formatBytes(maxSizeBytes)}`,
        })
      } else if (room <= 0) {
        rejected.push({ name: file.name, reason: "count", message: `${file.name}: file limit reached` })
      } else {
        accepted.push(file)
        room--
      }
    }
    setRejections(rejected)
    if (rejected.length) onReject?.(rejected)
    if (accepted.length) onAddFiles(accepted)
  }

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div
        role="group"
        aria-label={label}
        aria-describedby={hint ? hintId : undefined}
        data-dragging={dragging || undefined}
        onDragEnter={(e) => {
          e.preventDefault()
          if (disabled) return
          dragDepth.current++
          setDragging(true)
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={() => {
          dragDepth.current = Math.max(0, dragDepth.current - 1)
          if (dragDepth.current === 0) setDragging(false)
        }}
        onDrop={(e) => {
          e.preventDefault()
          dragDepth.current = 0
          setDragging(false)
          if (!disabled) handleFiles(Array.from(e.dataTransfer.files))
        }}
        className={cn(
          "flex flex-col items-center gap-2 rounded-lg border border-dashed px-6 py-8 text-center transition-colors",
          "data-dragging:border-primary data-dragging:bg-primary/5",
          disabled && "opacity-50"
        )}
      >
        <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden>
          <UploadCloudIcon className="size-5" />
        </span>
        <p className="text-sm">
          <span className="font-medium">Drag and drop</span> files here, or
        </p>
        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={browse}>
          Browse files
        </Button>
        {hint && (
          <p id={hintId} className="text-xs text-muted-foreground">
            {hint}
          </p>
        )}
        <input
          ref={inputRef}
          type="file"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          onChange={(e) => {
            handleFiles(Array.from(e.target.files ?? []))
            e.target.value = ""
          }}
        />
      </div>

      {rejections.length > 0 && (
        <ul role="alert" className="flex flex-col gap-1 text-sm text-destructive">
          {rejections.map((r, i) => (
            <li key={`${r.name}-${i}`}>{r.message}</li>
          ))}
        </ul>
      )}

      {items.length > 0 && (
        <ul className="flex flex-col divide-y rounded-lg border">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 px-3 py-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground" aria-hidden>
                <FileIcon className="size-4" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-baseline gap-2">
                  <span className="truncate text-sm">{item.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{formatBytes(item.size)}</span>
                </div>
                {item.status === "uploading" && (
                  <Progress value={item.progress ?? 0} aria-label={`Uploading ${item.name}`} />
                )}
                {item.status === "error" && <span className="text-xs text-destructive">{item.error ?? "Upload failed"}</span>}
                {item.status === "done" && (
                  <span className="inline-flex items-center gap-1 text-xs text-success">
                    <CircleCheckIcon className="size-3" aria-hidden /> Uploaded
                  </span>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7"
                aria-label={`Remove ${item.name}`}
                onClick={() => onRemove(item.id)}
              >
                <XIcon />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
