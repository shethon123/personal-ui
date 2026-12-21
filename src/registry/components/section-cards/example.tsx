import { SectionCards } from "@/registry/components/section-cards/section-cards"

/** Headline KPIs with trend. */
export function Example() {
  return <SectionCards metrics={[{ id: "revenue", label: "Revenue", value: "$12,400", delta: "+8%", trend: "up" }, { id: "users", label: "Users", value: "1,284", delta: "-2%", trend: "down" }]} />
}
