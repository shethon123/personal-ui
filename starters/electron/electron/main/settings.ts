/** Small JSON settings store: schema-validated on read, atomic on write, defaults on any problem. */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"
import { z } from "zod"

import { ThemeSchema } from "../shared/contracts"

const SettingsSchema = z.object({
  theme: ThemeSchema.default("system"),
  window: z
    .object({
      width: z.number().int().min(400).max(20000),
      height: z.number().int().min(300).max(20000),
      x: z.number().int().optional(),
      y: z.number().int().optional(),
    })
    .optional(),
})
export type Settings = z.infer<typeof SettingsSchema>

export function createSettingsStore(filePath: string) {
  const load = (): Settings => {
    try {
      return SettingsSchema.parse(JSON.parse(readFileSync(filePath, "utf8")))
    } catch {
      return SettingsSchema.parse({}) // missing, unreadable or invalid: start from defaults
    }
  }
  let state = load()
  return {
    get: (): Settings => state,
    update(patch: Partial<Settings>) {
      state = SettingsSchema.parse({ ...state, ...patch })
      mkdirSync(dirname(filePath), { recursive: true })
      const tmp = `${filePath}.tmp`
      writeFileSync(tmp, JSON.stringify(state, null, 2))
      renameSync(tmp, filePath) // atomic replace: a crash never leaves a half-written file
    },
  }
}
export type SettingsStore = ReturnType<typeof createSettingsStore>
