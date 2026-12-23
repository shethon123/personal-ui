import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

describe.concurrent("routes that load on demand", () => {
  it("moves between the catalog, a template and back", async () => {
    const page = await catalog.open("/catalog")
    await page.getByRole("heading", { level: 1 }).first().waitFor()
    for (const [hash, text] of [["dashboard-01", "Total Revenue"], ["/catalog/items/data-table", "Data table"], ["feedback-01", "Feedback states"], ["/catalog/lab", "Layout lab"]]) {
      await page.evaluate((h: string) => (window.location.hash = h), hash)
      await page.getByText(text).first().waitFor({ timeout: 15_000 })
    }
  })

  it("shows an error with a retry when a page's code cannot be loaded", async () => {
    const page = await catalog.open("/catalog")
    await page.getByRole("heading", { level: 1 }).first().waitFor()
    await page.route("**/Forms01Preview*", (route: { abort: () => void }) => route.abort())
    await page.evaluate(() => (window.location.hash = "forms-01"))
    await page.getByRole("alert").getByText("This page could not be shown").waitFor()
    await page.unroute("**/Forms01Preview*")
    await page.getByRole("button", { name: "Try again" }).click()
    await page.getByRole("tab").or(page.getByRole("textbox")).first().waitFor({ timeout: 15_000 })
  })
})
