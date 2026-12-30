/** The starter's screen checks (starters/electron/scripts/review.mjs) must find each planted fault and nothing on a good page. */
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { groupFindings, main, reviewScreens, screensProblems, selectViews, writeResults } from "../../starters/electron/scripts/review.mjs"

const page = (body: string, css = "") => `<!doctype html><html lang="en"><head><title>Sample</title><style>
body { margin: 0; font: 16px sans-serif; color: #111; background: #fff } button { padding: 8px 12px; color: #111; background: #eee; border: 1px solid #555 } :focus-visible { outline: 3px solid #06f }
${css}</style></head><body><div id="root"><main>${body}</main></div></body></html>`

const PAGES: Record<string, string> = {
  good: page(`<h1>Good</h1><label>Name <input style="outline: none"></label> <button>Save</button> <button disabled>Later</button>
    <fieldset><legend>Size</legend><label><input type="radio" name="s"> S</label> <label><input type="radio" name="s" checked> L</label></fieldset>
    <div style="height: 60px; overflow: auto" tabindex="0" role="region" aria-label="List"><p>One</p><p>Two</p><p>Three</p><button>Below the fold</button></div>
    <div role="separator" aria-label="Resize" aria-valuenow="50" tabindex="0" style="width: 1px; height: 40px; background: #555"></div>`),
  scrolls: page(`<h1>Wide</h1><div style="width: 3000px; height: 10px"></div>`),
  cut: page(`<h1>Cut</h1><div style="width: 130px; overflow: hidden; white-space: nowrap"><button>Reachable</button><button>Half gone</button></div>
    <div style="width: 60px; height: 20px; overflow: hidden; white-space: nowrap"><p style="margin: 0; width: 300px">A sentence that is lost</p></div>
    <p style="width: 80px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">Shortened on purpose</p>`),
  collides: page(`<h1>Collides</h1><div style="display: grid; grid-template-columns: 50px 90px 200px"><span>Unavailable</span><span>Memory</span><span>Fine</span></div><p style="line-height: 1">Two tight lines<br>of the same text</p>`),
  covered: page(`<h1>Covered</h1><button>Under</button><div style="position: fixed; inset: 0; top: 40px; background: #fff">Banner</div>`),
  pale: page(`<h1>Pale</h1><p style="color: #bbb">Hardly there</p><button aria-label=""><svg width="20" height="20"></svg></button>`),
  keys: page(`<h1>Keys</h1><button>Fine</button> <button class="plain">No ring</button> <button id="lost">Skipped</button><script>document.querySelector("#lost").addEventListener("focus", (e) => e.target.blur())</script>`, ".plain:focus-visible { outline: none }"),
  errors: page(`<h1>Errors</h1><script>console.error("it broke"); fetch("http://outside.invalid/x").catch(() => {})</script>`),
  dialog: page(`<h1>Behind</h1><p style="color: #bbb">Dimmed</p><div role="dialog" aria-label="Question" style="position: fixed; top: 100px"><p>Sure?</p><button>Yes</button></div>`),
}
/** A button with a tooltip that shows on hover and on keyboard focus, placed by `tip`. */
const tooltip = (tip: string) => page(`<h1>Tip</h1><button id="other">Other</button> <button class="save">Save</button><p class="tip" style="position: fixed; ${tip}; margin: 0">Writes the file</p>`, ".tip { display: none } .save:hover + .tip, .save:focus-visible + .tip { display: block }")

/** For "inView", "hover" and "focus"; each is opened only by the tests of those. */
const MORE: Record<string, string> = {
  "in-view": page(`<h1>In view</h1><button>Save</button> <p>Unsaved changes</p>`),
  below: page(`<h1>Below</h1><div style="height: 560px; overflow: auto"><div style="height: 700px"></div><button>Save</button></div><p>Unsaved changes</p>`),
  outside: page(`<h1>Outside</h1><button style="position: fixed; top: 590px">Save</button>`),
  clipped: page(`<h1>Clipped</h1><div style="width: 30px; overflow: hidden"><button style="width: 90px">Save</button></div><p style="width: 60px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis">A very long total</p>`),
  "tip-ok": tooltip("top: 120px; left: 10px"),
  "tip-out": tooltip("top: 120px; left: 780px; white-space: nowrap"),
}

