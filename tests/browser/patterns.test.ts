/** The behavior the patterns promise, tested on their own examples, and the two layouts they rely on. */
import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

const preview = (id: string, props: Record<string, unknown> = {}, width = 1100, height = 700) =>
  catalog.open(`preview/${id}?${new URLSearchParams({ theme: "light", density: "comfortable", p: JSON.stringify(props) })}`, { viewport: { width, height } })
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- playwright-core is borrowed at run time, without types
type Page = any
const focused = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement
    return el === document.body ? "nothing" : (el.getAttribute("aria-label") ?? (el as HTMLInputElement).labels?.[0]?.textContent ?? el.textContent ?? "").trim()
  })
const overflows = (page: Page): Promise<boolean> => page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth || document.documentElement.scrollHeight > document.documentElement.clientHeight)

describe.concurrent("task-focused", () => {
  it("submits with Enter, and takes a failed submit to the first field that needs attention", async ({ expect }) => {
    const page = await preview("pattern-task-focused")
    await page.getByLabel("Where is it?").fill("Hall")
    await page.getByLabel("Where is it?").press("Enter")
    await page.getByText("Say what is wrong.").waitFor()
    expect(await focused(page)).toBe("What is wrong?")
    expect(await page.getByLabel("What is wrong?").getAttribute("aria-invalid")).toBe("true")
    await page.getByLabel("What is wrong?").fill("Lamp is broken")
    expect(await page.getByText("Say what is wrong.").count()).toBe(0)
    await page.getByLabel("What is wrong?").press("Enter")
    await page.getByRole("heading", { name: "Something not working?" }).waitFor()
    expect(await focused(page)).toBe("Report a problem")
  })

  it("keeps what was typed when saving fails, and can retry", async ({ expect }) => {
    const page = await preview("pattern-task-focused", { fails: true })
    await page.getByLabel("What is wrong?").fill("Lamp is broken")
    await page.getByLabel("Where is it?").fill("Hall")
    const send = page.getByRole("button", { name: "Send report" })
    await send.press("Enter")
    await page.getByRole("alert").getByText("The report was not sent").waitFor()
    expect(await focused(page)).toBe("Send report")
    expect(await page.getByLabel("What is wrong?").inputValue()).toBe("Lamp is broken")
    await page.getByRole("alert").getByRole("button").press("Enter")
    await page.getByRole("heading", { name: "Something not working?" }).waitFor()
  })

  it("asks before losing input, and only then", async ({ expect }) => {
    const page = await preview("pattern-task-focused", { defaultOpen: false })
    await page.getByRole("button", { name: "Report a problem" }).press("Enter")
    expect(await focused(page)).toBe("What is wrong?")
    await page.getByRole("button", { name: "Cancel" }).press("Enter")
    expect(await focused(page)).toBe("Report a problem")

    await page.keyboard.press("Enter")
    await page.getByLabel("Details (optional)").fill("Since Monday")
    await page.getByRole("button", { name: "Cancel" }).press("Enter")
    await page.getByRole("alertdialog", { name: "Discard this report?" }).waitFor()
    await page.keyboard.press("Escape")
    await page.getByRole("alertdialog").waitFor({ state: "detached" })
    expect(await page.getByLabel("Details (optional)").inputValue()).toBe("Since Monday")
    await expect.poll(() => focused(page)).toBe("Cancel")

    await page.keyboard.press("Enter")
    await page.getByRole("button", { name: "Discard" }).press("Enter")
    await page.getByRole("heading", { name: "Something not working?" }).waitFor()
    await page.getByRole("alertdialog").waitFor({ state: "detached" })
    await expect.poll(() => focused(page)).toBe("Report a problem")
  })

  it("holds back closing or reloading the window only while something would be lost", async ({ expect }) => {
    const page = await preview("pattern-task-focused")
    /** What the browser, or the desktop starter's main process, goes by: was `beforeunload` cancelled? */
    const held = (): Promise<boolean> => page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })))
    await page.getByLabel("What is wrong?").waitFor()
    expect(await held()).toBe(false)
    await page.getByLabel("Details (optional)").fill("Since Monday")
    await expect.poll(held).toBe(true)
    await page.getByLabel("Details (optional)").fill("")
    await expect.poll(held).toBe(false)
    // Sending it leaves nothing to lose.
    await page.getByLabel("What is wrong?").fill("Lamp is broken")
    await page.getByLabel("Where is it?").fill("Hall")
    await expect.poll(held).toBe(true)
    await page.getByRole("button", { name: "Send report" }).press("Enter")
    await page.getByRole("heading", { name: "Something not working?" }).waitFor()
    expect(await held()).toBe(false)
  })

  it("keeps the main action in view while the form scrolls, in a small window", async ({ expect }) => {
    const page = await preview("pattern-task-focused", {}, 360, 320)
    const send = page.getByRole("button", { name: "Send report" })
    await page.getByLabel("Details (optional)").scrollIntoViewIfNeeded()
    const box = await send.boundingBox()
    expect(box.y + box.height).toBeLessThanOrEqual(320)
    expect(await overflows(page)).toBe(false)
  })
})

