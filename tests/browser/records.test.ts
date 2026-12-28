/** The components and extensions that came from the invoice app: what goes wrong by keyboard, in little room or with bad input. */
import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

const preview = (id: string, props: Record<string, unknown> = {}, state = "default", width = 1100) =>
  catalog.open(`preview/${id}?${new URLSearchParams({ state, theme: "light", density: "comfortable", p: JSON.stringify(props) })}`, { viewport: { width, height: 800 } })
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- playwright-core is borrowed at run time, without types
type Page = any
const focused = (page: Page): Promise<string> => page.evaluate(() => (document.activeElement === document.body ? "nothing" : (document.activeElement!.getAttribute("aria-label") ?? document.activeElement!.textContent ?? "").trim()))
const overflow = (page: Page): Promise<number> => page.locator("[data-slot=table-container]").evaluate((t: Element) => t.scrollWidth - t.clientWidth)

describe.concurrent("data-table", () => {
  it("keeps the focus and the page when a row menu changes the data", async ({ expect }) => {
    const page = await preview("data-table", { responsive: true, initialPageSize: 10 })
    await page.getByRole("button", { name: "Go to next page" }).press("Enter")
    await page.getByText("Page 2 of 3").waitFor()
    await page.getByRole("button", { name: "Actions for report-12.csv" }).press("Enter")
    const item = page.getByRole("menuitem", { name: "Open in the default application" })
    await item.waitFor()
    expect((await item.boundingBox()).height).toBeLessThan(40) // one line
    await page.getByRole("menuitem", { name: "Mark as reviewed" }).press("Enter")
    await page.getByText("Reviewed", { exact: true }).waitFor()
    await expect.poll(() => focused(page)).toBe("Actions for report-12.csv")
    expect(await page.getByText("Page 2 of 3").count()).toBe(1)
  })

  it("goes back to the first page for a new order, and keeps the focus on the heading", async ({ expect }) => {
    const page = await preview("data-table", { responsive: true, initialPageSize: 10 })
    await page.getByRole("button", { name: "Go to next page" }).press("Enter")
    await page.getByText("Page 2 of 3").waitFor()
    await page.getByRole("button", { name: "Size" }).press("Enter")
    await page.getByText("Page 1 of 3").waitFor()
    expect(await focused(page)).toBe("Size")
    expect(await page.getByRole("columnheader", { name: "Size" }).getAttribute("aria-sort")).toBe("descending")
  })

  it("keeps the focus on a page button that reaches the last page", async ({ expect }) => {
    const page = await preview("data-table", { responsive: true, initialPageSize: 20 })
    const next = page.getByRole("button", { name: "Go to next page" })
    await next.press("Enter")
    await page.getByText("Page 2 of 2").waitFor()
    expect(await focused(page)).toBe("Go to next page")
    expect(await next.isDisabled()).toBe(true)
    await page.keyboard.press("Enter")
    expect(await page.getByText("Page 2 of 2").count()).toBe(1)
  })

  it("moves columns under the first one when there is no room, highest number first, and back again", async ({ expect }) => {
    const page = await preview("data-table", { responsive: true, initialPageSize: 10 })
    const headings = () => page.getByRole("columnheader").count()
    await page.locator("tbody tr").first().waitFor()
    expect(await headings()).toBe(6)
    const seen: number[] = []
    for (const width of [620, 520, 430, 360]) {
      await page.setViewportSize({ width, height: 800 })
      await page.waitForTimeout(150)
      expect(await overflow(page), `at ${width}`).toBeLessThanOrEqual(1)
      seen.push(await headings())
    }
    expect(seen).toEqual([...seen].sort((a, b) => b - a))
    expect(seen.at(-1)).toBeLessThan(6)
    const row = await page.locator("tbody tr").first().innerText()
    for (const value of ["Owner:", "Ada", "Changed:", "2026-01-14"]) expect(row).toContain(value)
    // Sorting by a heading that has moved works, and keeps its place.
    await page.getByRole("button", { name: "Changed" }).press("Enter")
    await page.waitForTimeout(150)
    expect(await focused(page)).toBe("Changed")
    expect(await page.getByRole("columnheader").first().getAttribute("aria-sort")).toBe("descending")
    await page.setViewportSize({ width: 1100, height: 800 })
    await expect.poll(headings).toBe(6)
  })

  it("still hides columns from the menu, moved or not", async ({ expect }) => {
    const page = await preview("data-table", { responsive: true, initialPageSize: 10 }, "default", 400)
    await page.getByText("Owner:").first().waitFor()
    await page.getByRole("button", { name: "Columns" }).press("Enter")
    const owner = page.getByRole("menuitemcheckbox", { name: "Owner" })
    expect(await owner.getAttribute("aria-checked")).toBe("true")
    await owner.press("Enter")
    await expect.poll(() => page.getByText("Owner:").count()).toBe(0)
  })
})