const config = {
  views: [{ id: "normal", width: 800, height: 600 }],
  screens: [
    ...Object.keys(PAGES).map((id) => ({ id, task: "Look", open: `/${id}`, see: id === "dialog" ? "Sure?" : PAGES[id].match(/<h1>(.+?)</)![1] })),
  ],
}

const out = mkdtempSync(join(tmpdir(), "review-test-"))
let server: Server
let base: string
let changed = ""
type Finding = { check: string; level: string; text: string; where: string[] }
let findings: Finding[]
const run = async () => {
  const jobs = await reviewScreens({ base, config, only: undefined, out })
  return { jobs, ...writeResults({ out, name: "sample", config, jobs }) }
}
const on = (id: string, level = "problem") => findings.filter((f) => f.level === level && f.where.some((w) => w.startsWith(`${id} (`))).map((f) => `${f.check}: ${f.text}`)

beforeAll(async () => {
  server = createServer((req, res) => {
    const id = req.url!.slice(1)
    res.writeHead(200, { "content-type": "text/html" }).end((PAGES[id] ?? MORE[id] ?? PAGES.good) + (id === "good" ? changed : ""))
  })
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
  findings = (await run()).findings
})
afterAll(() => {
  server.close()
  rmSync(out, { recursive: true, force: true })
})

describe("the screen checks", () => {
  it("find nothing on a page that is in order", () => {
    expect(on("good")).toEqual([])
  })
  it("find a window that scrolls", () => {
    expect(on("scrolls")).toEqual([expect.stringMatching(/^window scrolls: .*sideways by 2200px/)])
  })
  it("find what is cut off, and tell it from text shortened on purpose", () => {
    expect(on("cut").filter((f) => f.startsWith("cut off"))).toEqual([expect.stringContaining('button "Half gone" is cut off'), expect.stringContaining("A sentence that is lost")])
    expect(on("cut", "look")).toEqual([expect.stringContaining("Shortened on purpose")])
  })
  it("find text printed over other text", () => {
    expect(on("collides")).toEqual(['overlapping text: span "Unavailable" is printed over span "Memory"'])
  })
  it("find a control that something lies on top of", () => {
    expect(on("covered")).toEqual(expect.arrayContaining([expect.stringMatching(/^covered: button "Under" is covered by div "Banner"/)]))
  })
  it("find weak contrast, with the numbers, and a button without a name", () => {
    expect(on("pale")).toEqual([expect.stringMatching(/^axe: button-name/), expect.stringMatching(/^axe: color-contrast: .*Hardly there.*\(1\.\d+:1, needs 4\.5:1\)/)])
  })
  it("find a control without a focus ring, and one Tab cannot stay on", () => {
    expect(on("keys")).toEqual(['keyboard: button "No ring" looks the same with the focus as without', 'keyboard: Tab never reaches button "Skipped"'])
  })
  it("find errors and requests to other places", () => {
    expect(on("errors")).toEqual(expect.arrayContaining(["error: console: it broke", "network: contacts outside.invalid"]))
  })
  it("look only at an open dialog", () => {
    expect(on("dialog")).toEqual([])
  })
  it("leave pictures alone that look the same, and name the one that changed", async () => {
    changed = "<p>New line</p>"
    const { pictures, findings: again } = await run()
    expect(pictures.filter((p: { state: string }) => p.state !== "same").map((p: { file: string }) => p.file)).toEqual(["good.normal.png"])
    const problems = (list: Finding[]) => list.filter((f) => f.level === "problem")
    expect(problems(again)).toEqual(problems(findings))
    expect(readFileSync(join(out, "report.md"), "utf8")).toContain("## Not checked")
  })
})

