/**
 * File access policy. The renderer never sends a path. When the user picks a file in a native dialog,
 * the main process remembers the path under a random id and hands the renderer only that id.
 * Reads are possible only for ids it issued, so the renderer cannot reach any other file.
 */
import { randomUUID } from "node:crypto"
import { open } from "node:fs/promises"

import { AppError, MAX_READ_BYTES } from "../shared/contracts"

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
