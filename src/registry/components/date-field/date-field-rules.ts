/** Dates as `YYYY-MM-DD` text, the value of a date input. No time zones: a date is a day, not a moment. Pure. */

export type DateLimits = {
  /** Earliest date allowed, as `YYYY-MM-DD`. */
  min?: string
  /** Latest date allowed, as `YYYY-MM-DD`. */
  max?: string
}

const inLimits = (date: string, { min, max }: DateLimits) => (!min || date >= min) && (!max || date <= max)

/** Whether the text is a day that exists: February 31 does not. */
export function isRealDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const time = Date.parse(`${text}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === text
}

/**
 * A year typed with two digits arrives as `0026`. Writes it in full: this century, or the last one if only that is within
 * the limits (a birthday before today). One digit could mean anything, so it is left alone.
 */
export function completeYear(date: string, limits: DateLimits = {}): string {
  if (!/^00[1-9]\d-/.test(date)) return date
  const candidates = [`20${date.slice(2)}`, `19${date.slice(2)}`]
  return candidates.find((d) => isRealDate(d) && inLimits(d, limits)) ?? candidates[0]
}

/** Shows a date the way the reader's language does. */
export const formatDate = (date: string, locale?: string) => (isRealDate(date) ? new Date(`${date}T00:00:00Z`).toLocaleDateString(locale, { dateStyle: "medium", timeZone: "UTC" }) : date)

/** What is wrong with a date, in words for the user, or null. Without limits, years from 1900 to 2099 are accepted. */
export function dateProblem(date: string, { required, locale, ...limits }: DateLimits & { required?: boolean; locale?: string } = {}): string | null {
  if (!date) return required ? "Enter a date." : null
  if (!isRealDate(date)) return "Enter a complete date."
  const { min = "1900-01-01", max = "2099-12-31" } = limits
  if (inLimits(date, { min, max })) return null
  if (limits.min && limits.max) return `Enter a date from ${formatDate(min, locale)} to ${formatDate(max, locale)}.`
  return date < min ? `Enter a date from ${formatDate(min, locale)} on.` : `Enter a date up to ${formatDate(max, locale)}.`
}