describe("what must be in view, and hover and focus", () => {
  const screen = (id: string, extra: object) => ({ id, task: "Look", open: `/${id.replace(/-(hover|focus)$/, "")}`, see: "Save", ...extra })
  const tip = (verb: string) => ({ steps: [["click", "button", "Other"], [verb, "button", "Save"], ["see", "Writes the file"]], inView: ["Writes the file"] })
  const more = {
    views: config.views,
    screens: [
      screen("in-view", { inView: ["Save", "Unsaved changes"] }),
      screen("below", { inView: ["Save"] }),
      screen("outside", { inView: ["Save"] }),
      screen("clipped", { inView: ["Save", "A very long total", "Delete"] }),
      screen("tip-ok-hover", tip("hover")),
      screen("tip-ok-focus", tip("focus")),
      screen("tip-out-hover", tip("hover")),
      screen("tip-out-focus", tip("focus")),
    ],
  }
  const folder = mkdtempSync(join(tmpdir(), "review-view-"))
  const found: Record<string, string[]> = {}
  beforeAll(async () => {
    expect(screensProblems(more)).toEqual([])
    for (const job of await reviewScreens({ base, config: more, only: undefined, out: folder })) found[job.screen.id] = job.found.filter(([check]: string[]) => check === "in view" || check === "not reached").map(([, , text]: string[]) => text)
  })
  afterAll(() => rmSync(folder, { recursive: true, force: true }))

  it("says nothing when the texts are in view", () => {
    expect(found["in-view"]).toEqual([])
  })
  it("finds a text that is scrolled away, outside the window, cut off or missing", () => {
    expect(found.below).toEqual(['"Save" is not in view: it is scrolled out of sight'])
    expect(found.outside).toEqual(['"Save" is not in view: it is cut off by the window'])
    expect(found.clipped).toEqual([expect.stringMatching(/^"Save" is not in view: it is cut off by div/), '"A very long total" is not in view: it does not fit', '"Delete" is not in view: it is not on the screen'])
  })
  it("keeps what a hover or a keyboard focus shows, also after a click", () => {
    expect(found["tip-ok-hover"]).toEqual([])
    expect(found["tip-ok-focus"]).toEqual([])
  })
  it("measures what a hover or a focus shows", () => {
    expect(found["tip-out-hover"]).toEqual([expect.stringMatching(/^"Writes the file" is not in view/)])
    expect(found["tip-out-focus"]).toEqual([expect.stringMatching(/^"Writes the file" is not in view/)])
  })
})

