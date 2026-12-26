/** The starter's screen checks (starters/electron/scripts/review.mjs) must find each planted fault and nothing on a good page. */
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { groupFindings, reviewScreens, screensProblems, writeResults } from "../../starters/electron/scripts/review.mjs"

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
    res.writeHead(200, { "content-type": "text/html" }).end((PAGES[id] ?? PAGES.good) + (id === "good" ? changed : ""))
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

describe("a list of screens", () => {
  it("is refused with a reason for each mistake", () => {
    expect(screensProblems(config)).toEqual([])
    const wrong = { views: [{ id: "a", width: 0, height: 1 }], screens: [{ id: "x y" }, { id: "b", task: "t", see: "s", steps: [["clck", "button"]], skip: { keyboard: "" } }, { id: "b", task: "t", see: "s" }] }
    expect(screensProblems(wrong).map((p: string) => p.split(":")[0])).toEqual(["screens", "screens", 'view "a" needs a width and a height', 'screen "x y" needs a "task"', 'screen "x y" needs a "see"', 'screen "b"', 'screen "b"'])
    expect(screensProblems({})).toHaveLength(2)
  })
  it("reports a screen that cannot be opened, and never leaves it out", () => {
    const job = { screen: { id: "gone" }, view: { id: "normal" }, found: [["not reached", "problem", "this screen could not be opened"]] }
    expect(groupFindings([job])).toEqual([{ check: "not reached", level: "problem", text: "this screen could not be opened", where: ["gone (normal)"] }])
  })
})