describe.concurrent("dialogs and shortcuts", () => {
  it("offers three actions, starts on Cancel, and reports the one chosen", async ({ expect }) => {
    const page = await preview("confirm-dialog", { threeActions: true }, "open")
    const dialog = page.getByRole("alertdialog")
    await dialog.waitFor()
    await expect.poll(() => focused(page)).toBe("Cancel")
    expect(await dialog.getByRole("button").allInnerTexts()).toEqual(["Cancel", "Don't save", "Save"])
    await dialog.getByRole("button", { name: "Don't save" }).press("Enter")
    await page.getByText("Answer: don't save").waitFor()
    await dialog.waitFor({ state: "detached" })
  })

  it("returns the focus to the opener, or to the host's choice when the opener is gone", async ({ expect }) => {
    const page = await preview("confirm-dialog", { threeActions: true })
    const dialog = page.getByRole("alertdialog")
    await page.getByRole("button", { name: "Close document" }).press("Enter")
    await dialog.getByRole("button", { name: "Cancel" }).press("Enter")
    await dialog.waitFor({ state: "detached" })
    await expect.poll(() => focused(page)).toBe("Close document")
    await page.keyboard.press("Enter")
    await dialog.getByRole("button", { name: "Save", exact: true }).press("Enter")
    await dialog.waitFor({ state: "detached" })
    await expect.poll(() => focused(page)).toBe("Reopen document")
  })

  it("does not open the palette or move the sidebar behind an open dialog", async ({ expect }) => {
    const page = await catalog.open("preview/app-frame-01?state=default&theme=light&density=comfortable")
    const toggle = page.getByRole("button", { name: /^(Collapse|Expand) sidebar$/ })
    await toggle.waitFor()
    const before = await toggle.getAttribute("aria-label")
    const fake = (open: boolean) =>
      page.evaluate((isOpen: boolean) => {
        document.querySelector("#test-modal")?.remove()
        if (isOpen) document.body.insertAdjacentHTML("beforeend", '<div id="test-modal" data-slot="dialog-content" data-open></div>')
      }, open)
    await fake(true)
    await page.keyboard.press("Control+b")
    await page.waitForTimeout(100)
    expect(await toggle.getAttribute("aria-label")).toBe(before)
    await fake(false)
    await page.keyboard.press("Control+b")
    await expect.poll(() => toggle.getAttribute("aria-label")).not.toBe(before)

    const desk = await catalog.open("desktop-01")
    await desk.locator("#root button").first().waitFor()
    await desk.evaluate(() => document.body.insertAdjacentHTML("beforeend", '<div id="test-modal" data-slot="alert-dialog-content" data-open></div>'))
    await desk.keyboard.press("Control+k")
    await desk.waitForTimeout(200)
    expect(await desk.getByRole("dialog").count()).toBe(0)
    await desk.evaluate(() => document.querySelector("#test-modal")!.remove())
    await desk.keyboard.press("Control+k")
    await desk.getByRole("dialog").waitFor()
    await desk.keyboard.press("Control+k") // its own dialog does not hold it open
    await desk.getByRole("dialog").waitFor({ state: "detached" })
  })
})

describe.concurrent("sortable-header", () => {
  it("alternates, from its first direction", async ({ expect }) => {
    const page = await preview("sortable-header")
    const cell = page.getByRole("columnheader")
    expect(await cell.getAttribute("aria-sort")).toBe("none")
    for (const direction of ["ascending", "descending", "ascending"]) {
      await page.getByRole("button", { name: "Name" }).press("Enter")
      await expect.poll(() => cell.getAttribute("aria-sort")).toBe(direction)
    }
  })
})

describe.concurrent("long-text", () => {
  it("shows all of it on keyboard focus, and leaves text that fits out of the tab order", async ({ expect }) => {
    const text = "W".repeat(300)
    const page = await preview("long-text", { text, lines: "2" })
    await expect.poll(() => page.locator("[data-slot=tooltip-trigger][tabindex='0']").count()).toBe(2)
    await page.keyboard.press("Tab")
    const full = page.locator("[data-slot=tooltip-content]")
    await full.waitFor()
    expect(await full.innerText()).toBe(text)
    await page.keyboard.press("Escape")
    await full.waitFor({ state: "detached" })
  })
})

