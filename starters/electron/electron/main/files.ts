/**
 * File access policy. The renderer never sends a path. When the user picks a file in a native dialog,
 * the main process remembers the path under a random id and hands the renderer only that id.
 * Reads are possible only for ids it issued, so the renderer cannot reach any other file.
 */
import { randomUUID } from "node:crypto"
import { open, rename, rm, writeFile } from "node:fs/promises"
import { basename } from "node:path"

import { AppError, MAX_READ_BYTES, MAX_WRITE_BYTES } from "../shared/contracts"

export function createFileRegistry(limit = 100) {
  const paths = new Map<string, string>()
  return {
    authorize(filePath: string): string {
      const id = randomUUID()
      paths.set(id, filePath)
      if (paths.size > limit) paths.delete(paths.keys().next().value as string) // forget the oldest
      return id
    },
    resolve: (id: string) => paths.get(id),
  }
}
export type FileRegistry = ReturnType<typeof createFileRegistry>

/** Read an authorized file as UTF-8, refusing anything larger than `maxBytes` (never loads more than that). */
export async function readAuthorizedText(registry: FileRegistry, fileId: string, maxBytes = MAX_READ_BYTES): Promise<string> {
  const filePath = registry.resolve(fileId)
  if (!filePath) throw new AppError("NOT_FOUND", "That file is no longer available. Open it again.")
  let handle
  try {
    handle = await open(filePath, "r")
  } catch {
    throw new AppError("NOT_FOUND", "That file could not be opened. It may have been moved or deleted.")
  }
  try {
    const stat = await handle.stat()
    if (!stat.isFile()) throw new AppError("NOT_FOUND", "That is not a regular file.")
    const buffer = Buffer.alloc(maxBytes + 1)
    const { bytesRead } = await handle.read(buffer, 0, maxBytes + 1, 0)
    if (bytesRead > maxBytes) throw new AppError("FILE_TOO_LARGE", `That file is larger than ${Math.round(maxBytes / 1048576)} MB.`)
    return buffer.subarray(0, bytesRead).toString("utf8")
  } finally {
    await handle.close()
  }
}

/**
 * A file name that is safe to offer in a save dialog: no folders, no characters Windows rejects, no control
 * characters, and never empty. The user still chooses the real location in the dialog.
 */
export function safeFileName(name: string, fallback = "download.txt"): string {
  const base = basename(name.replace(/\\/g, "/"))
    // eslint-disable-next-line no-control-regex
    .replace(/[<>:"/|?*\u0000-\u001f]/g, "_")
    .replace(/^[. ]+|[. ]+$/g, "")
  return base.slice(0, 100) || fallback
}

/** Write text to a path the user chose in a save dialog. The write is atomic: a failure never leaves half a file. */
export async function writeText(filePath: string, text: string, maxBytes = MAX_WRITE_BYTES): Promise<void> {
  if (Buffer.byteLength(text, "utf8") > maxBytes) throw new AppError("FILE_TOO_LARGE", `That is more than ${Math.round(maxBytes / 1048576)} MB.`)
  const temp = `${filePath}.${randomUUID().slice(0, 8)}.tmp`
  try {
    await writeFile(temp, text, { encoding: "utf8", flag: "wx" })
    await rename(temp, filePath)
  } catch {
    await rm(temp, { force: true }).catch(() => undefined)
    throw new AppError("INTERNAL", "That file could not be saved. Check the location and try again.")
  }
}
