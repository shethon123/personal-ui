/** Rules of a pair of dates, as `YYYY-MM-DD` text. Pure. */
import { isRealDate } from "@/registry/components/date-field/date-field-rules"

/** Either side may be "": no limit there. */
export type DateRange = { from: string; to: string }

/** While a year is being typed, a date input reports 0002, 0020, 0202 and only then 2026. */
const isTyped = (date: string) => isRealDate(date) && date >= "1000"

/** What is wrong with the pair, in words for the user, or null. */
export const rangeProblem = ({ from, to }: DateRange): string | null => (isTyped(from) && isTyped(to) && to < from ? "This is before the start date." : null)

/**
 * Whether a day lies in the range, both ends included. A time after the date (`2026-03-04T10:00`) is ignored, and so is a
 * side that is empty or still being typed, so a filtered list does not go empty between two keys.
 */
export function inDateRange(date: string, { from, to }: DateRange): boolean {
  const day = date.slice(0, 10)
  return (!isTyped(from) || day >= from) && (!isTyped(to) || day <= to)
}
