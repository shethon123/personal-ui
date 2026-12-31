import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"

import { launch } from "./browser.ts"

/**
 * Contrast that axe does not measure: the line or fill that shows a control and its state (WCAG 1.4.11, 3:1), and text while
 * the pointer is on it (1.4.3, 4.5:1). Measured from the computed colours, on the canvas, a card and a muted area.
 * Not covered on purpose: disabled controls (exempt), and the outline of text fields, which is fainter by design (`--input`).
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- playwright-core is borrowed without types */
const STATE = 3
const TEXT = 4.5
/** Two neutral fills that people must tell apart, such as a button at rest and under the pointer. */
const DISTINCT = 1.15
const FIELDS = ["field-input", "field-textarea", "field-select", "field-group", "field-tags"]
const SURFACES = ["canvas", "card", "muted"]
/** Status colours and links are chosen to be text on these two; a muted area is a fill, not a place for such buttons. */
const TEXT_SURFACES = ["canvas", "card"]
let browser: any
beforeAll(async () => {
  browser = await launch()
  const page = await open("light") // Vite may reload the page once after its first visit: do that before the tests.
  await page.waitForLoadState("networkidle")
  await page.context().close()
})
afterAll(() => browser?.close())

async function open(theme: string, width = 1300) {
  const page = await (await browser.newContext({ viewport: { width, height: 1200 }, reducedMotion: "reduce" })).newPage()
  page.setDefaultTimeout(5_000)
  await page.goto(`${inject("catalogUrl")}/tests/browser/primitives-page/index.html`, { timeout: 60_000 })
  await page.getByTestId("muted-switch").waitFor({ timeout: 60_000 })
  await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important }" })
  await page.evaluate((dark: boolean) => document.documentElement.classList.toggle("dark", dark), theme === "dark")
  return page
}

type Look = { around: number[]; fill: number[]; border: number[]; line: number[] | null; text: number[]; thumb: number[] | null }

/** The colours of a control as painted: each on top of what lies behind it. `line` is the colour of an inset ring. */
const look = (page: any, id: string): Promise<Look> =>
  page.getByTestId(id).evaluate((el: Element) => {
    const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
    const paint = (layers: string[]) => {
      c.clearRect(0, 0, 1, 1)
      for (const colour of layers) {
        c.fillStyle = colour
        c.fillRect(0, 0, 1, 1)
      }
      return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3)
    }
    const behind: string[] = []
    for (let e = el.parentElement; e; e = e.parentElement) behind.unshift(getComputedStyle(e).backgroundColor)
    const s = getComputedStyle(el)
    const fill = [...behind, s.backgroundColor]
    const ring = s.boxShadow.split(/,(?![^(]*\))/).find((shadow) => shadow.includes("inset") && / 1px inset/.test(shadow))
    const thumb = el.querySelector("[data-slot=switch-thumb]")
    return {
      around: paint(behind),
      fill: paint(fill),
      border: paint([...fill, s.borderTopColor]),
      line: ring ? paint([...fill, /[a-z]+\([^)]*\)/.exec(ring)![0]]) : null,
      text: paint([...fill, s.color]),
      thumb: thumb && paint([...fill, getComputedStyle(thumb).backgroundColor]),
    }
  })

function contrast(a: number[], b: number[]) {
  const [x, y] = [a, b].map((rgb) => {
    const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  })
  return Number(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2))
}
/** Those below the minimum, with their number, so that a failure says what and by how much. */
const tooFaint = (found: Record<string, number>, minimum: number) => Object.fromEntries(Object.entries(found).filter(([, value]) => value < minimum))

