/** The async search dialog: keyboard, late and failed answers, known entries and little room. */
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { openCatalog } from "./browser.ts"

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- playwright-core is borrowed at run time, without types
type Page = any

const preview = async (props: Record<string, unknown> = {}, state = "default", viewport = { width: 1100, height: 800 }) => {
  const page: Page = await catalog.open(`preview/async-search-dialog?${new URLSearchParams({ state, theme: "light", density: "comfortable", p: JSON.stringify({ delay: 100, ...props }) })}`, { viewport })
  const opener = page.locator("button", { hasText: /^(Find an? (customer|issue)|Look up an address)$/ })
  const dialog = page.getByRole("dialog")
  const input = dialog.getByRole("combobox")
  const ready = async () => {
    await input.waitFor()
    // The focus moves a frame or two after the field appears; keys pressed before that are lost.
    await expect.poll(() => input.evaluate((el: Element) => el === document.activeElement)).toBe(true)
  }
  if (state === "default") await opener.waitFor()
  else await ready()
  const open = async () => {
    await opener.press("Enter")
    await ready()
  }
  return { page, opener, dialog, input, open, status: dialog.getByRole("status"), options: dialog.getByRole("option") }
}

const selected = (page: Page): Promise<string> => page.locator("[role=option][aria-selected=true]").innerText()
const focusedText = (page: Page): Promise<string> => page.evaluate(() => document.activeElement?.textContent?.trim() ?? "")
const says = (locator: Page, text: string) => expect.poll(async () => (await locator.innerText()).trim(), { timeout: 5_000 }).toBe(text)
const searches = (page: Page, sent: number, cancelled: number) => page.getByText(`Searches sent: ${sent}, cancelled: ${cancelled}`).waitFor()

