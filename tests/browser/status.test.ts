/** status-bar, task-progress and status-indicator: custom content, readable errors, lists of states. */
import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"
import { mount, type Page } from "./fixtures/harness.ts"

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

const preview = (id: string) => catalog.open(`preview/${id}?theme=light&density=comfortable`, { viewport: { width: 700, height: 700 } }) as Promise<Page>
const focused = (page: Page): Promise<string> => page.evaluate(() => (document.activeElement!.getAttribute("aria-label") ?? document.activeElement!.textContent ?? "").trim())

describe.concurrent("status-bar", () => {
  it("keeps its height with custom content at the end, after the items in the Tab order", async ({ expect }) => {
    // A string is content too; the example below covers a control in the slot.
    const page = await mount(catalog, "statusBar", { start: [{ id: "a", label: "Ready" }], end: [{ id: "b", label: "1,204 rows" }], endContent: "Custom slot" })
    const bar = page.locator("#harness footer")
    await bar.getByText("Custom slot").waitFor({ timeout: 2000 })
    expect((await bar.boundingBox()).height).toBe(24)
    expect(await bar.innerText()).toMatch(/1,204 rows\s*Custom slot$/)
  })

  it("opens the task list from the bar, by keyboard, without positioning anything over it", async ({ expect }) => {
    const page = await preview("status-bar")
    const trigger = page.getByRole("button", { name: "4 of 8 · 50%" })
    await trigger.waitFor()
    expect((await page.locator("#root footer").boundingBox()).height).toBe(24)
    expect((await trigger.boundingBox()).height).toBeLessThanOrEqual(24)
    const positions = await trigger.evaluate((el: Element) => {
      const found: string[] = []
      for (let e: Element | null = el; e && e.tagName !== "FOOTER"; e = e.parentElement) found.push(getComputedStyle(e).position)
      return found
    })
    expect(positions).not.toContain("absolute")

    await page.keyboard.press("Tab")
    expect(await focused(page)).toBe("4 of 8 · 50%")
    await page.keyboard.press("Enter")
    const popup = page.getByRole("dialog", { name: "Tasks" })
    await popup.getByText("3 done, 1 failed", { exact: true }).waitFor()
    const retry = popup.getByRole("button", { name: "Retry failed" })
    for (let i = 0; i < 20 && (await focused(page)) !== "Retry failed"; i++) await page.keyboard.press("Tab")
    expect(await focused(page)).toBe("Retry failed")
    await retry.press("Enter")
    await popup.getByText("3 done", { exact: true }).waitFor()
    expect(await focused(page), "the button stays, so focus is not lost").toBe("Retry failed")
    expect(await retry.getAttribute("aria-disabled")).toBe("true")
    await page.keyboard.press("Escape")
    await popup.waitFor({ state: "detached" })
  })
})

describe.concurrent("task-progress", () => {
  it("wraps a long error instead of cutting it off", async ({ expect }) => {
    const error = `Could not write /very/long/${"folder".repeat(20)}/file.csv because the disk is full and nothing was saved.`
    const page = await mount(catalog, "tasks", { tasks: [{ id: "1", label: "Export", status: "error", error }] }, 320)
    const text = page.getByText(error)
    await text.waitFor()
    const box = await text.evaluate((e: HTMLElement) => ({ cut: e.scrollWidth - e.clientWidth, height: e.getBoundingClientRect().height }))
    expect(box.cut).toBeLessThanOrEqual(1)
    expect(box.height).toBeGreaterThan(30)
  })

  it("reaches Clear finished with Tab", async ({ expect }) => {
    const page = await preview("task-progress")
    await page.getByRole("button", { name: "Clear finished" }).waitFor()
    await page.keyboard.press("Tab")
    expect(await focused(page)).toBe("Clear finished")
  })
})

describe.concurrent("status-indicator", () => {
  const indicators = (props: Record<string, unknown>, width = 600) => mount(catalog, "indicators", { count: 100, tone: "success", label: "Synced", ...props }, width)

  it("makes every one a live region by default, and none with live={false}", async ({ expect }) => {
    const live = await indicators({})
    expect(await live.locator("#harness [role=status]").count()).toBe(100)
    const quiet = await indicators({ live: false })
    expect(await quiet.locator("#harness > span").count()).toBe(100)
    expect(await quiet.locator("#harness [role=status], #harness [aria-live]").count()).toBe(0)
  })

  it("keeps the dot round and beside the first line when the label wraps", async ({ expect }) => {
    const page = await indicators({ count: 1, label: "Waiting for the other computer to come back online" }, 120)
    const root = page.locator("#harness > span")
    const dot = await root.locator(".rounded-full").boundingBox()
    const all = await root.boundingBox()
    expect(all.height).toBeGreaterThan(30) // the label did wrap
    expect(dot.width).toBe(dot.height)
    expect(dot.y + dot.height / 2 - all.y).toBeCloseTo(10, 0) // the middle of a 20px line
  })

  it("stays in the middle of a row that is taller than it", async ({ expect }) => {
    const page = await indicators({ count: 1, className: "h-10" })
    const dot = await page.locator("#harness .rounded-full").boundingBox()
    const all = await page.locator("#harness > span").boundingBox()
    expect(all.height).toBe(40)
    expect(dot.y + dot.height / 2 - all.y).toBeCloseTo(20, 0)
  })

  it("shows an icon in place of the dot, hidden from assistive technology", async ({ expect }) => {
    const page = await indicators({ count: 1, icon: "!" })
    const root = page.locator("#harness > span")
    await root.waitFor()
    expect(await root.locator(".rounded-full").count()).toBe(0)
    expect(await root.locator("[aria-hidden=true]").textContent()).toBe("!")
    expect(await root.innerText()).toContain("Synced")
  })
})
