import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- playwright-core is borrowed at run time, without types
type Page = any
let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

async function open(props: Record<string, unknown> = {}) {
  const page = await catalog.open(`preview/app-toolbar?p=${encodeURIComponent(JSON.stringify(props))}`)
  await page.getByRole("toolbar").waitFor()
  return page
}
const focused = (page: Page): Promise<string> => page.evaluate(() => document.activeElement?.getAttribute("aria-label") || document.activeElement?.textContent || "")
const press = async (page: Page, key: string, expected: string, expect: typeof import("vitest").expect) => {
  await page.keyboard.press(key)
  await expect.poll(() => focused(page), { message: key }).toBe(expected)
}

describe.concurrent("app-toolbar", () => {
  it("is one Tab stop", async ({ expect }) => {
    const page = await open({ end: true })
    await press(page, "Tab", "Save", expect)
    await press(page, "Tab", "Find in document", expect)
    await press(page, "Shift+Tab", "Save", expect)
  })

  it("moves with the arrows, Home and End, and remembers where it was", async ({ expect }) => {
    const page = await open({ end: true })
    await press(page, "Tab", "Save", expect)
    await press(page, "ArrowRight", "Bold", expect)
    await press(page, "End", "Delete", expect)
    await press(page, "ArrowRight", "Save", expect)
    await press(page, "ArrowLeft", "Delete", expect)
    await press(page, "Home", "Save", expect)
    await press(page, "ArrowRight", "Bold", expect)
    await press(page, "Tab", "Find in document", expect)
    await press(page, "Shift+Tab", "Bold", expect)
  })

  it("leaves the arrow keys, Home and End to a field in `end`", async ({ expect }) => {
    const page = await open({ end: true })
    const field = page.getByRole("textbox", { name: "Find in document" })
    await field.click()
    for (const key of ["ArrowLeft", "ArrowRight", "Home", "End"]) await press(page, key, "Find in document", expect)
    await field.pressSequentially("abc")
    for (const key of ["Home", "ArrowLeft", "End", "ArrowRight"]) await press(page, key, "Find in document", expect)
    await page.keyboard.press("Home")
    await page.keyboard.type("x")
    expect(await field.inputValue()).toBe("xabc")
  })

  it("keeps the focus on an action that becomes disabled", async ({ expect }) => {
    const page = await open()
    await press(page, "Tab", "Save", expect)
    await page.keyboard.press("Enter")
    const save = page.getByRole("button", { name: "Save" })
    await expect.poll(() => save.evaluate((el: HTMLButtonElement) => el.disabled || el.getAttribute("aria-disabled") === "true")).toBe(true)
    expect(await focused(page)).toBe("Save")
    await press(page, "ArrowRight", "Bold", expect)
    await press(page, "ArrowLeft", "Save", expect)
  })

  it("centres the separators", async ({ expect }) => {
    const page = await open()
    const middle = async (locator: Page) => {
      const box = await locator.boundingBox()
      return box.y + box.height / 2
    }
    const centre = await middle(page.getByRole("button", { name: "Bold" }))
    for (const separator of await page.getByRole("separator").all()) expect(Math.abs((await middle(separator)) - centre)).toBeLessThanOrEqual(1)
  })

  it("sizes the actions, with today's small size as the default", async ({ expect }) => {
    for (const [size, height] of [[undefined, 28], ["default", 32], ["lg", 36]] as const) {
      const page = await open(size ? { size } : {})
      for (const name of ["Save", "Bold"]) expect((await page.getByRole("button", { name }).boundingBox()).height, `${size} ${name}`).toBe(height)
    }
  })

  it("shrinks the field in `end` instead of overflowing a narrow bar", async ({ expect }) => {
    const page = await open({ size: "lg", end: true })
    await page.setViewportSize({ width: 420, height: 600 })
    const bar = page.locator("div:has(> [role=toolbar])").first()
    await expect.poll(() => bar.evaluate((el: Element) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
  })

  it("shows the tooltip of an action", async () => {
    const page = await open()
    await page.getByRole("button", { name: "Bold" }).hover()
    await page.locator("[data-slot=tooltip-content]", { hasText: "Bold" }).waitFor()
  })
})
