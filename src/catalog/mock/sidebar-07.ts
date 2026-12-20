import type { NavGroupItem } from "@/registry/blocks/sidebar-07"

/** Placeholder navigation for previews only. Names are generic; nothing is derived from upstream sample data. */
export const navGroups: NavGroupItem[] = [
  { title: "Workspace", isActive: true, items: [{ title: "Overview" }, { title: "Activity" }, { title: "Settings" }] },
  { title: "Assistants", items: [{ title: "Alpha" }, { title: "Beta" }, { title: "Gamma" }] },
  { title: "Documentation", items: [{ title: "Introduction" }, { title: "Get started" }, { title: "Changelog" }] },
  { title: "Administration", items: [{ title: "General" }, { title: "Members" }, { title: "Billing" }] },
]

export const projectNames = ["Design system", "Sales and marketing", "Travel"]
