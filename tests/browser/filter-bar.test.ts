import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

async function open(props: Record<string, unknown>) {
  const page = await catalog.open(`preview/filter-bar?p=${encodeURIComponent(JSON.stringify(props))}`)
  await page.getByRole("search").waitFor()
  return page
}

describe.concurrent("filter-bar", () => {
  it("clips nothing in a 220px pane", async ({ expect }) => {
    const page = await open({ chips: true })
    const bar = page.getByRole("search")
    await bar.evaluate((el: HTMLElement) => (el.parentElement!.style.width = "220px"))
    await page.getByRole("searchbox").fill("a")
    await page.getByRole("button", { name: /countersignature/ }).click()
    const outside = () =>
      bar.evaluate((el: HTMLElement) => {
        const pane = el.parentElement!.getBoundingClientRect()
        // Visible parts, not wrappers: an input group lets its addon overlap the border by design.
        return [...el.querySelectorAll<HTMLElement>("button, input, [role=status], [data-slot=input-group], [data-slot=toggle-group]")]
          .filter((e) => {
            const box = e.getBoundingClientRect()
            return box.width > 1 && (box.right > pane.right + 0.5 || box.left < pane.left - 0.5 || (e.tagName === "BUTTON" && e.scrollWidth > e.clientWidth + 1))
          })
          .map((e) => `${e.dataset.slot ?? e.tagName} ${e.textContent}`)
      })
    await expect.poll(outside).toEqual([])
  })

  it("keeps its widths when there is room", async ({ expect }) => {
    const page = await open({ chips: true })
    expect((await page.locator("[data-slot=input-group]").boundingBox()).width).toBe(256)
    const tops = await page.locator("[data-slot=toggle-group-item]").evaluateAll((items: HTMLElement[]) => items.map((e) => e.getBoundingClientRect().top))
    expect(new Set(tops).size).toBe(1)
  })

  it("has one button to clear the search", async ({ expect }) => {
    const page = await open({})
    const input = page.getByRole("searchbox")
    await input.fill("abc")
    await input.hover()
    const box = await input.boundingBox()
    // Where the browser draws its own clear button: at the end of the field.
    for (const inset of [8, 11, 14]) await page.mouse.click(box.x + box.width - inset, box.y + box.height / 2)
    expect(await input.inputValue()).toBe("abc")
    await page.getByRole("button", { name: "Clear search" }).click()
    expect(await input.inputValue()).toBe("")
  })
})
