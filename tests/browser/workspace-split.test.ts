/** workspace-split-01: pixel minimums, the user-resize flag and the stacked case. */
import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"
import { log, mount, type Page } from "./fixtures/harness.ts"

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

const split = async (props: Record<string, unknown> = {}, width = 720, viewport = 1100) => {
  const page = await mount(catalog, "split", { id: "t", primary: "Primary", secondary: "Secondary", record: ["onLayoutChanged"], ...props }, width, { viewport: { width: viewport, height: 800 } })
  await page.locator("[data-slot=resizable-panel]").nth(1).waitFor({ state: "attached" }) // it may start collapsed
  return page
}
const size = async (page: Page, pane: number, side: "width" | "height" = "width") => Math.round((await page.locator("[data-slot=resizable-panel]").nth(pane).boundingBox())[side])
const drag = async (page: Page, key: string, times = 1) => {
  await page.getByRole("separator", { name: "Resize panes" }).focus()
  for (let i = 0; i < times; i++) await page.keyboard.press(key)
}
const flags = async (page: Page) => (await log(page)).map((args) => (args[1] as { isUserInteraction: boolean }).isUserInteraction)

describe.concurrent("workspace-split-01", () => {
  it("holds pixel minimums on both panes in a 720px window", async ({ expect }) => {
    const page = await split({ minPrimarySize: "320px", minSecondarySize: "300px", secondaryCollapsible: false }, 720)
    await drag(page, "ArrowRight", 20)
    await expect.poll(() => size(page, 1), { timeout: 2000 }).toBe(300)
    await drag(page, "ArrowLeft", 20)
    await expect.poll(() => size(page, 0), { timeout: 2000 }).toBe(320)
  })

  it("lets the pane be reopened where the pixel minimums do not fit together", async ({ expect }) => {
    const page = await split({ minPrimarySize: "320px", minSecondarySize: "240px", defaultSecondaryCollapsed: true }, 400)
    await page.getByRole("button", { name: "Show details" }).click()
    await expect.poll(() => size(page, 1), { timeout: 2000 }).toBeGreaterThan(0)
    await page.getByRole("button", { name: "Hide details" }).waitFor()
  })

  it("still reads a number as percent", async ({ expect }) => {
    const page = await split({ minSecondarySize: 40, secondaryCollapsible: false }, 700)
    await drag(page, "ArrowRight", 20)
    await expect.poll(async () => Math.abs((await size(page, 1)) - 280)).toBeLessThanOrEqual(2)
  })

  it("marks a drag, a key and its own toggle as the user's, and nothing else", async ({ expect }) => {
    const page = await split()
    await page.waitForTimeout(200)
    expect(await flags(page)).not.toContain(true)
    await drag(page, "ArrowLeft")
    await expect.poll(async () => (await flags(page)).at(-1)).toBe(true)
    const before = (await flags(page)).length
    await page.getByRole("button", { name: "Hide details" }).click()
    await expect.poll(async () => (await flags(page)).length).toBeGreaterThan(before)
    expect((await flags(page)).at(-1)).toBe(true)
  })

  it("does not apply a width in pixels as a height when the panes stack on a narrow screen", async ({ expect }) => {
    const page = await split({ minSecondarySize: "300px", secondaryCollapsible: false, defaultSecondarySize: 30 }, 400, 500)
    expect(await page.getByRole("separator").getAttribute("aria-orientation")).toBe("horizontal")
    await drag(page, "ArrowDown", 30)
    // The 20% default of a 400px high split.
    await expect.poll(() => size(page, 1, "height")).toBeLessThan(100)
  })
})
