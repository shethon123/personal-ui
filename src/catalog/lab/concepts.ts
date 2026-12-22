import type { ComponentType } from "react"

import type { Props } from "@/catalog/stories/types"
import { Launcher } from "./demos/launcher"
import { ProjectWorkspace } from "./demos/project-workspace"
import { SupportDesk } from "./demos/support-desk"

type LabControlBase = {
  name: string
  label: string
  /** Why the control has no effect with these props; it is disabled and says so. */
  unavailable?: (props: Props) => string | undefined
}
export type LabControl = LabControlBase & ({ kind: "boolean" } | { kind: "select"; options: { value: string; label: string }[] })

export type LabPreset = { id: string; label: string; props: Props }

export type LabConcept = {
  id: string
  title: string
  /** Its catalog item, once approved. Without one it is a draft. */
  item?: string
  /** One line: how it is built. */
  structure: string
  use: string
  /** What the existing layouts cannot do that this one can. */
  different: string
  /**
   * Starting points; the first is the default. Each sets every property. A property that only presets set (`navigation`,
   * `view`) has no control, so nothing is offered twice.
   */
  presets: LabPreset[]
  /** Adjustments on top of a preset, grouped by purpose. */
  groups: { title: string; controls: LabControl[] }[]
  // Props come from the controls, which are untyped data (as in stories).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Demo: ComponentType<any>
}

const STAGE: Props = { view: "lookup", presentation: "window", previewPlacement: "right", contentWidth: "contained", activateOn: "click", search: true, grouped: true, footer: true, resizable: true, split: "50", panelWidth: "768", panelHeight: "448", position: "center", align: "center" }
const noPreview = (p: Props) => (p.previewPlacement === "none" ? "Show the preview first." : undefined)
const notFloating = (p: Props) => (p.presentation === "panel" ? undefined : "Only for a floating panel.")

const FULL_OR_CENTER = [{ value: "full", label: "Full width" }, { value: "center", label: "Center only" }]

