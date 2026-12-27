/** Every item page of the catalog: a page that crashes only for some items is not seen by a test that opens one of them. */
import { readFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { openCatalog } from "./browser.ts"

type Item = { id: string; title: string; level: string; previews: { route: string }[] }
type Page = Awaited<ReturnType<Awaited<ReturnType<typeof openCatalog>>["open"]>>

const index = JSON.parse(readFileSync(new URL("../../src/catalog/registry-index.generated.json", import.meta.url), "utf8")) as { items: Item[]; primitives: Item[] }
const items = [...index.items, ...index.primitives]
const TABS = ["Overview", "Usage", "API", "Source", "Install"]
const PAGES = 6
/** Normally about 10 s. Long enough for every page to run out of time, so that a failure still names the items. */
const TIMEOUT = 300_000

/** What the preview's frame shows: a template is its own page, everything else is rendered by its story. */
const routeOf = (item: Item) => (item.level === "template" ? item.previews[0].route : `preview/${item.id}`)

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

/** Runs in the page. "shown" when the item and its preview are there, "crashed" at an error boundary, false while loading. */
function pageState({ title, route }: { title: string; route: string }) {
  const crashed = (d: Document) => [...d.querySelectorAll("[role=alert]")].some((a) => a.textContent?.includes("This page could not be shown"))
  if (crashed(document)) return "crashed"
  if (![...document.querySelectorAll("h2")].some((h) => h.textContent === title)) return false
  const frame = document.querySelector<HTMLIFrameElement>(`iframe[src$="#${route}"], iframe[src*="#${route}?"]`)?.contentDocument
  if (!frame) return false
  if (crashed(frame)) return "crashed"
  if (frame.querySelector("[data-route-loading]") || frame.body?.textContent?.includes("No preview story for")) return false
  // Every preview draws text, one of our components (a skeleton has no text) or a graphic (a sparkline has neither).
  const drawn = [...frame.querySelectorAll("#root *")].some((e) => {
    const { width, height } = e.getBoundingClientRect()
    return width > 0 && height > 0 && (e.matches("[data-slot], svg *") || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim()))
  })
  return drawn && "shown"
}

/** Opens every item, a few at a time in reused pages, and returns what went wrong by item id. */
async function visitAll(check?: (page: Page) => Promise<void>) {
  const failures: Record<string, string[]> = {}
  const queue = [...items]
  const visit = async () => {
    const page = await catalog.open("/catalog")
    let problems: string[] = []
    page.on("pageerror", (e: Error) => problems.push(e.message))
    page.on("console", (m: { type: () => string; text: () => string }) => m.type() === "error" && problems.push(m.text()))
    for (let item = queue.shift(); item; item = queue.shift()) {
      problems = []
      await page.evaluate((h: string) => (window.location.hash = h), `/catalog/items/${item.id}`)
      try {
        const state = await page.waitForFunction(pageState, { title: item.title, route: routeOf(item) }, { timeout: 15_000 })
        if ((await state.jsonValue()) === "crashed") problems.push("an error boundary replaced the page or its preview")
        else await check?.(page)
      } catch (e) {
        problems.push((e as Error).message)
      }
      if (problems.length === 0) continue
      failures[item.id] = problems.map((p) => p.replace(/\s+/g, " ").slice(0, 200))
      // An error boundary stays until the page is loaded again.
      await page.reload().catch(() => undefined) // what is wrong is already noted
    }
    await page.context().close()
  }
  await Promise.all(Array.from({ length: PAGES }, visit))
  return failures
}

describe("item pages", () => {
  it("shows every item with its preview, without an error", async () => {
    expect(items.length).toBeGreaterThan(0)
    expect(await visitAll()).toEqual({})
  }, TIMEOUT)

  it("opens every tab of every item, without an error", async () => {
    const failures = await visitAll(async (page) => {
      for (const name of TABS) {
        await page.getByRole("tab", { name: new RegExp(`^${name}`) }).click()
        await page.getByRole("tabpanel", { name: new RegExp(`^${name}`) }).getByText(/\S/).first().waitFor()
      }
    })
    expect(failures).toEqual({})
  }, TIMEOUT)
})
