import {
  AppWindowIcon,
  BarChart3Icon,
  Columns2Icon,
    FilesIcon,
  LayoutTemplateIcon,
  MessageSquareWarningIcon,
  MousePointerClickIcon,
  PackageIcon,
  PanelLeftIcon,
  PanelsTopLeftIcon,
  SearchIcon,
  SettingsIcon,
  SlidersHorizontalIcon,
  SquareCheckIcon,
  TableIcon,
  TerminalSquareIcon,
  TextCursorInputIcon,
  type LucideIcon,
} from "lucide-react"

/** Icon and tint per category. Unknown categories fall back to a neutral package icon. */
const CATEGORY: Record<string, { icon: LucideIcon; tint: string }> = {
  actions: { icon: MousePointerClickIcon, tint: "bg-chart-1/10 text-chart-1" },
  inputs: { icon: TextCursorInputIcon, tint: "bg-chart-5/10 text-chart-5" },
  selection: { icon: SquareCheckIcon, tint: "bg-chart-5/10 text-chart-5" },
  navigation: { icon: PanelLeftIcon, tint: "bg-chart-3/10 text-chart-3" },
  "forms-settings": { icon: SlidersHorizontalIcon, tint: "bg-chart-5/10 text-chart-5" },
  "data-display": { icon: TableIcon, tint: "bg-chart-4/20 text-foreground" },
  charts: { icon: BarChart3Icon, tint: "bg-chart-1/10 text-chart-1" },
  "search-filtering": { icon: SearchIcon, tint: "bg-chart-4/20 text-foreground" },
  "feedback-status": { icon: MessageSquareWarningIcon, tint: "bg-warning/15 text-warning-foreground dark:text-warning" },
  overlays: { icon: AppWindowIcon, tint: "bg-chart-5/10 text-chart-5" },
  "file-management": { icon: FilesIcon, tint: "bg-chart-3/10 text-chart-3" },
  "application-controls": { icon: SettingsIcon, tint: "bg-chart-3/10 text-chart-3" },
  content: { icon: TerminalSquareIcon, tint: "bg-chart-2/15 text-chart-2" },
  "panels-containers": { icon: PanelsTopLeftIcon, tint: "bg-chart-2/15 text-chart-2" },
  layouts: { icon: Columns2Icon, tint: "bg-chart-2/15 text-chart-2" },
  templates: { icon: LayoutTemplateIcon, tint: "bg-chart-1/10 text-chart-1" },
}

export const categoryMeta = (category: string) => CATEGORY[category] ?? { icon: PackageIcon, tint: "bg-muted text-muted-foreground" }

export const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
