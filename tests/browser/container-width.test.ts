import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"
import { mount, type Page } from "./fixtures/harness.ts"

/** Items that arrange themselves by the width they get, not by the window: a narrow pane in a wide window is narrow. */
let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

const WINDOW = { viewport: { width: 1400, height: 900 } }
const SMALLEST = { viewport: { width: 720, height: 480 } }
/** Beside a sidebar of 18rem. */
const BESIDE = (window: number) => window - 288

const compact = (page: Page) => page.evaluate(() => document.documentElement.setAttribute("data-density", "compact"))
/** How far the content reaches past the right edge of its pane. What scrolls or is cut off in a box of its own does not count. */
const past = (page: Page, pane = "#harness"): Promise<number> =>
  page.locator(pane).evaluate((host: Element) => {
    const edge = host.getBoundingClientRect().right
    let most = -Infinity
    for (const el of host.querySelectorAll("*")) {
      let boxed = !el.getClientRects().length
      for (let a = el.parentElement; a && a !== host && !boxed; a = a.parentElement) boxed = getComputedStyle(a).overflowX !== "visible"
      if (!boxed) most = Math.max(most, el.getBoundingClientRect().right - edge)
    }
    return Math.round(most)
  })
/** How many cards share the first row. */
const columns = (page: Page): Promise<number> =>
  page.locator("[data-slot=card]:has([data-slot=card-action])").evaluateAll((cards: Element[]) => {
    const tops = cards.map((card) => card.getBoundingClientRect().top)
    return tops.filter((top) => top === tops[0]).length
  })

describe.concurrent("settings-section", () => {
  const arrangement = (page: Page): Promise<{ columns: number; field: number }> =>
    page.locator("#harness section").evaluate((section: Element) => {
      const text = section.querySelector("p")!.getBoundingClientRect()
      const field = section.querySelector("input")!.getBoundingClientRect()
      return { columns: field.left >= text.right ? 2 : field.top >= text.bottom ? 1 : 0, field: Math.round(field.width) }
    })

  for (const [what, width, context] of [["a narrow pane", 320, WINDOW], ["a pane of 480 px", 480, WINDOW], ["the smallest window, beside a sidebar", BESIDE(720), SMALLEST]] as const)
    it(`stacks in ${what}, and gives the fields its width`, async ({ expect }) => {
      const page = await mount(catalog, "settings", {}, width, context)
      expect(await arrangement(page)).toEqual({ columns: 1, field: width })
      expect(await past(page)).toBeLessThanOrEqual(0)
    })

  for (const [width, context] of [[512, WINDOW], [900, WINDOW], [BESIDE(800), { viewport: { width: 800, height: 600 } }], [720, SMALLEST]] as const)
    it(`has two columns at ${width} px in a window of ${context.viewport.width} px`, async ({ expect }) => {
      const page = await mount(catalog, "settings", {}, width, context)
      for (const density of ["comfortable", "compact"]) {
        if (density === "compact") await compact(page)
        expect((await arrangement(page)).columns, density).toBe(2)
        expect(await past(page), density).toBeLessThanOrEqual(0)
      }
    })
})

describe.concurrent("section-cards", () => {
  for (const [width, count] of [[320, 1], [640, 2], [1100, 4]])
    it(`has ${count} in a row at ${width} px, on any page`, async ({ expect }) => {
      const page = await mount(catalog, "cards", {}, width, WINDOW)
      expect(await columns(page)).toBe(count)
      expect(await past(page)).toBeLessThanOrEqual(0)
    })

  for (const [window, count] of [[1024, 2], [1300, 2], [1400, 4]])
    it(`has ${count} in a row in the dashboard, in a window of ${window} px`, async ({ expect }) => {
      const page = await catalog.open("dashboard-01", { viewport: { width: window, height: 900 } })
      await page.locator("[data-slot=card-action]").first().waitFor()
      expect(await columns(page)).toBe(count)
    })
})

describe.concurrent("data-table around the table", () => {
  const FULL = { rows: 300, selectable: true, footerStart: "Showing 300 of 1,204", initialPageSize: 10 }
  const footer = async (page: Page) => ({
    size: await page.getByLabel("Rows per page").isVisible(),
    count: await page.getByText(/row\(s\) selected/).isVisible(),
    arrows: await page.getByRole("button", { name: /^Go to/ }).count(),
  })
  const COMPLETE = { size: true, count: true, arrows: 4 }
  const SHORT = { size: false, count: false, arrows: 2 }

  for (const [what, width, context] of [["a pane of 280 px", 280, WINDOW], ["a pane of 400 px", 400, WINDOW], ["a pane of 560 px", 560, WINDOW], ["the smallest window, beside a sidebar", BESIDE(720), SMALLEST]] as const)
    it(`shows the short footer in ${what}, inside its edge`, async ({ expect }) => {
      const page = await mount(catalog, "table", FULL, width, context)
      for (const density of ["comfortable", "compact"]) {
        if (density === "compact") await compact(page)
        expect(await footer(page), density).toEqual(SHORT)
        expect(await past(page), density).toBeLessThanOrEqual(0)
      }
    })

  for (const [width, context] of [[688, WINDOW], [720, SMALLEST], [1100, WINDOW]] as const)
    it(`shows the complete footer at ${width} px in a window of ${context.viewport.width} px`, async ({ expect }) => {
      const page = await mount(catalog, "table", FULL, width, context)
      for (const density of ["comfortable", "compact"]) {
        if (density === "compact") await compact(page)
        expect(await footer(page), density).toEqual(COMPLETE)
        expect(await past(page), density).toBeLessThanOrEqual(0)
        const [count, size] = await Promise.all([page.getByText(/row\(s\) selected/), page.getByText("Rows per page")].map((part) => part.boundingBox()))
        expect(size.x - (count.x + count.width), density).toBeGreaterThanOrEqual(8)
        expect((await page.getByText(/^Page 1 of/).boundingBox()).height, "the page text stays on one line").toBeLessThan(30)
        expect(size.height, "the label of the size stays on one line").toBeLessThan(30)
        if (width >= 720) expect(count.height, "the selected count stays on one line").toBeLessThan(30)
      }
    })

  it("keeps the Columns button at the right in a narrow pane", async ({ expect }) => {
    const page = await mount(catalog, "table", { ...FULL }, 320, WINDOW)
    const button = await page.getByRole("button", { name: "Columns" }).boundingBox()
    expect(320 - (button.x + button.width)).toBeLessThanOrEqual(24)
  })

  for (const window of [1024, 1300])
    it(`keeps the complete footer of the templates beside their sidebar, in a window of ${window} px`, async ({ expect }) => {
      for (const name of ["dashboard-01", "data-view-01"]) {
        const page = await catalog.open(name, { viewport: { width: window, height: 900 } })
        await page.getByText(/^Page 1 of/).waitFor()
        expect(await footer(page), name).toEqual(COMPLETE)
        expect(await past(page, "#root"), name).toBeLessThanOrEqual(0)
      }
    })
})