describe("async-search-dialog", () => {
  it("goes from the opening button to a choice by keyboard, then starts empty again", async () => {
    const { page, opener, dialog, input, open, status, options } = await preview()
    await page.keyboard.press("Tab")
    expect(await focusedText(page)).toBe("Find a customer")
    await open()
    expect(await page.getByRole("dialog", { name: "Find a customer" }).count()).toBe(1)
    expect(await page.getByRole("combobox", { name: "Find a customer" }).count()).toBe(1)
    await says(status, "Type at least 2 characters.")
    expect(await options.count()).toBe(2) // the recent ones, before any typing
    expect(await dialog.getByRole("group", { name: "Recent customers" }).count()).toBe(1)
    await page.keyboard.type("north")
    await dialog.getByRole("group", { name: "Customers", exact: true }).waitFor()
    // Northwind is recent and found: listed once, with the recent ones.
    expect(await options.allInnerTexts()).toEqual([expect.stringContaining("Northwind"), expect.stringContaining("Northfield"), expect.stringContaining("North Star")])
    await says(status, "3 results")
    expect(await selected(page)).toContain("Northwind")
    // The field points at the highlighted entry, so that it is read out: from the start and after each move.
    const pointsAtHighlight = () => expect.poll(async () => (await input.getAttribute("aria-activedescendant")) === (await dialog.locator("[role=option][aria-selected=true]").getAttribute("id"))).toBe(true)
    await pointsAtHighlight()
    await page.keyboard.press("End")
    expect(await selected(page)).toContain("North Star")
    await page.keyboard.press("Home")
    expect(await selected(page)).toContain("Northwind")
    await page.keyboard.press("ArrowDown")
    expect(await selected(page)).toContain("Northfield")
    await pointsAtHighlight()
    await page.keyboard.press("Enter")
    await dialog.waitFor({ state: "detached" })
    await page.getByText("Chosen: Northfield Dental").waitFor()
    await expect.poll(() => focusedText(page)).toBe("Find a customer")

    await open()
    expect(await input.inputValue()).toBe("")
    expect(await options.count()).toBe(2)
    await says(status, "Type at least 2 characters.")
    await page.keyboard.press("Escape")
    await dialog.waitFor({ state: "detached" })
    await expect.poll(() => focusedText(page)).toBe("Find a customer")
    expect(await opener.count()).toBe(1)
  })

  it("starts empty also when reopened before it has finished closing", async () => {
    const { page, opener, input, open } = await preview()
    await open()
    await page.keyboard.type("north")
    await page.keyboard.press("Escape")
    // As an app's own shortcut would: the closing dialog still holds the focus, so the opener is not pressed by keyboard.
    await opener.dispatchEvent("click")
    await expect.poll(() => input.inputValue()).toBe("")
    await expect.poll(() => input.evaluate((el: Element) => el === document.activeElement)).toBe(true)
  })

  it("counts the least characters in words that agree, and searches at once when none are needed", async () => {
    const one = await preview({ minLength: 1 })
    await one.open()
    await says(one.status, "Type at least 1 character.")
    await one.page.keyboard.type("yq")
    await says(one.status, 'No results for "yq".')
    const none = await preview({ minLength: 0, useCase: "address" })
    await none.open()
    await says(none.status, "4 results")
    await searches(none.page, 1, 0)
  })

  it("keeps the highlight where the person put it when the results arrive", async () => {
    const { page, open, options } = await preview({ delay: 700 })
    await open()
    await page.keyboard.type("or") // both recent ones: Northwind, then Blue Harbor Books in Porto
    expect(await options.count()).toBe(2)
    await page.keyboard.press("ArrowDown")
    expect(await selected(page)).toContain("Blue Harbor")
    await expect.poll(() => options.count()).toBeGreaterThan(2)
    expect(await selected(page)).toContain("Blue Harbor")
  })

  it("never lets an answer to older text replace a newer one, even from a search that ignores the signal", async () => {
    const records = [{ id: "1", label: "Nordic Foods" }, { id: "2", label: "Noble Press" }]
    const { page, open, options } = await preview({ records, recent: [], ignoreSignal: true, delays: { no: 1200 }, delay: 50, debounceMs: 20 })
    await open()
    await page.keyboard.type("no")
    await searches(page, 1, 0)
    await page.keyboard.type("r")
    await expect.poll(() => options.allInnerTexts()).toEqual(["Nordic Foods"])
    await page.waitForTimeout(1500)
    expect(await options.allInnerTexts()).toEqual(["Nordic Foods"])
  })

  it("cancels the running search when the text changes and when the dialog closes, and calls that no error", async () => {
    const { page, dialog, input, status } = await preview({ minLength: 2, debounceMs: 20 }, "loading")
    await input.pressSequentially("no")
    await searches(page, 1, 0)
    await says(status, "Searching…")
    expect(await dialog.getByRole("listbox").getAttribute("aria-busy")).toBe("true")
    await input.pressSequentially("r")
    await searches(page, 2, 1)
    await input.pressSequentially(" ") // the same text to search for
    await page.waitForTimeout(300)
    await searches(page, 2, 1)
    await says(status, "Searching…")
    await page.keyboard.press("Escape")
    await searches(page, 2, 2)
    expect(await page.getByText("did not work").count()).toBe(0)
  })

  it("searches once although the page renders again all the time with new functions and entries", async () => {
    const errors: string[] = []
    const { page, open, status } = await preview({ rerenderEvery: 25 })
    page.on("console", (m: Page) => m.type() === "error" && errors.push(m.text()))
    await open()
    await page.keyboard.type("north")
    await says(status, "3 results")
    await page.waitForTimeout(600)
    await searches(page, 1, 0)
    expect(errors).toEqual([])
  })

  it("says that nothing was found, and Enter then does nothing", async () => {
    const { page, dialog, input, status, options } = await preview({ recent: [] }, "empty")
    await says(status, "No results.")
    await input.pressSequentially("zz")
    await says(status, 'No results for "zz".')
    expect(await options.count()).toBe(0)
    await page.keyboard.press("Enter")
    await page.waitForTimeout(200)
    expect(await dialog.count()).toBe(1)
    await page.getByText("Nothing chosen yet.").waitFor()
  })

  it("does not choose while text is being composed", async () => {
    const { page, dialog, input, open } = await preview()
    await open()
    await input.dispatchEvent("keydown", { key: "Enter", isComposing: true, bubbles: true })
    await page.waitForTimeout(200)
    expect(await dialog.count()).toBe(1)
    await page.getByText("Nothing chosen yet.").waitFor()
  })

  for (const throwAtOnce of [false, true])
    it(`shows a search that ${throwAtOnce ? "throws at once" : "rejects"} as an error, and tries the same text again by keyboard`, async () => {
      const { page, dialog, input, status, options } = await preview({ recent: [], throwAtOnce, minLength: 2 }, "error")
      await input.pressSequentially("north")
      await says(status, "The search did not work. Check the connection.")
      expect(await dialog.getByRole("status").count()).toBe(1)
      expect(await dialog.getByRole("alert").count()).toBe(0)
      await page.keyboard.press("Tab")
      expect(await focusedText(page)).toBe("Try again")
      await page.keyboard.press("Enter")
      await expect.poll(() => options.count()).toBe(3)
      expect(await input.inputValue()).toBe("north")
      expect(await input.evaluate((el: Element) => el === document.activeElement)).toBe(true)
      expect(await dialog.getByRole("button", { name: "Try again" }).count()).toBe(0)
    })

  it("keeps the known entries usable after a failure", async () => {
    const { page, dialog, status, options } = await preview({}, "error")
    await says(status, "The search did not work. Check the connection.")
    expect(await options.count()).toBe(2)
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("Enter")
    await dialog.waitFor({ state: "detached" })
    await page.getByText("Chosen: Blue Harbor Books").waitFor()
  })

  it("keeps ids apart that differ only in capitals, spaces or quotes, and lists a known one once", async () => {
    const records = ["Ab", "ab", "ab ", " ab", 'say "ab"', "ab", "known"].map((id, i) => ({ id, label: `Item ${i}` }))
    const { page, dialog, open, options } = await preview({ records, recent: [{ id: "known", label: "Item known" }] })
    await open()
    await page.keyboard.type("item")
    // The repeated "ab" and the known one are left out of the results.
    await expect.poll(() => options.allInnerTexts()).toEqual(["Item known", "Item 0", "Item 1", "Item 2", "Item 3", "Item 4"])
    for (const label of ["Item 0", "Item 1", "Item 2", "Item 3", "Item 4"]) {
      await page.keyboard.press("ArrowDown")
      expect(await page.locator("[role=option][aria-selected=true]").allInnerTexts()).toEqual([label])
    }
    await page.keyboard.press("Enter")
    await dialog.waitFor({ state: "detached" })
    await page.getByText("Chosen: Item 4").waitFor()
  })

  it("fits its content without moving the field, and stays inside a narrow, low window with long text", async () => {
    const long = "Unbrokenname".repeat(12)
    const records = Array.from({ length: 12 }, (_, i) => ({ id: String(i), label: `${long} ${i}`, description: `${long} description` }))
    const { page, dialog, input, open, status } = await preview({ records, recent: [], delay: 500 }, "default", { width: 360, height: 640 })
    await open()
    const box = async () => {
      await dialog.evaluate((el: Element) => Promise.all(el.getAnimations().map((a) => a.finished)))
      return dialog.boundingBox()
    }
    const fits = () => dialog.evaluate((el: Element) => [...el.querySelectorAll("*")].filter((e) => !e.closest(".sr-only") && e.getBoundingClientRect().right > el.getBoundingClientRect().right + 1).length)
    const before = await box()
    const field = await input.boundingBox()
    await input.pressSequentially("unbroken")
    await says(status, "Searching…")
    expect((await box()).height).toBeCloseTo(before.height, 0) // one line of text in both
    await expect.poll(() => dialog.getByRole("option").count()).toBe(12)
    expect((await box()).height).toBeGreaterThan(before.height + 100)
    expect((await box()).y).toBeCloseTo(before.y, 0)
    expect((await input.boundingBox()).y).toBeCloseTo(field.y, 0)
    expect(await fits()).toBe(0)
    expect(before.x).toBeGreaterThanOrEqual(0)
    expect(before.x + before.width).toBeLessThanOrEqual(360)

    await page.keyboard.press("End")
    await page.setViewportSize({ width: 360, height: 260 })
    await expect.poll(async () => {
      const low = await box()
      return low.y + low.height
    }).toBeLessThanOrEqual(260)
    await input.fill(`${long}zz`)
    await says(status, `No results for "${long}zz".`)
    expect(await fits()).toBe(0)
    const line = await status.boundingBox()
    expect(line.y + line.height).toBeLessThanOrEqual(260)
  })
})

