/** Test side of extensions.tsx. */
import type { openCatalog } from "../browser.ts"

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- playwright-core is borrowed at run time, without types
export type Page = any

export async function mount(catalog: Awaited<ReturnType<typeof openCatalog>>, name: string, props: Record<string, unknown>, width = 600, context: Record<string, unknown> = {}): Promise<Page> {
  const page: Page = await catalog.open("preview/status-indicator", context)
  await page.locator("#root [role=status], #root span").first().waitFor()
  // A string, so that Vitest does not rewrite the import() that has to run in the page.
  const args = JSON.stringify([name, props, width])
  await page.evaluate(`import("/tests/browser/fixtures/extensions.tsx").then((h) => { const [n, p, w] = ${args}; h.mount(n, p.src === "silence" ? { ...p, src: h.silence() } : p, w) })`)
  return page
}

export const set = (page: Page, props: Record<string, unknown>) => page.evaluate((p: Record<string, unknown>) => (window as Page).harness.set(p), props)
export const log = (page: Page): Promise<unknown[][]> => page.evaluate(() => (window as Page).harness.log)
