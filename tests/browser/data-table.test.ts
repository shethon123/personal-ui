import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"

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