describe("views, a baseline and partial runs", () => {
  const folder = mkdtempSync(join(tmpdir(), "review-base-"))
  const [first, baseline, next] = ["first", "baseline", "next"].map((name) => join(folder, name))
  const one = { views: config.views, screens: config.screens.filter((s) => s.id === "good") }
  const files = (dir: string) => Object.fromEntries(readdirSync(dir).map((f) => [f, readFileSync(join(dir, f)).toString("base64")]))
  const report = (dir: string) => readFileSync(join(dir, "report.md"), "utf8")
  const compare = async (partial?: string) => {
    const jobs = await reviewScreens({ base, config: one, only: undefined, out: next, baseline })
    return writeResults({ out: next, name: "sample", config: one, jobs, baseline, partial })
  }
  beforeAll(async () => {
    changed = ""
    writeResults({ out: first, name: "sample", config: one, jobs: await reviewScreens({ base, config: one, only: undefined, out: first }) })
    cpSync(first, baseline, { recursive: true })
  })
  afterAll(() => rmSync(folder, { recursive: true, force: true }))

  it("list nothing as new or changed when nothing changed, and still write every picture", async () => {
    const { pictures } = await compare()
    expect(pictures.map((p: { state: string }) => p.state)).toEqual(["same"])
    expect(readdirSync(next)).toContain("good.normal.png")
    expect(report(next)).toMatch(/## New and changed pictures\n\n[^\n]*baseline[^\n]*\n\nNone\./)
    expect(report(next)).not.toContain("Partial run")
  })
  it("name what differs from the baseline, on every run, and never write to it", async () => {
    changed = "<p>Another line</p>"
    const before = files(baseline)
    for (let i = 0; i < 2; i++) {
      const { pictures } = await compare("--only good")
      expect(pictures.map((p: { state: string }) => p.state)).toEqual(["changed"])
    }
    expect(files(baseline)).toEqual(before)
    expect(report(next)).toContain("- changed: good.normal.png")
    expect(report(next)).toMatch(/Partial run.*--only good.*not a full verification/)
    expect(report(first)).toContain("- new: good.normal.png")
  })
  it("take views by id, or by size, theme and density", () => {
    expect(selectViews(config.views, "normal,720x480:dark,1920x1080:light:compact,normal")).toEqual({
      views: [config.views[0], { id: "720x480-dark", width: 720, height: 480, theme: "dark" }, { id: "1920x1080-light-compact", width: 1920, height: 1080, theme: "light", density: "compact" }],
      problems: [],
    })
    expect(selectViews(config.views, "tiny,720x480,0x5:dark").problems).toHaveLength(3)
  })
  it("refuse, before anything runs, a baseline that would be written to or is not there, and an unknown view", async () => {
    const app = join(folder, "app")
    mkdirSync(join(app, "tests"), { recursive: true })
    writeFileSync(join(app, "vite.config.ts"), "")
    writeFileSync(join(app, "package.json"), "{}")
    writeFileSync(join(app, "tests", "screens.json"), JSON.stringify(one))
    const said: string[] = []
    const error = console.error
    console.error = (message: string) => said.push(message)
    try {
      expect(await main([app, "--baseline", baseline, "--out", baseline])).toBe(2)
      expect(await main([app, "--baseline", baseline, "--out", join(baseline, "inside")])).toBe(2)
      expect(await main([app, "--baseline", join(folder, "nowhere")])).toBe(2)
      expect(await main([app, "--views", "tiny"])).toBe(2)
    } finally {
      console.error = error
    }
    expect(said.join("\n")).toMatch(/must not be the baseline[^]*No baseline folder[^]*there is no view "tiny"/)
  })
})

describe("a list of screens", () => {
  it("is refused with a reason for each mistake", () => {
    expect(screensProblems(config)).toEqual([])
    const wrong = { views: [{ id: "a", width: 0, height: 1 }], screens: [{ id: "x y" }, { id: "b", task: "t", see: "s", steps: [["clck", "button"]], skip: { keyboard: "" } }, { id: "b", task: "t", see: "s" }] }
    expect(screensProblems(wrong).map((p: string) => p.split(":")[0])).toEqual(["screens", "screens", 'view "a" needs a width and a height', 'screen "x y" needs a "task"', 'screen "x y" needs a "see"', 'screen "b"', 'screen "b"'])
    expect(screensProblems({})).toHaveLength(2)
  })
  it("is refused for a step or an \"inView\" it cannot follow", () => {
    const one = (extra: object) => screensProblems({ views: config.views, screens: [{ id: "b", task: "t", see: "s", ...extra }] })
    expect(one({ inView: ["Save"], steps: [["hover", "button", "Save"], ["focus", "button", "Save"]] })).toEqual([])
    for (const inView of ["Save", [""], [1]]) expect(one({ inView })).toEqual([expect.stringContaining('"inView"')])
    expect(one({ steps: [["hover", "button"]] })).toEqual([expect.stringContaining('["hover", role, name]')])
  })
  it("reports a screen that cannot be opened, and never leaves it out", () => {
    const job = { screen: { id: "gone" }, view: { id: "normal" }, found: [["not reached", "problem", "this screen could not be opened"]] }
    expect(groupFindings([job])).toEqual([{ check: "not reached", level: "problem", text: "this screen could not be opened", where: ["gone (normal)"] }])
  })
})
