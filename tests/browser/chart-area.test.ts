import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

const LABELS = ["Visits", "Signups", "Returning visitors", "Referred from partners", "Unattributed traffic"]
// Not in alphabetical order: Recharts sorts a legend by key unless told not to.
const KEYS = ["visits", "signups", "returning", "partners", "other"]
const DATA = Array.from({ length: 20 }, (_, i) => ({ date: `2026-01-${String(i + 1).padStart(2, "0")}`, ...Object.fromEntries(KEYS.map((k, n) => [k, 40 + ((i * (7 + n * 4)) % 50)])) }))
const series = (count: number) => KEYS.slice(0, count).map((key, i) => ({ key, label: LABELS[i] }) as { key: string; label: string; color?: string })

async function open(props: Record<string, unknown>, theme = "light", context = {}) {
  const page = await catalog.open(`preview/chart-area-interactive?theme=${theme}&p=${encodeURIComponent(JSON.stringify({ data: DATA, ...props }))}`, context)
  await page.locator(".recharts-area-curve").first().waitFor()
  return {
    page,
    legend: page.locator(".recharts-legend-wrapper"),
    lines: (): Promise<{ stroke: string; dash: string }[]> =>
      page.locator(".recharts-area-curve").evaluateAll((els: Element[]) => els.map((el) => ({ stroke: getComputedStyle(el).stroke, dash: getComputedStyle(el).strokeDasharray }))),
    token: (name: string): Promise<string> =>
      page.evaluate((n: string) => {
        const probe = document.body.appendChild(document.createElement("i"))
        probe.style.color = `var(--${n})`
        const { color } = getComputedStyle(probe)
        probe.remove()
        return color
      }, name),
  }
}

describe.concurrent("chart-area-interactive series", () => {
  for (const theme of ["light", "dark"]) {
    it(`gives two series their own colours and names them in a legend (${theme})`, async ({ expect }) => {
      const { legend, lines, token } = await open({ series: series(2) }, theme)
      expect((await lines()).map((l) => l.stroke)).toEqual([await token("chart-1"), await token("chart-2")])
      expect(await legend.innerText()).toMatch(/Visits\s+Signups/)
    })

    it(`draws one series in the primary colour, solid, without a legend (${theme})`, async ({ expect }) => {
      const { legend, lines, token } = await open({ series: series(1) }, theme)
      expect(await lines()).toEqual([{ stroke: await token("primary"), dash: "none" }])
      expect(await legend.count()).toBe(0)
    })
  }

  it("uses a colour the app gives, and leaves that line solid", async ({ expect }) => {
    const { lines, token } = await open({ series: series(3).map((s, i) => (i === 1 ? s : { ...s, color: i ? "rgb(4, 5, 6)" : "rgb(1, 2, 3)" })) })
    expect(await lines()).toEqual([
      { stroke: "rgb(1, 2, 3)", dash: "none" },
      { stroke: await token("chart-2"), dash: "none" },
      { stroke: "rgb(4, 5, 6)", dash: "none" },
    ])
  })

  it("does not rely on hue alone from the third series on, in the plot, the legend and the tooltip", async ({ expect }) => {
    const { page, legend, lines } = await open({ series: series(5) })
    const drawn = await lines()
    expect(new Set(drawn.map((l) => l.stroke)).size).toBe(5)
    expect(drawn.map((l) => l.dash !== "none")).toEqual([false, false, true, true, true])
    expect(new Set(drawn.slice(2).map((l) => l.dash)).size).toBe(3)
    expect(await legend.locator("svg").count()).toBe(3)
    await page.locator(".recharts-surface").first().hover()
    await expect.poll(() => page.locator(".recharts-tooltip-wrapper svg").count()).toBe(3)
  })

  it("keeps a long legend inside a narrow card and leaves room for the plot", async ({ expect }) => {
    const { page, legend } = await open({ series: series(5) }, "light", { viewport: { width: 320, height: 700 } })
    const card = await page.locator("[data-slot=card]").boundingBox()
    const items = await legend.locator("div > div").evaluateAll((els: Element[]) => els.map((el) => el.getBoundingClientRect()).map((r) => [r.left, r.right, r.bottom]))
    expect(items.length).toBeGreaterThanOrEqual(5)
    for (const [left, right, bottom] of items) {
      expect(left).toBeGreaterThanOrEqual(card.x)
      expect(right).toBeLessThanOrEqual(card.x + card.width)
      expect(bottom).toBeLessThanOrEqual(card.y + card.height)
    }
    expect((await page.locator(".recharts-cartesian-grid").boundingBox()).height).toBeGreaterThan(100)
  })
})
