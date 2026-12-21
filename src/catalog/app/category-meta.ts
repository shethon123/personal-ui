import {
  AppWindowIcon,
  Columns2Icon,
  MousePointerClickIcon,
  UserRoundIcon,
  MonitorIcon,
  LayoutDashboardIcon,
  MessageSquareWarningIcon,
  PanelLeftIcon,
  PackageIcon,
  TableIcon,
  TextCursorInputIcon,
  type LucideIcon,
} from "lucide-react"

/** Icon and tint per category. Unknown categories fall back to a neutral package icon. */
const CATEGORY: Record<string, { icon: LucideIcon; tint: string }> = {
  dashboard: { icon: LayoutDashboardIcon, tint: "bg-chart-1/10 text-chart-1" },
  navigation: { icon: PanelLeftIcon, tint: "bg-chart-3/10 text-chart-3" },
  layout: { icon: Columns2Icon, tint: "bg-chart-2/15 text-chart-2" },
  data: { icon: TableIcon, tint: "bg-chart-4/20 text-foreground" },
  forms: { icon: TextCursorInputIcon, tint: "bg-chart-5/10 text-chart-5" },
  desktop: { icon: MonitorIcon, tint: "bg-chart-3/10 text-chart-3" },
  actions: { icon: MousePointerClickIcon, tint: "bg-chart-1/10 text-chart-1" },
  overlay: { icon: AppWindowIcon, tint: "bg-chart-5/10 text-chart-5" },
  display: { icon: UserRoundIcon, tint: "bg-chart-2/15 text-chart-2" },
  feedback: { icon: MessageSquareWarningIcon, tint: "bg-warning/15 text-warning-foreground dark:text-warning" },
}

export const categoryMeta = (category: string) => CATEGORY[category] ?? { icon: PackageIcon, tint: "bg-muted text-muted-foreground" }

export const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