describe.concurrent("master-detail", () => {
  const rows = (page: Page) => page.getByRole("list", { name: "Recordings" }).getByRole("button")

  it("keeps the focus in the list, marks the open item and scrolls the panes apart", async ({ expect }) => {
    const page = await preview("pattern-master-detail", {}, 1100, 400)
    await rows(page).nth(1).press("Enter")
    await page.getByRole("heading", { name: "Harbour bells" }).waitFor()
    expect(await focused(page)).toContain("Harbour bells")
    expect(await rows(page).nth(1).getAttribute("aria-current")).toBe("true")
    const list = page.getByRole("list", { name: "Recordings" })
    expect(await list.evaluate((el: Element) => el.scrollHeight > el.clientHeight)).toBe(true)
    await list.evaluate((el: Element) => el.scrollTo(0, 200))
    expect(await page.getByRole("heading", { name: "Harbour bells" }).isVisible()).toBe(true)
    expect(await overflows(page)).toBe(false)
  })

  it("starts a newly opened item at its top", async ({ expect }) => {
    const page = await preview("pattern-master-detail", {}, 1100, 180)
    const scrollTop = (name: string): Promise<number> => page.getByRole("article", { name }).evaluate((el: Element) => el.scrollTop)
    await rows(page).nth(1).press("Enter")
    await page.getByRole("article", { name: "Harbour bells" }).waitFor()
    await page.getByRole("article", { name: "Harbour bells" }).evaluate((el: Element) => el.scrollTo(0, el.scrollHeight))
    expect(await scrollTop("Harbour bells")).toBeGreaterThan(0)
    await rows(page).nth(2).press("Enter")
    expect(await scrollTop("Night train")).toBe(0)
  })

  it("shows one pane when narrow, and goes back to the same item, scroll position and filter", async ({ expect }) => {
    const page = await preview("pattern-master-detail", {}, 360, 400)
    await page.getByLabel("Filter recordings").fill("e")
    const list = page.getByRole("list", { name: "Recordings" })
    const row = rows(page).filter({ hasText: "Ferry engine" })
    await row.focus()
    const scrolled = await list.evaluate((el: Element) => el.scrollTop)
    expect(scrolled).toBeGreaterThan(0)
    await page.keyboard.press("Enter")
    await page.getByRole("heading", { name: "Ferry engine" }).waitFor()
    expect(await list.isVisible()).toBe(false)
    expect(await focused(page)).toBe("Back to recordings")
    await page.keyboard.press("Enter")
    await list.waitFor()
    expect(await focused(page)).toContain("Ferry engine")
    expect(await list.evaluate((el: Element) => el.scrollTop)).toBe(scrolled)
    expect(await page.getByLabel("Filter recordings").inputValue()).toBe("e")
    expect(await overflows(page)).toBe(false)
  })

  for (const [name, width] of [["wide", 1100], ["narrow", 360]] as const) {
    it(`asks before deleting, then moves the focus to the next item (${name})`, async ({ expect }) => {
      const page = await preview("pattern-master-detail", {}, width)
      await rows(page).nth(1).press("Enter")
      await page.getByRole("button", { name: "Delete" }).press("Enter")
      await page.getByRole("alertdialog", { name: 'Delete "Harbour bells"?' }).waitFor()
      await page.keyboard.press("Escape")
      await page.getByRole("alertdialog").waitFor({ state: "detached" })
      await expect.poll(() => focused(page)).toBe("Delete")
      await page.keyboard.press("Enter")
      await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).press("Enter")
      await page.getByRole("alertdialog").waitFor({ state: "detached" })
      await expect.poll(() => focused(page)).toContain("Night train")
      expect(await rows(page).filter({ hasText: "Harbour bells" }).count()).toBe(0)
    })
  }

  it("says why the list is empty", async ({ expect }) => {
    const page = await preview("pattern-master-detail")
    await page.getByLabel("Filter recordings").fill("zzz")
    await page.getByText("No matches").waitFor()
    await page.getByRole("button", { name: "Clear filter" }).press("Enter")
    expect(await rows(page).count()).toBe(14)
    expect(await focused(page)).toBe("Filter recordings")
    const none = await preview("pattern-master-detail", { empty: true })
    await none.getByText("No recordings yet").waitFor()
  })
})

