import { useState } from "react"

import { CreateCombobox } from "@/registry/components/create-combobox/create-combobox"

/** Pick a project, or type a new name and create it. */
export function Example() {
  const [projects, setProjects] = useState([
    { id: "1", label: "Website", description: "Design and content" },
    { id: "2", label: "Mobile app" },
  ])
  const [value, setValue] = useState<string | null>(null)
  return (
    <CreateCombobox
      ariaLabel="Project"
      options={projects}
      value={value}
      onSelect={(project) => setValue(project.id)}
      onCreate={(label) => {
        const id = crypto.randomUUID()
        setProjects((all) => [...all, { id, label }])
        setValue(id)
      }}
    />
  )
}