/** Layouts to try. Those with an `item` are in the catalog; the others are drafts that cannot be searched for or installed. */
export const concepts: LabConcept[] = [
  {
    id: "app-frame",
    title: "App frame",
    item: "app-frame-01",
    structure: "Navigation, a header that stays put, one scrolling page, and an optional pinned footer.",
    use: "Business tools, settings, setup flows and forms.",
    different: "The same navigation items work as a sidebar, rail or top bar, or are left out for one focused task. Page width is a setting.",
    presets: [
      { id: "sidebar", label: "Sidebar", props: { navigation: "sidebar", contentWidth: "full", sectionPanel: false } },
      { id: "rail", label: "Icon rail", props: { navigation: "rail", contentWidth: "full", sectionPanel: false } },
      { id: "rail-sections", label: "Icon rail + sections", props: { navigation: "rail", contentWidth: "full", sectionPanel: true } },
      { id: "top", label: "Top navigation", props: { navigation: "top", contentWidth: "medium", sectionPanel: false } },
      { id: "top-sections", label: "Top navigation + sections", props: { navigation: "top", contentWidth: "full", sectionPanel: true } },
      { id: "focused", label: "Focused", props: { navigation: "none", contentWidth: "reading", sectionPanel: false } },
    ],
    groups: [
      {
        title: "Navigation",
        controls: [
          {
            name: "sectionPanel",
            kind: "boolean",
            label: "Section panel",
            unavailable: (p) => (p.navigation === "sidebar" ? "The sidebar already lists sections under the open item." : p.navigation === "none" ? "A focused page has no navigation." : undefined),
          },
        ],
      },
      { title: "Content width", controls: [{ name: "contentWidth", kind: "select", label: "Page width", options: [{ value: "full", label: "Full" }, { value: "medium", label: "Medium" }, { value: "reading", label: "Reading" }] }] },
    ],
    Demo: SupportDesk,
  },
  {
    id: "workspace",
    title: "Workspace",
    item: "workspace-frame-01",
    structure: "A center that is always there, with optional left, right and bottom panels, one toolbar and a status bar.",
    use: "Editors, file managers, mail-style readers, and design or data tools.",
    different: "Up to four regions instead of two, each resizable and collapsible, with one toolbar and one layout to save. Side panels become slide-overs when space is tight.",
    presets: [
      { id: "editor", label: "Editor", props: { view: "editor", toolbarPlacement: "full", bottomSpan: "center", left: true, right: true, bottom: true } },
      { id: "editor-wide", label: "Editor, wide log", props: { view: "editor", toolbarPlacement: "full", bottomSpan: "full", left: true, right: false, bottom: true } },
      { id: "explorer", label: "File explorer", props: { view: "explorer", toolbarPlacement: "full", bottomSpan: "center", left: true, right: true, bottom: false } },
      { id: "inspector", label: "Inspector", props: { view: "inspector", toolbarPlacement: "center", bottomSpan: "center", left: false, right: true, bottom: false } },
      { id: "three-panes", label: "Three panes", props: { view: "reader", toolbarPlacement: "full", bottomSpan: "center", left: true, right: true, bottom: false } },
    ],
    groups: [
      {
        title: "Regions",
        controls: [
          { name: "left", kind: "boolean", label: "Left panel" },
          { name: "right", kind: "boolean", label: "Right panel" },
          { name: "bottom", kind: "boolean", label: "Bottom panel" },
          { name: "bottomSpan", kind: "select", label: "Bottom panel width", options: FULL_OR_CENTER, unavailable: (p) => (p.bottom ? undefined : "Turn on the bottom panel first.") },
        ],
      },
      { title: "Toolbar", controls: [{ name: "toolbarPlacement", kind: "select", label: "Toolbar width", options: FULL_OR_CENTER }] },
    ],
    Demo: ProjectWorkspace,
  },
  {
    id: "command-stage",
    title: "Command stage",
    item: "command-stage-01",
    structure: "Search, results, a preview and a bar of actions for the highlighted result. Only the results are always there.",
    use: "App launchers, global search, resource explorers and command palettes.",
    different: "There is no navigation: everything is reached by typing, and the available actions follow the selection.",
    presets: [
      { id: "window", label: "Window", props: STAGE },
      { id: "panel", label: "Floating panel", props: { ...STAGE, presentation: "panel" } },
      { id: "app-launcher", label: "App launcher", props: { ...STAGE, view: "apps", presentation: "panel", previewPlacement: "none", panelWidth: "560", position: "top" } },
      { id: "resources", label: "Resource explorer", props: { ...STAGE, view: "resources", activateOn: "double-click", split: "35" } },
      { id: "actions", label: "Action list", props: { ...STAGE, view: "actions", presentation: "panel", previewPlacement: "none", panelWidth: "400", search: false, footer: false } },
    ],
    groups: [
      {
        title: "Appearance",
        controls: [
          { name: "presentation", kind: "select", label: "Presentation", options: [{ value: "window", label: "Window" }, { value: "panel", label: "Floating" }] },
          { name: "contentWidth", kind: "select", label: "Content width", options: [{ value: "contained", label: "Comfortable" }, { value: "full", label: "Full" }], unavailable: (p) => (p.presentation === "panel" ? "A floating panel has its own width." : undefined) },
        ],
      },
      {
        title: "Preview",
        controls: [
          { name: "previewPlacement", kind: "select", label: "Place (right moves below when narrow)", options: [{ value: "right", label: "Right" }, { value: "bottom", label: "Below" }, { value: "none", label: "Hidden" }] },
          { name: "split", kind: "select", label: "Share of the space", options: ["35", "50", "65"].map((value) => ({ value, label: `${value}%` })), unavailable: noPreview },
          { name: "resizable", kind: "boolean", label: "Drag to resize", unavailable: noPreview },
        ],
      },
      {
        title: "Floating panel",
        controls: [
          { name: "panelWidth", kind: "select", label: "Width", options: ["400", "560", "768", "960"].map((value) => ({ value, label: value })), unavailable: notFloating },
          { name: "panelHeight", kind: "select", label: "Largest height", options: ["320", "448", "640"].map((value) => ({ value, label: value })), unavailable: notFloating },
          { name: "position", kind: "select", label: "Vertical position", options: [{ value: "top", label: "Top" }, { value: "center", label: "Center" }, { value: "bottom", label: "Bottom" }], unavailable: notFloating },
          { name: "align", kind: "select", label: "Horizontal position", options: [{ value: "start", label: "Left" }, { value: "center", label: "Center" }, { value: "end", label: "Right" }], unavailable: notFloating },
        ],
      },
      { title: "Mouse", controls: [{ name: "activateOn", kind: "select", label: "Open a result with", options: [{ value: "click", label: "One click" }, { value: "double-click", label: "Double click" }] }] },
      {
        title: "Regions",
        controls: [
          { name: "search", kind: "boolean", label: "Search field" },
          { name: "grouped", kind: "boolean", label: "Group headings" },
          { name: "footer", kind: "boolean", label: "Footer" },
        ],
      },
    ],
    Demo: Launcher,
  },
]
