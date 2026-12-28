/** Range bars: keyboard, what assistive tech reads, the bars against their scale, odd data and little room. */
import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- playwright-core is borrowed at run time, without types
type Page = any
type Options = { state?: string; width?: number; density?: "comfortable" | "compact" }

async function preview(props: Record<string, unknown> = {}, { state = "default", width = 1100, density = "comfortable" }: Options = {}): Promise<Page> {
  const query = new URLSearchParams({ state, theme: "light", density, p: JSON.stringify(props) })
  const page = await catalog.open(`preview/range-bars?${query}`, { viewport: { width, height: 800 } })
  await page.locator("ul[aria-label], p").first().waitFor()
  return page
}

const row = (id: string, low: number | null, high: number | null, label = id) => ({ id, label, low, high })

/** Each bar's left and right end in percent of its track, null where there is no bar. */
const bars = (page: Page): Promise<([number, number] | null)[]> =>
  page.locator("[data-slot=range-track]").evaluateAll((tracks: Element[]) =>
    tracks.map((track) => {
      const bar = track.firstElementChild?.getBoundingClientRect()
      const box = track.getBoundingClientRect()
      return bar ? [((bar.left - box.left) / box.width) * 100, ((bar.right - box.left) / box.width) * 100] : null
    }),
  )

function near(expect: typeof import("vitest").expect, actual: [number, number] | null, from: number, to: number) {
  expect(actual).not.toBeNull()
  expect(Math.abs(actual![0] - from), `left end ${actual![0]} for ${from}`).toBeLessThan(0.6)
  expect(Math.abs(actual![1] - to), `right end ${actual![1]} for ${to}`).toBeLessThan(0.6)
}

/** How far apart the same edge of one column is between rows. */
const spread = (page: Page, slot: string, edge: "left" | "right"): Promise<number> =>
  page.locator(`[data-slot=${slot}]`).evaluateAll(
    (cells: Element[], side: "left" | "right") => {
      const at = cells.map((cell) => cell.getBoundingClientRect()[side])
      return Math.max(...at) - Math.min(...at)
    },
    edge,
  )

const overflow = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const list = document.querySelector("ul[aria-label]")!
    return Math.max(document.documentElement.scrollWidth - window.innerWidth, list.scrollWidth - list.clientWidth)
  })

