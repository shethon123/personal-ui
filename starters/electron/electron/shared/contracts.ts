/**
 * IPC contracts shared by main, preload and renderer.
 *
 * Every request and response is described by a zod schema. The main process validates each
 * request before running a handler; the preload validates what it receives back. Types are
 * inferred from the schemas, so the runtime check and the compile-time type cannot disagree.
 */
import { z } from "zod"

// ---------------------------------------------------------------- shared values
export const ThemeSchema = z.enum(["light", "dark", "system"])
export type ThemeSetting = z.infer<typeof ThemeSchema>

export const LogLevelSchema = z.enum(["debug", "info", "warn", "error"])
export type LogLevel = z.infer<typeof LogLevelSchema>

export const LogEntrySchema = z.object({
  id: z.string(),
  time: z.string(),
  level: LogLevelSchema,
  source: z.enum(["main", "renderer"]),
  message: z.string(),
})
export type LogEntry = z.infer<typeof LogEntrySchema>

export const AppInfoSchema = z.object({
  name: z.string(),
  version: z.string(),
  platform: z.string(),
  runtime: z.literal("electron"),
  electron: z.string(),
  chrome: z.string(),
  node: z.string(),
})
export type AppInfo = z.infer<typeof AppInfoSchema>

/** What the renderer learns about a chosen file. It never sees the path: only this opaque id. */
export const OpenedFileSchema = z.object({
  fileId: z.uuid(),
  name: z.string(),
  size: z.number().int().nonnegative(),
})
export type OpenedFile = z.infer<typeof OpenedFileSchema>

export const CommandSchema = z.enum(["open-file", "command-palette"])
export type DesktopCommand = z.infer<typeof CommandSchema>

// ---------------------------------------------------------------- limits
export const MAX_READ_BYTES = 5 * 1024 * 1024
export const MAX_WRITE_BYTES = 10 * 1024 * 1024
export const MAX_LOG_MESSAGE = 2000

// ---------------------------------------------------------------- request/response channels
const Extensions = z
  .array(z.string().regex(/^[a-z0-9]{1,10}$/i))
  .max(20)

export const channels = {
  "app:info": { request: z.undefined(), response: AppInfoSchema },
  "dialog:openFile": { request: z.object({ extensions: Extensions.optional() }).optional(), response: OpenedFileSchema.nullable() },
  "dialog:saveFile": {
    request: z.object({ suggestedName: z.string().min(1).max(120), text: z.string().max(MAX_WRITE_BYTES), extensions: Extensions.optional() }),
    response: z.object({ name: z.string() }).nullable(),
  },
  "file:read": { request: z.object({ fileId: z.uuid() }), response: z.object({ text: z.string() }) },
  "theme:get": { request: z.undefined(), response: ThemeSchema },
  "theme:set": { request: ThemeSchema, response: z.undefined() },
  "log:get": { request: z.undefined(), response: z.array(LogEntrySchema) },
  "log:write": { request: z.object({ level: LogLevelSchema, message: z.string().min(1).max(MAX_LOG_MESSAGE) }), response: z.undefined() },
} as const

export type Channel = keyof typeof channels
export type Request<C extends Channel> = z.infer<(typeof channels)[C]["request"]>
export type Response<C extends Channel> = z.infer<(typeof channels)[C]["response"]>

// ---------------------------------------------------------------- main -> renderer events
export const events = {
  "theme:changed": ThemeSchema,
  "log:entry": LogEntrySchema,
  "menu:command": CommandSchema,
} as const
export type EventName = keyof typeof events
export type EventPayload<E extends EventName> = z.infer<(typeof events)[E]>

// ---------------------------------------------------------------- result envelope
export type ErrorCode = "INVALID_SENDER" | "INVALID_PAYLOAD" | "NOT_FOUND" | "FILE_TOO_LARGE" | "INTERNAL"
export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: { code: ErrorCode; message: string } }

/** Thrown by handlers to return a specific, safe error to the renderer. Any other error becomes INTERNAL. */
export class AppError extends Error {
  readonly code: ErrorCode
  constructor(code: ErrorCode, message: string) {
    super(message)
    this.name = "AppError"
    this.code = code
  }
}

// ---------------------------------------------------------------- the preload API (window.desktop)
export interface DesktopBridge {
  getInfo(): Promise<AppInfo>
  openFile(options?: { extensions?: string[] }): Promise<OpenedFile | null>
  readFile(fileId: string): Promise<string>
  saveFile(options: { suggestedName: string; text: string; extensions?: string[] }): Promise<{ name: string } | null>
  getTheme(): Promise<ThemeSetting>
  setTheme(theme: ThemeSetting): Promise<void>
  getLogs(): Promise<LogEntry[]>
  log(level: LogLevel, message: string): Promise<void>
  onThemeChange(listener: (theme: ThemeSetting) => void): () => void
  onLog(listener: (entry: LogEntry) => void): () => void
  onCommand(listener: (command: DesktopCommand) => void): () => void
}
