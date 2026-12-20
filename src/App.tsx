import { useEffect, useState, type ComponentType } from "react"

import { CheckpointDemo } from "@/catalog/CheckpointDemo"
import { Dashboard01Preview } from "@/catalog/previews/Dashboard01Preview"
import { Sidebar07Preview } from "@/catalog/previews/Sidebar07Preview"
import { WorkspaceSplit01Preview } from "@/catalog/previews/WorkspaceSplit01Preview"

// Minimal hash-routed preview list; replaced by the catalog app in the Catalog phase.
const PREVIEWS: Record<string, ComponentType> = {
  checkpoint: CheckpointDemo,
  "dashboard-01": Dashboard01Preview,
  "sidebar-07": Sidebar07Preview,
  "workspace-split-01": WorkspaceSplit01Preview,
}

const currentKey = () => window.location.hash.slice(1) || "checkpoint"

export default function App() {
  const [key, setKey] = useState(currentKey)
  useEffect(() => {
    const onChange = () => setKey(currentKey())
    window.addEventListener("hashchange", onChange)
    return () => window.removeEventListener("hashchange", onChange)
  }, [])
  const Preview = PREVIEWS[key] ?? CheckpointDemo
  return <Preview />
}
