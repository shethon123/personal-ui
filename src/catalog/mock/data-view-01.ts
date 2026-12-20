export type Task = {
  id: number
  title: string
  status: "Open" | "In progress" | "Done"
  priority: "Low" | "Medium" | "High"
  assignee: string
  estimate: number
  updated: string
}

const STATUSES = ["Open", "In progress", "Done"] as const
const PRIORITIES = ["Low", "Medium", "High"] as const
const PEOPLE = ["Avery", "Jordan", "Sam", "Riley", "Morgan"]
const VERBS = ["Draft", "Review", "Refactor", "Document", "Test", "Plan", "Ship", "Triage"]
const NOUNS = ["onboarding flow", "export dialog", "billing page", "search index", "release notes", "audit log", "settings panel", "import wizard"]

/** Deterministic placeholder tasks for previews. */
export const tasks: Task[] = Array.from({ length: 64 }, (_, i) => ({
  id: i + 1,
  title: `${VERBS[i % VERBS.length]} ${NOUNS[(i * 3) % NOUNS.length]}`,
  status: STATUSES[(i * 7) % 3],
  priority: PRIORITIES[Math.floor(i / 3) % 3],
  assignee: PEOPLE[i % PEOPLE.length],
  estimate: ((i * 13) % 16) + 1,
  updated: new Date(Date.UTC(2026, 9, 1 + ((i * 11) % 60))).toISOString().slice(0, 10),
}))
