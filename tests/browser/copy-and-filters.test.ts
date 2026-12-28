/** What came from the trim code app: copying, filtering by date, and a page that scrolls in one place only. */
import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

const route = (id: string, props: Record<string, unknown> = {}, state = "default") => `preview/${id}?${new URLSearchParams({ state, theme: "light", density: "comfortable", p: JSON.stringify(props) })}`

describe.concurrent("copy-button", () => {
  /** A clipboard that answers when the test says so. */
  const open = async (props = {}) => {
    const page = await catalog.open(route("copy-button", props))
    const button = page.getByRole("button", { name: /^(Copy|Copied|Could not copy)$/ })
    await button.waitFor()
    // The button first shows in the fallback font, which makes it wider. Its size counts once the web font is there.
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.evaluate(() => {
      const w = window as unknown as { copied: string[]; answer: (ok: boolean) => void }
      w.copied = []
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: (text: string) => new Promise<void>((resolve, reject) => { w.copied.push(text); w.answer = (ok) => (ok ? resolve() : reject(new DOMException("denied", "NotAllowedError"))) }) },
      })
    })
    const answer = (ok: boolean) => page.evaluate((x: boolean) => (window as unknown as { answer: (ok: boolean) => void }).answer(x), ok)
    return { page, button, answer }
  }

  it("says Copied only after the clipboard took the exact text, without moving, and then goes back", async ({ expect }) => {
    const { page, button, answer } = await open()
    await page.getByLabel("Order number").fill("  0045  xY ")
    const before = await button.boundingBox()
    await button.press("Enter")
    await page.waitForTimeout(200)
    expect((await button.innerText()).trim()).toBe("Copy")
    await answer(true)
    await page.getByRole("button", { name: "Copied", exact: true }).waitFor()
    await page.getByRole("status").getByText("Copied").waitFor({ state: "attached" })
    expect(await page.evaluate(() => (window as unknown as { copied: string[] }).copied)).toEqual(["  0045  xY "])
    expect(await button.boundingBox()).toEqual(before)
    await page.getByRole("button", { name: "Copy", exact: true }).waitFor()
  })

  it("says when the clipboard refused, and never Copied", async ({ expect }) => {
    const { page, button, answer } = await open()
    await button.click()
    await answer(false)
    await page.getByRole("button", { name: "Could not copy" }).waitFor()
    expect(await page.getByText("Copied").locator("visible=true").count()).toBe(0)
  })

  it("takes Copied back when the text changes, and cannot copy nothing", async ({ expect }) => {
    const { page, button, answer } = await open()
    await button.click()
    await answer(true)
    await page.getByRole("button", { name: "Copied", exact: true }).waitFor()
    await page.getByLabel("Order number").fill("other")
    expect((await button.innerText()).trim()).toBe("Copy")
    await page.getByLabel("Order number").fill("")
    expect(await button.isDisabled()).toBe(true)
  })
})

describe.concurrent("date-range-field", () => {
  it("filters with either side open and explains an end before the start, but not while typing", async ({ expect }) => {
    const page = await catalog.open(route("date-range-field", { list: true }))
    const to = page.getByRole("group", { name: "Visited" }).getByLabel("To")
    await page.getByText("4 of 5 visits").waitFor()
    await to.focus()
    await page.keyboard.type("0304202") // the year is not complete
    await page.getByText("4 of 5 visits").waitFor()
    expect(await page.getByRole("alert").count()).toBe(0)
    await page.keyboard.type("6")
    await page.getByText("2 of 5 visits").waitFor()
    await to.fill("2026-03-01")
    await page.getByText("This is before the start date.").waitFor()
    expect(await to.getAttribute("aria-invalid")).toBe("true")
  })

  it("has room for the whole year, also in compact density and with the larger text of a phone", async ({ expect }) => {
    for (const width of [900, 360]) {
      const page = await catalog.open(route("date-range-field").replace("comfortable", "compact"), { viewport: { width, height: 400 } })
      const from = page.getByLabel("From")
      await from.waitFor()
      const { has, needs } = await from.evaluate((input: HTMLElement) => {
        const has = input.offsetWidth
        input.style.width = "max-content"
        return { has, needs: input.offsetWidth }
      })
      expect(has, `${width}px wide`).toBeGreaterThanOrEqual(needs)
    }
  })
})

describe.concurrent("filter-bar", () => {
  it("names the choice that filters nothing, and clears a date range as well", async ({ expect }) => {
    const page = await catalog.open(route("filter-bar", { dates: true }))
    const status = page.getByRole("combobox", { name: "Filter by Status" })
    await status.getByText("All statuses", { exact: true }).waitFor()
    const clear = page.getByRole("button", { name: "Clear filters" })
    expect(await clear.count()).toBe(0)
    await page.getByLabel("From").fill("2026-03-01")
    await clear.press("Enter")
    expect(await page.getByLabel("From").inputValue()).toBe("")
    await clear.waitFor({ state: "detached" })
  })
})

describe.concurrent("app-frame-01", () => {
  it("scrolls the page only, also with positioned content far down", async ({ expect }) => {
    const page = await catalog.open(route("app-frame-01"))
    await page.locator("main").waitFor()
    const heights = await page.evaluate(() => {
      const area = document.querySelector("main > div")!
      const height = () => document.documentElement.scrollHeight
      const before = height()
      const long = document.createElement("div")
      long.style.height = "3000px"
      const label = document.createElement("span")
      Object.assign(label.style, { position: "absolute", marginTop: "2990px" })
      label.textContent = "for screen readers"
      long.append(label)
      area.append(long)
      return { before, after: height(), area: area.scrollHeight }
    })
    expect(heights.after).toBe(heights.before)
    expect(heights.area).toBeGreaterThan(3000)
  })
})