describe.concurrent("master-detail-01", () => {
  /** The demo in a box of its own width, inside a wide window. */
  const inBox = async (width: number) => {
    const page = await preview("master-detail-01")
    await page.getByRole("list", { name: "Files" }).waitFor()
    const resize = (to: number) => page.evaluate((w: number) => ((document.querySelector("#root > div") as HTMLElement).style.width = `${w}px`), to)
    await resize(width)
    return { page, resize, files: page.getByRole("list", { name: "Files" }), back: page.getByRole("button", { name: "Back to files" }) }
  }

  it("goes by its own width, not the window's", async ({ expect }) => {
    const { page, resize, files, back } = await inBox(420)
    await files.getByRole("button").nth(1).press("Enter")
    await back.waitFor()
    expect(await files.isVisible()).toBe(false)
    expect(await focused(page)).toBe("Back to files")
    await resize(900)
    await files.waitFor()
    expect(await back.isVisible()).toBe(false)
    expect(await focused(page)).toContain("users") // where Back would have gone
  })

  it("switches at 640px", async ({ expect }) => {
    // The demo's box has a border of 1px on both sides.
    const { page, resize } = await inBox(642)
    const empty = page.getByText("Select a file to see its details.")
    await empty.waitFor()
    await resize(641)
    await empty.waitFor({ state: "detached" })
    expect(await page.getByRole("list", { name: "Files" }).isVisible()).toBe(true)
  })

  it("leaves the focus alone when it is not in the pane that goes away", async ({ expect }) => {
    const { page, resize, files } = await inBox(900)
    await files.getByRole("button").nth(1).click()
    await page.evaluate(() => (document.activeElement as HTMLElement).blur())
    await resize(420)
    await page.getByRole("button", { name: "Back to files" }).waitFor()
    expect(await focused(page)).toBe("nothing")
  })
})

describe.concurrent("app-frame-01", () => {
  it("still scrolls and pads the page unless told otherwise", async ({ expect }) => {
    const styles = async (id: string) => {
      const page = await preview(id)
      await page.locator("main").waitFor()
      return page.evaluate(() => {
        const area = document.querySelector("main")!.firstElementChild!
        return { overflow: getComputedStyle(area).overflowY, padding: getComputedStyle(area.firstElementChild!).paddingTop, fills: area.firstElementChild!.clientHeight === area.clientHeight }
      })
    }
    expect(await styles("app-frame-01")).toMatchObject({ overflow: "auto", padding: "24px" })
    expect(await styles("pattern-master-detail")).toEqual({ overflow: "hidden", padding: "0px", fills: true })
  })
})

describe("the catalog's Patterns page", () => {
  it("shows each pattern with a live example, and links to its parts", async ({ expect }) => {
    const page = await catalog.open("/catalog/patterns")
    const example = page.frameLocator('iframe[title="Master-detail example"]')
    await example.getByRole("list", { name: "Recordings" }).waitFor({ timeout: 20_000 })
    await page.getByRole("navigation", { name: "Patterns" }).getByRole("link", { name: "Task-focused" }).click()
    await page.getByRole("heading", { name: "Free to change" }).waitFor()
    await page.frameLocator('iframe[title="Task-focused example"]').getByLabel("What is wrong?").waitFor({ timeout: 20_000 })
    expect(await page.getByRole("link", { name: "app-frame-01" }).getAttribute("href")).toBe("#/catalog/items/app-frame-01")
    await page.evaluate(() => (window.location.hash = "/catalog/patterns/none"))
    await page.getByText("No such pattern").waitFor()
  })
})
