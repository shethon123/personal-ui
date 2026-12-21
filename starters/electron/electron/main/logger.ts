/** In-memory ring buffer plus a JSON-lines log file. Every entry is also passed to `onEntry` (for the renderer). */
import { appendFileSync, mkdirSync, renameSync, statSync } from "node:fs"
import { dirname } from "node:path"

import type { LogEntry, LogLevel } from "../shared/contracts"

export type LoggerOptions = {
  filePath: string
  capacity?: number
  /** Rotate the file once at startup if it is larger than this. */
  maxFileBytes?: number
  onEntry?: (entry: LogEntry) => void
}

export function createLogger({ filePath, capacity = 500, maxFileBytes = 1_000_000, onEntry }: LoggerOptions) {
  mkdirSync(dirname(filePath), { recursive: true })
  try {
    if (statSync(filePath).size > maxFileBytes) renameSync(filePath, `${filePath}.1`)
  } catch {
    // no existing log file
  }

  const buffer: LogEntry[] = []
  let counter = 0

  const write = (level: LogLevel, message: string, source: LogEntry["source"] = "main"): LogEntry => {
    const entry: LogEntry = { id: `${source}-${++counter}`, time: new Date().toISOString(), level, source, message }
    buffer.push(entry)
    if (buffer.length > capacity) buffer.shift()
    try {
      appendFileSync(filePath, `${JSON.stringify(entry)}\n`)
    } catch {
      // logging must never crash the app
    }
    onEntry?.(entry)
    return entry
  }

  return {
    write,
    debug: (m: string) => write("debug", m),
    info: (m: string) => write("info", m),
    warn: (m: string) => write("warn", m),
    error: (m: string) => write("error", m),
    entries: (): LogEntry[] => [...buffer],
  }
}
export type Logger = ReturnType<typeof createLogger>
