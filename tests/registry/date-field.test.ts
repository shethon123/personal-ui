import { describe, expect, it } from "vitest"

import { completeYear, dateProblem, isRealDate } from "../../src/registry/components/date-field/date-field-rules.ts"

describe("date-field rules", () => {
  it.each([["2028-02-29", true], ["2026-02-29", false], ["2026-02-31", false], ["2026-13-01", false], ["2026-1-1", false], ["", false], ["tomorrow", false]])("%j is a real date: %s", (text, real) => expect(isRealDate(text)).toBe(real))

  it("completes two-digit years, within the limits where it can", () => {
    expect(completeYear("0026-03-04")).toBe("2026-03-04")
    expect(completeYear("0085-03-04", { max: "2026-12-31" })).toBe("1985-03-04")
    expect(completeYear("0085-03-04", { min: "2020-01-01", max: "2026-12-31" })).toBe("2085-03-04")
    for (const same of ["0006-01-01", "0202-01-01", "2026-03-04", ""]) expect(completeYear(same)).toBe(same)
  })

  it("says what is wrong", () => {
    expect(dateProblem("")).toBeNull()
    expect(dateProblem("", { required: true })).toBe("Enter a date.")
    expect(dateProblem("2026-02-31")).toBe("Enter a complete date.")
    expect(dateProblem("0202-01-01", { locale: "en-US" })).toBe("Enter a date from Jan 1, 1900 on.")
    expect(dateProblem("2206-01-01", { locale: "en-US" })).toBe("Enter a date up to Dec 31, 2099.")
    expect(dateProblem("2025-12-31", { min: "2026-01-01", max: "2026-12-31", locale: "en-US" })).toBe("Enter a date from Jan 1, 2026 to Dec 31, 2026.")
    expect(dateProblem("2026-01-01", { min: "2026-01-01", max: "2026-01-01" })).toBeNull()
  })
})