describe.each(["light", "dark"])("%s", (theme) => {
  it("checkboxes, radio buttons and switches can be seen, off, on and mixed", async () => {
    const page = await open(theme)
    const found: Record<string, number> = {}
    for (const surface of SURFACES) {
      for (const id of ["checkbox", "checkbox-on", "checkbox-mixed", "radio", "radio-on"].map((part) => `${surface}-${part}`)) {
        const { border, around } = await look(page, id)
        found[id] = contrast(border, around)
      }
      for (const id of ["switch", "switch-on", "switch-sm"].map((part) => `${surface}-${part}`)) {
        const { fill, around, thumb } = await look(page, id)
        found[id] = contrast(fill, around)
        found[`${id} thumb`] = contrast(thumb!, fill)
      }
    }
    expect(tooFaint(found, STATE)).toEqual({})
    await page.context().close()
  })

  it("a selected toggle, segment, chip or toolbar button is outlined, unlike at rest or under the pointer", async () => {
    const page = await open(theme)
    const found: Record<string, number> = {}
    for (const surface of SURFACES) {
      for (const part of ["toggle-default", "toggle-outline", "group-2", "group-0", "button"]) {
        const id = `${surface}-${part}`
        await page.mouse.move(0, 0)
        const rest = await look(page, id)
        const on = await look(page, `${id}-on`)
        found[`${id} text`] = contrast(on.text, on.fill) >= TEXT ? STATE : 0
        found[id] = on.line ? contrast(on.line, on.around) : 0
        await page.getByTestId(id).hover()
        const hover = await look(page, id)
        expect([rest.line, hover.line], `${id} when not selected`).toEqual([null, null])
        await page.getByTestId(`${id}-on`).hover()
        const onHover = await look(page, `${id}-on`)
        expect(onHover.line, `${id} selected, under the pointer`).toEqual(on.line)
        expect(onHover.fill, `${id} selected, under the pointer`).not.toEqual(hover.fill)
      }
    }
    expect(tooFaint(found, STATE)).toEqual({})
    await page.context().close()
  })

  it("an outline button and the active tab stand on white, unlike hover, secondary and the rest of the tabs", async () => {
    const page = await open(theme)
    const found: Record<string, number> = {}
    for (const surface of SURFACES) {
      const id = `${surface}-text-outline`
      await page.mouse.move(0, 0)
      const rest = await look(page, id)
      if (surface === "card" && theme === "light") expect(rest.fill, "not grey on a white panel").toEqual(rest.around)
      found[`${id} and secondary`] = contrast(rest.fill, (await look(page, `${surface}-text-secondary`)).fill)
      const tab = await look(page, `${surface}-tab-on`)
      found[`${surface} active tab`] = contrast(tab.fill, tab.around)
      await page.getByTestId(id).hover()
      found[`${id} hover`] = contrast((await look(page, id)).fill, rest.fill)
      await page.getByTestId(`${surface}-tab`).hover()
      expect((await look(page, `${surface}-tab`)).fill, "a tab under the pointer does not look active").not.toEqual(tab.fill)
    }
    // Dark shows these with a lighter line as well, so a smaller step in the fill is enough there.
    expect(tooFaint(found, theme === "light" ? DISTINCT : 1.03)).toEqual({})
    await page.context().close()
  })

  it("every kind of field has the same fill, and stands out from the canvas", async () => {
    const page = await open(theme)
    for (const surface of SURFACES) {
      const fills: Record<string, number[]> = {}
      for (const part of FIELDS) {
        const { fill, around } = await look(page, `${surface}-${part}`)
        fills[part] = fill
        if (surface === "canvas") expect(contrast(fill, around), `${part} on the canvas`).toBeGreaterThanOrEqual(1.08)
      }
      const first = fills[FIELDS[0]]
      expect(fills, surface).toEqual(Object.fromEntries(FIELDS.map((part) => [part, first])))
      if (theme === "light") expect((await look(page, `${surface}-toggle-outline`)).fill, `outline toggle on ${surface}`).toEqual(first)
    }
    await page.context().close()
  })

  it("the text of every button is readable, also under the pointer", async () => {
    const page = await open(theme)
    const found: Record<string, number> = {}
    for (const surface of TEXT_SURFACES) {
      for (const variant of ["default", "outline", "secondary", "ghost", "destructive", "link"]) {
        const id = `${surface}-text-${variant}`
        await page.mouse.move(0, 0)
        const rest = await look(page, id)
        await page.getByTestId(id).hover()
        const hover = await look(page, id)
        found[id] = contrast(rest.text, rest.fill)
        found[`${id} hover`] = contrast(hover.text, hover.fill)
      }
    }
    expect(tooFaint(found, TEXT)).toEqual({})
    await page.context().close()
  })

  it("the keyboard focus is outlined in a colour that can be seen", async () => {
    const page = await open(theme)
    const found: Record<string, number> = {}
    for (const surface of SURFACES) {
      for (const part of ["checkbox", "radio-on", "switch", "toggle-outline", "toggle-outline-on", "text-outline", "tab-on", "field-input", "field-textarea", "field-select"]) {
        const id = `${surface}-${part}`
        const shadow = () => page.getByTestId(id).evaluate((el: Element) => getComputedStyle(el).boxShadow)
        const rest = await shadow()
        await page.getByTestId(id).focus()
        const { border, around } = await look(page, id)
        found[id] = contrast(border, around)
        expect(await shadow(), `${id} has a ring only while focused`).not.toBe(rest)
      }
    }
    expect(tooFaint(found, STATE)).toEqual({})
    await page.context().close()
  })
})

it.each([720, 1300])("fields for code keep the size of other fields in a window of %i pixels", async (width) => {
  const page = await (await browser.newContext({ viewport: { width, height: 800 } })).newPage()
  for (const id of ["path-input", "key-value-editor"]) {
    await page.goto(`${inject("catalogUrl")}/#preview/${id}?state=default&theme=light&density=comfortable`, { timeout: 60_000 })
    const field = page.locator("input").first()
    await field.waitFor({ timeout: 10_000 })
    expect(await field.evaluate((el: Element) => getComputedStyle(el).fontSize), id).toBe("14px")
  }
  await page.context().close()
})

it.each([360, 720, 767, 768, 1300])("text in fields is 14px in a window of %i pixels", async (width) => {
  const page = await open("light", width)
  const sizes = await Promise.all(["input", "textarea"].map((id) => page.getByTestId(id).evaluate((el: Element) => getComputedStyle(el).fontSize)))
  expect(sizes).toEqual(["14px", "14px"])
  await page.context().close()
})