describe.concurrent("date-field", () => {
  const field = async (props = {}, state = "default") => {
    const page = await preview("date-field", props, state)
    const input = page.getByLabel("Due date")
    await input.waitFor()
    return { page, input }
  }
  it("completes a year typed with two digits", async ({ expect }) => {
    const { page, input } = await field()
    await input.focus()
    await page.keyboard.type("040526")
    await input.blur()
    await expect.poll(() => input.inputValue()).toBe("2026-04-05")
    expect(await input.getAttribute("aria-invalid")).toBe(null)
  })
  it("takes any year when no limit is set", async ({ expect }) => {
    const { input } = await field()
    await input.fill("1987-06-05")
    await input.blur()
    expect(await input.inputValue()).toBe("1987-06-05")
    expect(await input.getAttribute("aria-invalid")).toBe(null)
  })
  it("explains a date outside the limits and an unfinished one, but not while typing", async ({ expect }) => {
    const { page, input } = await field({ initial: "", minYear: 2026, maxYear: 2026 })
    await input.focus()
    await page.keyboard.type("04")
    expect(await page.getByRole("alert").count()).toBe(0)
    await input.blur()
    await page.getByText("Enter a complete date.").waitFor()
    await input.fill("2027-01-01")
    await input.blur()
    await page.getByText(/^Enter a date from Jan 1, 2026 to Dec 31, 2026\.$/).waitFor()
    expect(await input.getAttribute("aria-invalid")).toBe("true")
  })
})

describe.concurrent("create-combobox", () => {
  const open = async (props = {}, state = "default") => {
    const page = await preview("create-combobox", props, state)
    await page.getByRole("button", { name: /^Project/ }).press("Enter")
    const search = page.getByPlaceholder("Search")
    await search.waitFor()
    return { page, search, trigger: page.getByRole("button", { name: /^Project/ }) }
  }
  it("picks by keyboard, also by description", async ({ expect }) => {
    const { page, search, trigger } = await open()
    await search.fill("design")
    expect(await page.getByRole("option").first().innerText()).toContain("Website")
    await search.press("Enter")
    await search.waitFor({ state: "detached" })
    expect(await trigger.getAttribute("aria-label")).toBe("Project: Website")
    await expect.poll(() => focused(page)).toBe("Project: Website")
  })
  it("creates what is missing, offers no duplicate, and explains a refusal", async ({ expect }) => {
    const { page, search, trigger } = await open()
    await search.fill("  mobile   APP ")
    expect(await page.getByRole("option").count()).toBe(1)
    await search.fill("x")
    await page.getByRole("option", { name: 'Create "x"' }).click()
    await page.getByText("Use at least two characters.").waitFor()
    expect(await search.inputValue()).toBe("x")
    await search.fill("Annual  report")
    await search.press("Enter")
    await search.waitFor({ state: "detached" })
    expect(await trigger.getAttribute("aria-label")).toBe("Project: Annual report")
  })
  it("says so when there is nothing to pick", async () => {
    const { page, search } = await open({ creatable: false }, "empty")
    await page.getByText("No entries yet.").waitFor()
    await search.fill("x")
    await page.getByText("No matches.").waitFor()
  })
})

describe.concurrent("editable-table", () => {
  it("adds, edits and removes rows by keyboard", async ({ expect }) => {
    const page = await preview("editable-table")
    await page.getByRole("button", { name: "Add entry" }).press("Enter")
    await expect.poll(() => focused(page)).toBe("Date, entry 3")
    await page.getByLabel("Hours, entry 3").fill("4")
    await page.getByText("Total: 7.5 hours").waitFor()
    await page.getByLabel("Hours, entry 3").fill("four")
    await page.getByText("Enter a number.").waitFor()
    expect(await page.getByLabel("Hours, entry 3").getAttribute("aria-invalid")).toBe("true")
    await page.getByRole("button", { name: "Remove entry 1" }).press("Enter")
    await expect.poll(() => focused(page)).toBe("Remove entry 1")
    expect(await page.getByLabel("Task, entry 1").inputValue()).toBe("Interviews")
    for (let i = 0; i < 2; i++) await page.getByRole("button", { name: "Remove entry 1" }).press("Enter")
    await page.getByText("Nothing here yet.").waitFor()
    await expect.poll(() => focused(page)).toBe("Add entry")
  })
  it("needs no sideways scrolling in little room, also with more columns", async ({ expect }) => {
    for (const columnCount of [3, 5]) {
      const page = await preview("editable-table", { columnCount }, "default", 360)
      await page.getByLabel("Task, entry 1").waitFor()
      expect(await page.getByLabel(/, entry 1$/).count()).toBe(columnCount)
      expect(await overflow(page)).toBe(0)
    }
  })
})
