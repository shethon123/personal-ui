/** Change review: what is called and when, typed text against arriving data, names, read-only and little room. */
import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- playwright-core is borrowed at run time, without types
type Page = any
type Options = { state?: string; width?: number }

async function preview(props: Record<string, unknown> = {}, { state = "default", width = 1100 }: Options = {}): Promise<Page> {
  const query = new URLSearchParams({ state, theme: "light", density: "comfortable", p: JSON.stringify(props) })
  const page = await catalog.open(`preview/change-review?${query}`, { viewport: { width, height: 800 } })
  await page.locator("[data-slot=table], [data-slot=empty-state]").first().waitFor()
  return page
}

const calls = (page: Page): Promise<string> => page.getByTestId("review-calls").innerText()
const box = (page: Page, name: string) => page.getByRole("checkbox", { name, exact: true })
const input = (page: Page, label: string) => page.getByRole("textbox", { name: `${label}, proposed value` })
const arrive = (page: Page, detail: Record<string, unknown>) => page.evaluate((d: unknown) => window.dispatchEvent(new CustomEvent("change-review-demo", { detail: d })), detail)

describe.concurrent("change-review", () => {
  it("is a table with a word for each difference and nothing to choose on an unchanged row", async ({ expect }) => {
    const page = await preview()
    const table = page.getByRole("table", { name: "Configuration changes" })
    expect(await table.getByRole("columnheader").count()).toBe(5)
    expect(await table.getByRole("rowheader").count()).toBe(4)
    await page.getByText("3 changes · 2 selected").waitFor()
    for (const [label, word] of [["Request timeout", "Changed"], ["Retries", "New"], ["Proxy address", "Removed"]]) {
      const row = table.getByRole("row").filter({ hasText: label })
      expect(await row.getByText(word, { exact: true }).isVisible()).toBe(true)
      expect(await row.locator("svg[aria-hidden=true]").count()).toBeGreaterThan(0)
    }
    const same = table.getByRole("row").filter({ hasText: "Log level" })
    expect(await same.getByRole("checkbox").count()).toBe(0)
    expect((await same.getByText("Unchanged").boundingBox()).width).toBeLessThanOrEqual(1) // for assistive tech only
  })

  it("selects one, then all, from the keyboard, and shows mixed in between", async ({ expect }) => {
    const page = await preview()
    const all = box(page, "Apply all changes")
    expect(await all.getAttribute("aria-checked")).toBe("mixed")
    await all.press("Space")
    await page.getByText("3 changes · 3 selected").waitFor()
    expect(await all.getAttribute("aria-checked")).toBe("true")
    await all.press("Space")
    await page.getByText("3 changes · 0 selected").waitFor()
    expect(await all.getAttribute("aria-checked")).toBe("false")
    await box(page, "Apply Retries").press("Space")
    await page.getByText("3 changes · 1 selected").waitFor()
    expect(await calls(page)).toBe("Calls: select all, clear all, select retries")
  })

  it("calls onEdit once on Enter or blur, not while typing, and restores", async ({ expect }) => {
    const page = await preview()
    const field = input(page, "Request timeout")
    await field.fill("90 s")
    expect(await calls(page)).toBe("No calls yet")
    await field.press("Enter")
    expect(await calls(page)).toBe("Calls: edit timeout=90 s")
    await input(page, "Retries").fill("5")
    await page.keyboard.press("Tab")
    await expect.poll(() => calls(page)).toBe("Calls: edit timeout=90 s, edit retries=5")
    await page.getByRole("button", { name: "Restore Request timeout" }).press("Enter")
    await expect.poll(() => field.inputValue()).toBe("60 s")
    expect(await page.getByRole("button", { name: "Restore Request timeout" }).count()).toBe(0)
    expect(await field.evaluate((e: Element) => e === document.activeElement)).toBe(true)
    await field.press("Enter") // nothing typed: nothing to call
    expect(await calls(page)).toBe("Calls: edit timeout=90 s, edit retries=5, restore timeout")
  })

  it("keeps what is typed when data arrives, and Escape drops it for what arrived", async ({ expect }) => {
    const page = await preview()
    await page.evaluate(() => {
      const seen = window as unknown as { escapes: number }
      seen.escapes = 0
      document.addEventListener("keydown", (e) => e.key === "Escape" && seen.escapes++)
    })
    const escapes = () => page.evaluate(() => (window as unknown as { escapes: number }).escapes)
    const field = input(page, "Request timeout")
    await field.fill("mine")
    await arrive(page, { id: "timeout", proposed: "45 s" })
    await arrive(page, { id: "retries", proposed: "8" })
    await expect.poll(() => input(page, "Retries").inputValue()).toBe("8")
    expect(await field.inputValue()).toBe("mine")
    await field.press("Escape")
    expect(await field.inputValue()).toBe("45 s")
    expect(await escapes()).toBe(0) // did not also close what is around
    await field.press("Escape")
    expect(await escapes()).toBe(1)
    await field.fill("mine")
    await arrive(page, { id: "timeout", proposed: "50 s" })
    await field.press("Enter")
    expect(await calls(page)).toBe("Calls: edit timeout=mine")
  })

  it("drops what is typed when the row goes away", async ({ expect }) => {
    const page = await preview()
    await input(page, "Request timeout").fill("half typed")
    await arrive(page, { id: "timeout", remove: true })
    await page.getByText("2 changes · 1 selected").waitFor()
    expect(await calls(page)).toBe("No calls yet")
  })

  it("changes nothing when read-only", async ({ expect }) => {
    const page = await preview({}, { state: "read-only" })
    expect(await page.getByRole("textbox").count()).toBe(0)
    for (const checkbox of await page.getByRole("checkbox").all()) expect(await checkbox.getAttribute("aria-disabled") === "true" || (await checkbox.isDisabled())).toBe(true)
    await box(page, "Apply Retries").click({ force: true })
    expect(await calls(page)).toBe("No calls yet")
  })

  it("keeps a note on its checkbox when the row id has a space", async ({ expect }) => {
    const rows = [{ id: "display name", label: "Display name", current: "a", proposed: "b", state: "changed", apply: true, note: "Seen by everyone." }]
    const page = await preview({ rows })
    const ids = (await box(page, "Apply Display name").getAttribute("aria-describedby")) ?? ""
    const described = await page.evaluate((list: string) => list.split(/\s+/).map((i) => document.getElementById(i)?.textContent ?? "missing"), ids)
    expect(described).toEqual(["Seen by everyone."])
  })

  it("says so when there is nothing to review", async ({ expect }) => {
    const page = await preview({}, { state: "empty" })
    expect(await page.getByText("Nothing to review.").isVisible()).toBe(true)
    expect(await page.getByRole("table").count()).toBe(0)
  })

  it("stacks each row when narrow, long values included, and stays a table", async ({ expect }) => {
    const long = "https://example.com/" + "a".repeat(120)
    const rows = [{ id: "url", label: "Address", current: long, proposed: long + "b", state: "changed", apply: true, editable: true }]
    for (const width of [360, 1100]) {
      const page = await preview({ rows }, { width })
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `at ${width}`).toBeLessThanOrEqual(0)
      expect(await page.locator("[data-slot=table-container]").evaluate((t: Element) => t.scrollWidth - t.clientWidth), `at ${width}`).toBeLessThanOrEqual(1)
      const table = page.getByRole("table", { name: "Configuration changes" })
      expect(await table.getByRole("rowheader", { name: "Address" }).count()).toBe(1)
      expect(await table.getByRole("cell").count()).toBe(4)
      const current = await table.getByRole("cell").nth(1).boundingBox()
      const proposed = await table.getByRole("cell").nth(2).boundingBox()
      if (width === 360) expect(proposed.y).toBeGreaterThanOrEqual(current.y + current.height - 1)
      else expect(Math.abs(proposed.y - current.y)).toBeLessThanOrEqual(1)
    }
  })
})
