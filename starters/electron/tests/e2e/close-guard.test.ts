import { afterEach, describe, expect, it } from "vitest"

import { launchApp, messageBoxes, stubMessageBox, type Launched } from "./helpers"

// A page with unsaved work says so with `beforeunload`; the main process then has to ask the person.
let ctx: Launched | undefined
afterEach(async () => {
  // Not `app.close()`: it would wait for ever on a window that refuses to close.
  await ctx?.app.evaluate(({ app }) => app.exit(0)).catch(() => {})
  ctx = undefined
})

const CANCEL = 0
const DISCARD = 1

/** Starts the app, optionally with pending work in the page. */
async function start(dirty: boolean, choice = CANCEL) {
  ctx = await launchApp()
  await stubMessageBox(ctx.app, choice)
  // Chromium only honours `beforeunload` after the person has used the page.
  await ctx.page.mouse.click(1, 1)
  await ctx.page.evaluate((guard) => {
    ;(window as unknown as { marker: string }).marker = "unsaved text"
    if (guard) window.addEventListener("beforeunload", (e) => e.preventDefault())
  }, dirty)
  return ctx
}

const closeWindow = ({ app }: Launched) => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close())
const reload = ({ app }: Launched) => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.reload())
const marker = ({ page }: Launched) => page.evaluate(() => (window as unknown as { marker?: string }).marker ?? null)
const settle = () => new Promise((resolve) => setTimeout(resolve, 500))
/** Resolves when the app's process ends. */
const exited = ({ app }: Launched) => new Promise<void>((resolve) => app.process().once("exit", () => resolve()))

describe("closing with unsaved work", () => {
  it("closes without asking when nothing is pending", async () => {
    const run = await start(false)
    const closed = run.page.waitForEvent("close", { timeout: 10_000 })
    // The stub answers Cancel, so a question would show as a window that stays.
    await closeWindow(run)
    await closed
  })

  it("asks, with Cancel as the default, and keeps the window and the work on Cancel", async () => {
    const run = await start(true)
    await closeWindow(run)
    await expect.poll(() => messageBoxes(run.app)).toHaveLength(1)
    expect((await messageBoxes(run.app))[0]).toMatchObject({ message: "Discard unsaved changes?", buttons: ["Cancel", "Discard changes"], defaultId: 0, cancelId: 0 })
    await settle()
    expect(run.page.isClosed()).toBe(false)
    expect(await marker(run)).toBe("unsaved text")
  })

  // With the real dialog, another close request (a second click on the close button, or quit) arrives while the question is
  // open, and unless it is refused the window closes once the question is answered, even with Cancel. A stub cannot make
  // Electron do that last part, so this checks that the request is refused.
  it.each(["close", "quit"] as const)("refuses a %s that is asked for while the question is open", async (again) => {
    const run = await start(true)
    await run.app.evaluate(({ app, BrowserWindow, dialog }, how) => {
      const g = globalThis as { __refused?: boolean[] }
      const refused: boolean[] = (g.__refused = [])
      const win = BrowserWindow.getAllWindows()[0]
      let asking = false
      // Added after the app's own listeners, so it sees what they decided.
      win.on("close", (event) => asking && refused.push(event.defaultPrevented))
      dialog.showMessageBoxSync = (() => {
        if (!asking) {
          asking = true
          if (how === "quit") app.quit()
          else win.close()
          asking = false
        }
        return 0 // Cancel
      }) as typeof dialog.showMessageBoxSync
    }, again)
    await closeWindow(run)
    await expect.poll(() => run.app.evaluate(() => (globalThis as { __refused?: boolean[] }).__refused)).toEqual([true])
    await settle()
    expect(await marker(run)).toBe("unsaved text")
  })

  it("closes on Discard", async () => {
    const run = await start(true, DISCARD)
    const closed = run.page.waitForEvent("close", { timeout: 10_000 })
    await closeWindow(run)
    await closed
  })

  it("stays open when quitting is cancelled, and quits on Discard", async () => {
    const run = await start(true)
    await run.app.evaluate(({ app }) => app.quit())
    await expect.poll(() => messageBoxes(run.app)).toHaveLength(1)
    await settle()
    expect(await marker(run)).toBe("unsaved text")

    await stubMessageBox(run.app, DISCARD)
    const gone = exited(run)
    await run.app.evaluate(({ app }) => app.quit())
    await gone
  })

  it("keeps the page when a reload is cancelled, and reloads on Discard", async () => {
    const run = await start(true)
    await reload(run)
    await expect.poll(() => messageBoxes(run.app)).toHaveLength(1)
    await settle()
    expect(await marker(run)).toBe("unsaved text")

    await stubMessageBox(run.app, DISCARD)
    await reload(run)
    await expect.poll(() => marker(run)).toBeNull()
    expect(await messageBoxes(run.app)).toHaveLength(2)
  })
})
