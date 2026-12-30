import { _electron as electron, type ElectronApplication, type Page } from "playwright-core"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

export const projectRoot = resolve(import.meta.dirname, "../..")

export type Launched = { app: ElectronApplication; page: Page; userData: string }

/**
 * Starts the built app with its own empty profile and a hidden window, so nothing appears on screen and
 * no real user data is touched. `executablePath` launches a packaged build instead of `electron .`.
 */
export async function launchApp(options: { userData?: string; executablePath?: string } = {}): Promise<Launched> {
  const userData = options.userData ?? mkdtempSync(join(tmpdir(), "desktop-e2e-"))
  const app = await electron.launch({
    ...(options.executablePath ? { executablePath: options.executablePath } : { args: ["."], cwd: projectRoot }),
    env: { ...process.env, E2E_HIDE_WINDOW: "1", E2E_USER_DATA: userData } as Record<string, string>,
  })
  const page = await app.firstWindow()
  await page.waitForSelector("#root > *")
  return { app, page, userData }
}

/** Replace the native open dialog in the main process with one that returns `filePath` (or cancels). */
export async function stubOpenDialog(app: ElectronApplication, filePath: string | null) {
  await app.evaluate(({ dialog }, p) => {
    dialog.showOpenDialog = (async () => ({ canceled: p === null, filePaths: p === null ? [] : [p] })) as typeof dialog.showOpenDialog
  }, filePath)
}

/** Replace the native save dialog in the main process with one that returns `filePath` (or cancels). */
export async function stubSaveDialog(app: ElectronApplication, filePath: string | null) {
  await app.evaluate(({ dialog }, p) => {
    ;(globalThis as { __saveOptions?: unknown }).__saveOptions = undefined
    dialog.showSaveDialog = (async (...args: unknown[]) => {
      ;(globalThis as { __saveOptions?: unknown }).__saveOptions = args[args.length - 1]
      return { canceled: p === null, filePath: p ?? undefined }
    }) as unknown as typeof dialog.showSaveDialog
  }, filePath)
}

/**
 * Replace the native message box that blocks the main process with one that records its options and answers with button
 * `choice`. The real one would wait for a person.
 */
export async function stubMessageBox(app: ElectronApplication, choice: number) {
  await app.evaluate(({ dialog }, answer) => {
    const g = globalThis as { __messageBoxes?: unknown[] }
    g.__messageBoxes ??= []
    dialog.showMessageBoxSync = ((...args: unknown[]) => {
      g.__messageBoxes!.push(args[args.length - 1])
      return answer
    }) as typeof dialog.showMessageBoxSync
  }, choice)
}

/** The options of every message box since the first `stubMessageBox`. */
export const messageBoxes = (app: ElectronApplication) => app.evaluate(() => (globalThis as { __messageBoxes?: unknown[] }).__messageBoxes ?? [])

/** The options the page's last save request passed to the save dialog. */
export const lastSaveOptions = (app: ElectronApplication) => app.evaluate(() => (globalThis as { __saveOptions?: { defaultPath?: string } }).__saveOptions)

/** Run a desktop API call in the page and return either its value or the error message it rejected with. */
export async function call(page: Page, expression: string): Promise<{ ok: true; value: unknown } | { ok: false; message: string }> {
  return page.evaluate(async (code) => {
    try {
      return { ok: true as const, value: await new Function("desktop", `return (${code})`)((window as unknown as { desktop: unknown }).desktop) }
    } catch (e) {
      return { ok: false as const, message: e instanceof Error ? e.message : String(e) }
    }
  }, expression)
}
