import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"
import { mount, set, type Page } from "./fixtures/harness.ts"

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

const HANDLE = { name: "Drag to reorder" }
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- playwright-core is borrowed at run time, without types
const names = (page: any): Promise<string[]> => page.locator("tbody tr td:nth-child(3)").allInnerTexts()

describe.concurrent("data-table reordering", () => {
  it("stays on the page where a row was dropped", async ({ expect }) => {
    const page = await catalog.open("dashboard-01")
    await page.getByRole("button", { name: "Go to next page" }).click()
    await page.getByText("Page 2 of 7").waitFor()
    const before = await names(page)
    const handles = page.getByRole("button", HANDLE)
    const from = await handles.nth(0).boundingBox()
    const to = await handles.nth(2).boundingBox()
    await page.mouse.move(from.x + 8, from.y + 8)
    await page.mouse.down()
    await page.mouse.move(to.x + 8, to.y + 10, { steps: 12 })
    await page.mouse.up()
    await expect.poll(() => names(page)).toEqual([before[1], before[2], before[0], ...before.slice(3)])
    expect(await page.getByText("Page 2 of 7").count()).toBe(1)
  })

  it("moves one row per arrow key, and keeps focus on the handle", async ({ expect }) => {
    const page = await catalog.open("dashboard-01")
    const handles = page.getByRole("button", HANDLE)
    await handles.nth(0).focus()
    const before = await names(page)
    await page.keyboard.press("Space")
    for (const area of [2, 3, 4]) {
      await page.waitForTimeout(100)
      await page.keyboard.press("ArrowDown")
      await page.getByText(`moved over droppable area ${area}.`).waitFor({ state: "attached" })
    }
    await page.waitForTimeout(300)
    await page.keyboard.press("Space")
    await expect.poll(async () => (await names(page)).slice(0, 4)).toEqual([before[1], before[2], before[3], before[0]])
    await expect.poll(() => handles.nth(3).evaluate((el: Element) => el === document.activeElement)).toBe(true)
  })

  it("falls back to the last page when its rows are deleted", async ({ expect }) => {
    const page = await catalog.open("dashboard-01")
    await page.getByRole("button", { name: "Go to last page" }).click()
    await page.getByText("Page 7 of 7").waitFor()
    for (let left = await page.locator("tbody tr").count(); left > 0; left--) {
      await page.getByRole("button", { name: "Open row menu" }).first().click()
      await page.getByRole("menuitem", { name: "Delete" }).click()
    }
    await page.getByText("Page 6 of 6").waitFor()
    expect(await page.locator("tbody tr").count()).toBe(10)
  })

  it("sets up no drag and drop when rows cannot be reordered", async ({ expect }) => {
    const page = await catalog.open("preview/data-table?state=default&theme=light&density=comfortable")
    await page.locator("tbody tr").first().waitFor()
    expect(await page.locator("[id^=DndLiveRegion]").count()).toBe(0)
  })
})

describe.concurrent("data-table selection when the host filters the rows", () => {
  const open = async (syncSelection = true) => {
    const page = await catalog.open(`preview/data-table?p=${encodeURIComponent(JSON.stringify({ hostFilter: true, syncSelection }))}`)
    await page.getByRole("checkbox", { name: "Select all rows on this page" }).click()
    return { page, host: () => page.getByLabel("Host selection").innerText() as Promise<string> }
  }

  it("reports only the rows it still has, and the hidden ticks again when they return", async ({ expect }) => {
    const { page, host } = await open()
    await expect.poll(host).toBe("Ada, Grace, Linus")
    await page.getByRole("textbox", { name: "Filter names" }).fill("ada")
    await expect.poll(host).toBe("Ada")
    await page.getByText("1 of 1 row(s) selected.").waitFor()
    await page.getByRole("textbox", { name: "Filter names" }).fill("zz")
    await expect.poll(host).toBe("none")
    await page.getByRole("textbox", { name: "Filter names" }).fill("")
    await expect.poll(host).toBe("Ada, Grace, Linus")
  })

  it("by default reports only ticks, so a host that pages its data keeps what it has", async ({ expect }) => {
    const { page, host } = await open(false)
    await expect.poll(host).toBe("Ada, Grace, Linus")
    await page.getByRole("textbox", { name: "Filter names" }).fill("ada")
    await page.getByText("1 of 1 row(s) selected.").waitFor()
    expect(await host()).toBe("Ada, Grace, Linus")
  })

  it("does not report a change while loading", async ({ expect }) => {
    const { page, host } = await open()
    await page.getByRole("button", { name: "Reload" }).click()
    await page.locator("table[aria-busy=true]").waitFor()
    expect(await host()).toBe("Ada, Grace, Linus")
    await page.getByRole("button", { name: "Finish loading" }).click()
    await page.getByText("3 of 3 row(s) selected.").waitFor()
    expect(await host()).toBe("Ada, Grace, Linus")
  })
})

