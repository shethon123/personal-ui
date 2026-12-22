import { describe, expect, it } from "vitest"

import { groupItems, rank } from "../../src/registry/layouts/command-stage-01/stage-search.ts"

const apps = [
  { label: "Terminal", description: "Command line", group: "All apps" },
  { label: "Calendar", description: "Shared by mail", group: "Recent" },
  { label: "Webmail", group: "All apps" },
  { label: "Mail", description: "3 unread", group: "Recent", keywords: ["inbox"] },
]
const labels = (query: string) => rank(apps, query).map((a) => a.label)

describe("command stage search", () => {
  it("puts the name that was typed first and leaves out near misses", () => expect(labels("mail")).toEqual(["Mail", "Webmail", "Calendar"]))
  it("keeps the given order without a query", () => expect(labels(" ")).toEqual(["Terminal", "Calendar", "Webmail", "Mail"]))
  it("finds words from different places in any order", () => expect(labels("unread mail")).toEqual(["Mail"]))
  it("searches keywords", () => expect(labels("inbox")).toEqual(["Mail"]))
  it("orders groups by their best match", () => {
    expect(groupItems(rank(apps, "mail"), true).map(([name, rows]) => [name, rows.map((r) => r.label)])).toEqual([["Recent", ["Mail", "Calendar"]], ["All apps", ["Webmail"]]])
    expect(groupItems(apps, false)).toEqual([["", apps]])
  })
})
