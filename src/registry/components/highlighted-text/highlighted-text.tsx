import * as React from "react"

export type HighlightedTextProps = {
  text: string
  /** One or more search terms. Matches are highlighted wherever they occur. */
  query: string | string[]
  caseSensitive?: boolean
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** Text with the search terms marked, for result lists. Safe for any input: terms are matched literally. */
export function HighlightedText({ text, query, caseSensitive = false }: HighlightedTextProps) {
  const terms = (Array.isArray(query) ? query : [query]).map((t) => t.trim()).filter(Boolean)
  if (terms.length === 0) return <>{text}</>
  const re = new RegExp(`(${terms.sort((a, b) => b.length - a.length).map(escape).join("|")})`, caseSensitive ? "g" : "gi")
  // split() with one capture group puts the matches at the odd indexes.
  return (
    <>
      {text.split(re).map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="rounded-sm bg-warning/30 px-0.5 text-inherit">
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  )
}
