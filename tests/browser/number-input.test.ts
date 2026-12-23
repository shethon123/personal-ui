import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

/** The demo starts at 8, from 1 to 64. */
async function field(props: Record<string, unknown> = {}, context = {}) {
  const query = new URLSearchParams({ state: "default", theme: "light", density: "comfortable", p: JSON.stringify(props) })
  const page = await catalog.open(`preview/number-input?${query}`, context)
  const input = page.getByRole("spinbutton", { name: "Worker count" })
  await input.waitFor()
  return { page, input, up: page.getByRole("button", { name: "Increase Worker count" }), down: page.getByRole("button", { name: "Decrease Worker count" }) }
}

describe.concurrent("number-input", () => {
  it("steps with the buttons and arrow keys, by ten with Shift, within its limits", async ({ expect }) => {
    const { page, input, up, down } = await field()
    await up.click()
    await expect.poll(() => input.inputValue()).toBe("9")
    await down.click()
    await input.focus()
    await page.keyboard.press("ArrowUp")
    await page.keyboard.press("Shift+ArrowUp")
    await expect.poll(() => input.inputValue()).toBe("19")
    expect(await input.getAttribute("aria-valuenow")).toBe("19")
    for (let i = 0; i < 5; i++) await page.keyboard.press("Shift+ArrowUp")
    await expect.poll(() => input.inputValue()).toBe("64")
    expect(await up.isDisabled()).toBe(true)
    for (let i = 0; i < 7; i++) await page.keyboard.press("Shift+ArrowDown")
    await expect.poll(() => input.inputValue()).toBe("1")
    expect(await down.isDisabled()).toBe(true)
  })

  it("reports what is typed as it is, and limits it on blur", async ({ expect }) => {
    const { input } = await field({ min: 10 })
    await input.fill("5")
    expect(await input.getAttribute("aria-valuenow")).toBe("5")
    await input.fill("999")
    expect(await input.inputValue()).toBe("999")
    expect(await input.getAttribute("aria-valuenow")).toBe("999")
    await input.blur()
    await expect.poll(() => input.inputValue()).toBe("64")
    expect(await input.getAttribute("aria-valuenow")).toBe("64")
  })

  it("can be emptied, and steps from its minimum again", async ({ expect }) => {
    const { page, input } = await field()
    await input.fill("")
    await input.blur()
    expect(await input.inputValue()).toBe("")
    expect(await input.getAttribute("aria-valuenow")).toBe(null)
    await input.focus()
    await page.keyboard.press("ArrowUp")
    await expect.poll(() => input.inputValue()).toBe("2")
  })

  it("keeps the decimals of its step, without grouping, in any locale", async ({ expect }) => {
    const { page, input } = await field({ step: 0.1, min: 0, max: 5000 }, { locale: "de-DE" })
    await input.fill("0.7")
    await page.keyboard.press("ArrowUp")
    await page.keyboard.press("ArrowUp")
    await page.keyboard.press("ArrowUp")
    await expect.poll(() => input.inputValue()).toBe("1")
    await input.fill("1234.56")
    await input.blur()
    await expect.poll(() => input.inputValue()).toBe("1234.6")
  })

  it("never reads a comma as a thousands separator", async ({ expect }) => {
    const { input } = await field()
    await input.fill("")
    await input.pressSequentially("1,5")
    expect(await input.inputValue()).toBe("15")
    await input.fill("7")
    await input.evaluate((el: HTMLInputElement) => {
      el.select()
      const clipboardData = new DataTransfer()
      clipboardData.setData("text/plain", "1,5")
      el.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }))
    })
    await input.blur()
    expect(await input.inputValue()).toBe("7")
  })

  it("leaves its buttons out of the tab order", async ({ expect }) => {
    const { up, down } = await field()
    expect([await up.getAttribute("tabindex"), await down.getAttribute("tabindex")]).toEqual(["-1", "-1"])
  })
})