describe.concurrent("data-table right-aligned columns", () => {
  /** Where the text or the last control of a column ends, in its heading and in the first row, and where its cell's content box does. */
  const ends = (page: Page, column: string): Promise<{ head: number; cell: number; edge: number; numeric: string }> =>
    page.locator("#harness").evaluate((host: Element, name: string) => {
      const heads = [...host.querySelectorAll("th")]
      const th = heads.find((h) => h.textContent!.trim() === name)!
      const td = host.querySelector("tbody tr")!.children[heads.indexOf(th)]
      const end = (el: Element) => {
        const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
        let right = 0
        for (let node = texts.nextNode(); node; node = texts.nextNode()) {
          const button = el.tagName === "TD" && node.parentElement!.closest("button")
          const range = document.createRange()
          range.selectNodeContents(node)
          right = Math.max(right, (button || range).getBoundingClientRect().right)
        }
        return right
      }
      const style = getComputedStyle(td)
      return { head: end(th), cell: end(td), edge: td.getBoundingClientRect().right - parseFloat(style.paddingRight), numeric: style.fontVariantNumeric }
    }, column)

  for (const [id, heading] of [["plain", "Plain"], ["sorted", "Sorted"], ["wrapped", "Wrapped"], ["pieces", "Pieces"], ["button", "Button"], ["flex", "Flex"], ["end", "End"], ["between", "Between"]])
    it(`ends the heading and the cells on one line: ${id}`, async ({ expect }) => {
      const page = await mount(catalog, "table", { rows: 3, show: [id] }, 900)
      const { head, cell, edge, numeric } = await ends(page, heading)
      expect(Math.abs(cell - edge)).toBeLessThanOrEqual(1.5)
      expect(Math.abs(head - cell)).toBeLessThanOrEqual(1.5)
      expect(numeric).toContain("tabular-nums")
      if (id === "pieces") expect(await page.locator("tbody td").nth(1).innerText()).toBe("1,111.11 EUR")
      // The app's own arrangement wins.
      if (id === "between") expect(await page.locator("tbody td i").first().evaluate((el: Element) => el.getBoundingClientRect().left - el.parentElement!.parentElement!.getBoundingClientRect().left)).toBeLessThan(10)
    })

  for (const width of [1300, 700])
    it(`keeps the row menu at the edge of the table, ${width} px wide`, async ({ expect }) => {
      const page = await catalog.open("preview/data-table?state=default&theme=light&density=comfortable", { viewport: { width, height: 800 } })
      const menu = await page.getByRole("button", { name: "Open row menu" }).first().boundingBox()
      const table = await page.locator("[data-slot=table-container]").boundingBox()
      expect(table.x + table.width - (menu.x + menu.width)).toBeLessThanOrEqual(12)
    })

  it("leaves content that fills its cell, and the other columns, as they are", async ({ expect }) => {
    const page = await mount(catalog, "table", { rows: 3, show: ["full"] }, 900)
    expect((await page.getByTestId("full").first().boundingBox()).width).toBeGreaterThan(140)
    const name = await page.locator("tbody td").first().evaluate((el: Element) => ({ align: getComputedStyle(el).textAlign, numeric: getComputedStyle(el).fontVariantNumeric }))
    expect(name).toEqual({ align: "start", numeric: "normal" })
  })

  it("puts values under the first column at its left, with the digits still in line", async ({ expect }) => {
    const page = await mount(catalog, "table", { rows: 3, show: ["plain", "sorted"] }, 180)
    const value = page.locator("tbody tr").first().locator("dd").first()
    await value.waitFor()
    const { gap, numeric } = await value.evaluate((dd: Element) => ({ gap: dd.getBoundingClientRect().left - dd.previousElementSibling!.getBoundingClientRect().right, numeric: getComputedStyle(dd).fontVariantNumeric }))
    expect(gap).toBeLessThan(6)
    expect(numeric).toContain("tabular-nums")
  })

  it("lets go of the right side when other columns move under it", async ({ expect }) => {
    const page = await mount(catalog, "rightFirst", {}, 900)
    const { head, cell } = await ends(page, "Plain")
    expect(Math.abs(head - cell)).toBeLessThanOrEqual(1.5)
    await page.evaluate(() => (document.getElementById("harness")!.style.width = "300px"))
    await page.locator("tbody dd").waitFor()
    const lefts = await page.locator("#harness").evaluate((host: Element) =>
      [host.querySelector("th")!, host.querySelector("td")!].map((el) => {
        const range = document.createRange()
        range.selectNodeContents(document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode()!)
        return range.getBoundingClientRect().left - el.getBoundingClientRect().left
      })
    )
    for (const left of lefts) expect(left).toBeLessThan(10)
  })
})

