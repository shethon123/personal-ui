/** Numbers people read at a glance: nothing cut off, an honest scale, and enough contrast. */
import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

const preview = (id: string, props: Record<string, unknown> = {}, width = 1100, theme = "light") =>
  catalog.open(`preview/${id}?${new URLSearchParams({ theme, density: "comfortable", p: JSON.stringify(props) })}`, { viewport: { width, height: 700 } })

describe.concurrent("metric strip", () => {
  const measure = async (width: number) => {
    const page = await preview("metric-strip", {}, width)
    await page.locator("dl dt").first().waitFor()
    return page.locator("dl").evaluate((dl: HTMLElement) => ({
      columns: getComputedStyle(dl).gridTemplateColumns.split(" ").length,
      cutOff: [...dl.querySelectorAll("dt, dd, dd span")].filter((e) => e.scrollWidth > e.clientWidth && getComputedStyle(e).display !== "inline").length,
      text: dl.innerText,
      lastFillsRow: dl.lastElementChild!.getBoundingClientRect().width > dl.getBoundingClientRect().width * 0.9,
    }))
  }
  it("shows two by two when it has little room, with every word readable", async ({ expect }) => {
    const [wide, narrow] = await Promise.all([measure(1100), measure(400)])
    expect(wide).toMatchObject({ columns: 4, cutOff: 0, lastFillsRow: false })
    expect(narrow).toMatchObject({ columns: 2, cutOff: 0, lastFillsRow: true }) // three numbers
    expect(narrow.text).toContain("since yesterday")
  })
})

describe.concurrent("data chart", () => {
  const top = async (props: Record<string, unknown>) => {
    const page = await preview("data-chart", { type: "line", ...props })
    const labels = page.locator(".recharts-yAxis-tick-labels text")
    await labels.first().waitFor()
    return Math.max(...(await labels.allTextContents()).map(Number))
  }
  it("ends the axis where it is told, but never hides a higher value", async ({ expect }) => {
    const [free, fixed, exceeded] = await Promise.all([top({}), top({ max: 4 }), top({ max: 0.5 })])
    expect(free).toBeLessThan(2)
    expect(fixed).toBe(4)
    expect(exceeded).toBeGreaterThanOrEqual(1.05) // the highest value in the sample
  })
})

describe.concurrent("destructive button", () => {
  it("has a readable label in both themes, also on a dialog's footer", async ({ expect }) => {
    for (const theme of ["light", "dark"]) {
      const page = await preview("button", {}, 900, theme)
      const ratio = await page.evaluate(() => {
        const paint = (...colors: string[]) => {
          const context = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!
          for (const color of colors) {
            context.fillStyle = color
            context.fillRect(0, 0, 1, 1)
          }
          const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
          return 0.2126 * r + 0.7152 * g + 0.0722 * b
        }
        const css = (classes: string, property: "color" | "backgroundColor") => {
          const el = document.body.appendChild(Object.assign(document.createElement("div"), { className: classes }))
          const value = getComputedStyle(el)[property]
          el.remove()
          return value
        }
        const text = paint(css("text-destructive", "color"))
        const behind = paint(css("bg-popover", "backgroundColor"), css("bg-muted/50", "backgroundColor"), css("bg-destructive/10 dark:bg-destructive/20", "backgroundColor"))
        return (Math.max(text, behind) + 0.05) / (Math.min(text, behind) + 0.05)
      })
      expect(ratio, theme).toBeGreaterThanOrEqual(4.5)
    }
  })
})