describe.concurrent("range-bars", () => {
  it("selects a row by keyboard and presses only that one", async ({ expect }) => {
    const page = await preview()
    const list = page.getByRole("list", { name: "Response time per service" })
    const rows = list.getByRole("button")
    expect(await rows.count()).toBe(5)
    expect(await list.locator("[aria-pressed=true]").count()).toBe(0)
    await page.keyboard.press("Tab")
    await page.keyboard.press("Tab")
    await page.keyboard.press("Enter")
    await page.getByText("Selected: Search").waitFor()
    expect(await rows.nth(1).getAttribute("aria-pressed")).toBe("true")
    await page.keyboard.press("Tab")
    await page.keyboard.press("Space")
    await page.getByText("Selected: Billing and invoicing").waitFor()
    expect(await list.locator("[aria-pressed=true]").count()).toBe(1)
    expect(await rows.nth(2).getAttribute("aria-pressed")).toBe("true")
  })

  it("names each row once: label, low to high, detail", async ({ expect }) => {
    const page = await preview()
    for (const name of ["Sign-in, 40 ms to 180 ms, in 3 regions", "Mail, no value, in 2 regions"]) {
      expect(await page.getByRole("button", { name, exact: true }).count(), name).toBe(1)
    }
    const first = await page.getByRole("button").first().ariaSnapshot()
    expect(first.match(/40 ms/g)).toHaveLength(1)
    expect(first.match(/3 regions/g)).toHaveLength(1)
  })

  it("is only read without onSelect", async ({ expect }) => {
    const page = await preview({ useCase: "prices", selectable: false })
    const list = page.getByRole("list", { name: "Price range per product" })
    expect(await list.getByRole("listitem").count()).toBe(4)
    expect(await list.locator("button, [tabindex], [aria-pressed]").count()).toBe(0)
    await page.keyboard.press("Tab")
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true)
    const item = await list.getByRole("listitem").first().ariaSnapshot()
    expect(item).toContain("Cable, $8.00 to $24.00, from 12 sellers")
    expect(item.match(/\$8\.00/g)).toHaveLength(1)
  })

  it("draws the bars on the scale of all rows", async ({ expect }) => {
    const page = await preview({ rows: [row("a", 0, 50), row("b", 25, 100), row("c", 50, 75)] })
    const [a, b, c] = await bars(page)
    near(expect, a, 0, 50)
    near(expect, b, 25, 100)
    near(expect, c, 50, 75)
  })

  it("cuts off at the ends of a domain, also a reversed one", async ({ expect }) => {
    const rows = [row("a", -50, 25), row("b", 75, 500), row("c", 200, 300), row("d", -9, -5)]
    for (const domain of [[0, 100], [100, 0]]) {
      const page = await preview({ rows, domain })
      const [a, b, c, d] = await bars(page)
      near(expect, a, 0, 25)
      near(expect, b, 75, 100)
      expect(c![1]).toBeCloseTo(100, 0)
      expect(c![0]).toBeGreaterThan(90)
      expect(d![0]).toBeCloseTo(0, 0)
      expect(d![1]).toBeLessThan(10)
      expect(await page.getByRole("button", { name: "c, 200 to 300", exact: true }).count()).toBe(1)
    }
  })

  it("keeps equal low and high visible and inside the track", async ({ expect }) => {
    const page = await preview({ rows: [row("start", 0, 0), row("middle", 50, 50), row("end", 100, 100)] })
    const all = await bars(page)
    for (const bar of all) {
      expect(bar![1] - bar![0]).toBeGreaterThan(0.5)
      expect(bar![0]).toBeGreaterThanOrEqual(-0.1)
      expect(bar![1]).toBeLessThanOrEqual(100.1)
    }
    expect(all[2]![1]).toBeCloseTo(100, 0)
  })

  it("copes with a scale of no width", async ({ expect }) => {
    for (const props of [{ rows: [row("a", 7, 7), row("b", 7, 7)] }, { rows: [row("a", 7, 7), row("b", 7, 7)], domain: [7, 7] }]) {
      const page = await preview(props)
      for (const bar of await bars(page)) {
        expect(bar![0]).toBeCloseTo(50, 0)
        expect(bar![1]).toBeGreaterThan(50)
      }
    }
  })

  it("shows a dash for a missing value and draws no bar; low above high keeps its numbers", async ({ expect }) => {
    // JSON has no NaN or Infinity: they arrive as null, and a string stands for any other non-number.
    const page = await preview({ rows: [row("none", null, null), row("low", null, 8), row("high", 2, null), row("text", "x" as unknown as number, 8), row("swapped", 10, 0)] })
    const drawn = await bars(page)
    expect(drawn.slice(0, 4)).toEqual([null, null, null, null])
    near(expect, drawn[4], 0, 100)
    expect(await page.locator("[data-slot=range-low]").allInnerTexts()).toEqual(["–", "–", "2", "–", "10"])
    expect(await page.locator("[data-slot=range-high]").allInnerTexts()).toEqual(["–", "8", "–", "8", "0"])
    for (const name of ["none, no value", "low, no value to 8", "high, 2 to no value", "swapped, 10 to 0"]) {
      expect(await page.getByRole("button", { name, exact: true }).count(), name).toBe(1)
    }
  })

  it("has a loading and an empty state", async ({ expect }) => {
    const loading = await preview({}, { state: "loading" })
    const list = loading.locator("ul[aria-busy=true]")
    await list.waitFor()
    expect(await list.locator("[data-slot=skeleton]").count()).toBeGreaterThan(8)
    expect(await loading.getByRole("button").count()).toBe(0)
    const empty = await preview({}, { state: "empty" })
    await empty.getByText("Nothing to compare yet.").waitFor()
    expect(await empty.getByRole("list").count()).toBe(0)
  })

  it.for(["comfortable", "compact"] as const)("lines up its columns, %s", async (density, { expect }) => {
    for (const useCase of ["services", "prices", "salaries"]) {
      const page = await preview({ useCase }, { density })
      for (const [slot, edge] of [["range-label", "left"], ["range-low", "right"], ["range-track", "left"], ["range-track", "right"], ["range-high", "right"]] as const) {
        expect(await spread(page, slot, edge), `${useCase} ${slot} ${edge}`).toBeLessThan(0.6)
      }
      if (useCase !== "salaries") expect(await spread(page, "range-detail", "left")).toBeLessThan(0.6)
      // One line per row where there is room.
      expect((await page.getByRole("button").first().boundingBox()).height).toBeLessThan(40)
    }
  })

  it.for(["comfortable", "compact"] as const)("needs no sideways scrolling at 360 px, %s", async (density, { expect }) => {
    const long = { id: "long", label: "An unusually long name for one single thing that has to wrap", low: 1, high: 1_234_567_890, detail: "a fairly long detail text" }
    const unbroken = { id: "word", label: "W".repeat(80), low: -1_234_567_890, high: 5, detail: "D".repeat(40) }
    for (const props of [{ useCase: "services" }, { useCase: "prices" }, { useCase: "salaries" }, { rows: [long, unbroken] }]) {
      const page = await preview(props, { density, width: 360 })
      for (const width of [360, 600]) {
        await page.setViewportSize({ width, height: 800 })
        expect(await overflow(page), `${JSON.stringify(props).slice(0, 30)} at ${width}`).toBeLessThanOrEqual(0)
        const track = await page.locator("[data-slot=range-track]").first().boundingBox()
        expect(track.width).toBeGreaterThanOrEqual(44)
        expect(await spread(page, "range-track", "left")).toBeLessThan(0.6)
        expect(await spread(page, "range-track", "right")).toBeLessThan(0.6)
      }
    }
  }, 90_000) // four pages; slow when the machine is busy
})