describe.concurrent("data-table paging controls", () => {
  const WIDE = { viewport: { width: 1300, height: 1000 } }
  const shown = async (page: Page) => ({
    size: await page.getByLabel("Rows per page").isVisible(),
    page: await page.getByText(/^Page \d+ of \d+$/).isVisible(),
    arrows: await page.getByRole("button", { name: /^Go to/ }).count(),
  })
  const NONE = { size: false, page: false, arrows: 0 }
  /** Room between the end of the table and the end of the component. */
  const below = (page: Page): Promise<number> =>
    page.locator("#harness").evaluate((host: Element) => host.firstElementChild!.getBoundingClientRect().bottom - host.querySelector("[data-slot=table-container]")!.getBoundingClientRect().bottom)
  const pickSize = async (page: Page, size: string) => {
    await page.getByLabel("Rows per page").click()
    await page.getByRole("option", { name: size, exact: true }).click()
  }

  it("shows none for rows that fit on the smallest page, and leaves no gap", async ({ expect }) => {
    const page = await mount(catalog, "table", { rows: 10 }, 1000, WIDE)
    expect(await shown(page)).toEqual(NONE)
    expect(await below(page)).toBeLessThan(3)
    await set(page, { rows: 0 })
    expect(await shown(page)).toEqual(NONE)
    await set(page, { loading: true })
    expect(await shown(page)).toEqual(NONE)
    await set(page, { rows: 11, loading: false })
    expect(await shown(page)).toEqual({ size: true, page: true, arrows: 4 })
  })

  it("keeps the selection count and the app's own footer, and in a narrow pane no gap for them", async ({ expect }) => {
    const page = await mount(catalog, "table", { rows: 2, selectable: true, footerStart: "Showing 2 of 9" }, 1000, WIDE)
    expect(await shown(page)).toEqual(NONE)
    expect(await page.getByText("Showing 2 of 9").isVisible()).toBe(true)
    expect(await page.getByText("0 of 2 row(s) selected.").isVisible()).toBe(true)
    await page.locator("#harness").evaluate((host: HTMLElement) => { host.style.width = "600px" })
    expect(await below(page)).toBeLessThan(3)
    await set(page, { rows: 11 })
    expect(await page.getByText("Page 1 of 2").isVisible()).toBe(true)
  })

  it("keeps the size control after a larger size leaves one page, so there is a way back", async ({ expect }) => {
    const page = await mount(catalog, "table", { rows: 12 }, 1000, WIDE)
    await pickSize(page, "50")
    await expect.poll(() => shown(page)).toEqual({ size: true, page: false, arrows: 0 })
    expect(await page.locator("tbody tr").count()).toBe(12)
    await pickSize(page, "10")
    await page.getByText("Page 1 of 2").waitFor()
    expect((await shown(page)).arrows).toBe(4)
  })

  it("offers the size when the table starts with a larger one, and counts a smaller start", async ({ expect }) => {
    const page = await mount(catalog, "table", { rows: 12, initialPageSize: 50 }, 1000, WIDE)
    expect(await shown(page)).toEqual({ size: true, page: false, arrows: 0 })
    const small = await mount(catalog, "table", { rows: 7, initialPageSize: 5 }, 1000, WIDE)
    expect(await shown(small)).toEqual({ size: true, page: true, arrows: 4 })
  })

  it("shows no size control when there is one size to choose", async ({ expect }) => {
    const page = await mount(catalog, "table", { rows: 30, pageSizeOptions: [25], initialPageSize: 25 }, 1100)
    await page.getByText("Page 1 of 2").waitFor()
    expect(await page.getByText("Rows per page").count()).toBe(0)
  })

  it("drops the arrows when deleting leaves one page", async ({ expect }) => {
    const page = await mount(catalog, "table", { rows: 11, resultKey: "same" }, 1000, WIDE)
    await page.getByRole("button", { name: "Go to last page" }).click()
    await page.getByText("Page 2 of 2").waitFor()
    await set(page, { rows: 10 })
    expect(await shown(page)).toEqual(NONE)
    expect(await page.locator("tbody tr").count()).toBe(10)
  })
})
