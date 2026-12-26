import { describe, expect, it } from "vitest"

import { inDateRange, rangeProblem } from "../../src/registry/components/date-range-field/date-range-field-rules.ts"

describe("date-range-field rules", () => {
  it("includes both days, and has no limit on an open side", () => {
    const range = { from: "2026-03-03", to: "2026-03-04" }
    expect(["2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05"].map((d) => inDateRange(d, range))).toEqual([false, true, true, false])
    expect(inDateRange("2026-03-04T23:59:59", range)).toBe(true)
    expect(inDateRange("1999-01-01", { from: "", to: "2026-03-04" })).toBe(true)
    expect(inDateRange("2099-01-01", { from: "2026-03-03", to: "" })).toBe(true)
    expect(inDateRange("2026-03-04", { from: "", to: "" })).toBe(true)
  })

  it("ignores a date that is still being typed", () => {
    for (const to of ["0002-03-04", "0020-03-04", "0202-03-04"]) {
      expect(inDateRange("2026-03-04", { from: "", to }), to).toBe(true)
      expect(rangeProblem({ from: "2026-03-03", to }), to).toBeNull()
    }
  })

  it("says when the end is before the start", () => {
    expect(rangeProblem({ from: "2026-03-03", to: "2026-03-02" })).toBe("This is before the start date.")
    expect(rangeProblem({ from: "2026-03-03", to: "2026-03-03" })).toBeNull()
    expect(rangeProblem({ from: "2026-03-03", to: "" })).toBeNull()
  })
})
