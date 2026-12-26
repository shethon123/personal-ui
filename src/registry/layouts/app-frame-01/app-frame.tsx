import * as React from "react"
import { ChevronDownIcon, MenuIcon, PanelLeftIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import { useElementWidth } from "@/hooks/use-element-width"
import { useModalGuard } from "@/hooks/use-modal-guard"

export type AppFrameSection = { id: string; label: string }

export type AppFrameNavItem = {
  id: string
  label: string
  icon: React.ReactNode
  /**
   * Second-level places. A sidebar lists them under the active item and the section panel lists them beside the page;
   * a rail or top bar without that panel opens them as a menu from the item.
   */
  sections?: AppFrameSection[]
}

export type AppFrameProps = {
  brand: { name: string; icon: React.ReactNode }
  nav: AppFrameNavItem[]
  /** Items kept at the end of the navigation (settings, help). */
  navEnd?: AppFrameNavItem[]
  activeId: string
  activeSectionId?: string
  /** Called with the item, and the section when one was chosen. */
  onNavigate: (id: string, sectionId?: string) => void
  /** Where navigation lives. `none` suits a single focused task. */
  navigation?: "sidebar" | "rail" | "top" | "none"
  /** With `rail` or `top`: show the active item's sections in a panel beside the page. */
  sectionPanel?: boolean
  /** With `sidebar`: collapsed to the rail. Omit to let the frame manage it. */
  collapsed?: boolean
  onCollapsedChange?: (collapsed: boolean) => void
  title: string
  /** Right-aligned header controls. */
  actions?: React.ReactNode
  /** Widest the page content gets. Default: `reading` when there is no navigation (a form or a task), otherwise `full`. */
  contentWidth?: "full" | "medium" | "reading"
  /**
   * Set to false when the content brings its own scrolling panes, for example a list beside its details. It then gets the
   * whole page area, without padding: give it `h-full`.
   */
  pageScroll?: boolean
  /** Bar pinned under the page (Save and Cancel, Back and Next). Lines up with the content. */
  footer?: React.ReactNode
  children: React.ReactNode
  className?: string
}

const CONTENT_WIDTH = { full: "", medium: "mx-auto max-w-5xl", reading: "mx-auto max-w-2xl" }
/** Below this width the navigation moves into a sheet. */
const NARROW = 640

type NavProps = Pick<AppFrameProps, "brand" | "nav" | "navEnd" | "activeId" | "activeSectionId" | "onNavigate"> & {
  /** Where an item's sections go: listed under it, in a menu from it (the rail), or nowhere (the panel has them). */
  sections: "inline" | "menu" | "elsewhere"
  /** Icons only, so each needs a tooltip. */
  iconsOnly?: boolean
}

/** An item's sections as a menu, for navigation that has no room to list them. */
function SectionMenu({ item, side, activeSectionId, onNavigate, children }: { item: AppFrameNavItem; side: "right" | "bottom"; activeSectionId?: string; onNavigate: AppFrameProps["onNavigate"]; children: React.ReactElement }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={children} />
      <DropdownMenuContent side={side} align="start" className="w-48">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{item.label}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={activeSectionId ?? ""}>
            {/* On click, not on change: the current section is also a way back to its start. */}
            {item.sections?.map((s) => (
              <DropdownMenuRadioItem key={s.id} value={s.id} closeOnClick onClick={() => onNavigate(item.id, s.id)}>
                {s.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Vertical navigation, shared by the sidebar, the rail and the narrow-width sheet. */
function VerticalNav({ brand, nav, navEnd, activeId, activeSectionId, onNavigate, sections, iconsOnly = false }: NavProps) {
  const list = (items: AppFrameNavItem[]) => (
    <SidebarMenu>
      {items.map((item) => (
        <SidebarMenuItem key={item.id}>
          {sections === "menu" && item.sections ? (
            <SectionMenu item={item} side="right" activeSectionId={item.id === activeId ? activeSectionId : undefined} onNavigate={onNavigate}>
              <SidebarMenuButton tooltip={{ children: item.label, hidden: !iconsOnly }} isActive={item.id === activeId} aria-current={item.id === activeId ? "page" : undefined}>
                {item.icon}
                <span>{item.label}</span>
              </SidebarMenuButton>
            </SectionMenu>
          ) : (
            <SidebarMenuButton
              // Set here because the primitive hides tooltips by window width, and this frame goes by its own.
              tooltip={{ children: item.label, hidden: !iconsOnly }}
              isActive={item.id === activeId}
              aria-current={item.id === activeId ? "page" : undefined}
              onClick={() => onNavigate(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </SidebarMenuButton>
          )}
          {sections === "inline" && item.id === activeId && item.sections && (
            <SidebarMenuSub>
              {item.sections.map((s) => (
                <SidebarMenuSubItem key={s.id}>
                  <SidebarMenuSubButton
                    render={<button type="button" />}
                    className="w-full"
                    isActive={s.id === activeSectionId}
                    aria-current={s.id === activeSectionId ? "true" : undefined}
                    onClick={() => onNavigate(item.id, s.id)}
                  >
                    <span>{s.label}</span>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              ))}
            </SidebarMenuSub>
          )}
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  )
  return (
    <>
      <SidebarHeader>
        <div className="flex h-8 items-center gap-2 overflow-hidden px-1 text-sm font-semibold group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          {brand.icon}
          <span className="truncate group-data-[collapsible=icon]:sr-only">{brand.name}</span>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>{list(nav)}</SidebarGroup>
      </SidebarContent>
      {navEnd && <SidebarFooter>{list(navEnd)}</SidebarFooter>}
    </>
  )
}

/**
 * The frame around a whole app: navigation, a header that stays put, a scrolling page of a chosen width and an
 * optional pinned footer. The same `nav` data works in every navigation position. Fills its parent's height and
 * responds to its own width.
 */
export function AppFrame(props: AppFrameProps) {
  const { brand, nav, navEnd, activeId, activeSectionId, onNavigate, navigation = "sidebar", sectionPanel = false, pageScroll = true, title, actions, footer, children, className } = props
  const [ref, width] = useElementWidth()
  const narrow = width !== null && width < NARROW
  const [menuOpen, setMenuOpen] = React.useState(false)
  const [innerCollapsed, setInnerCollapsed] = React.useState(false)
  const collapsed = props.collapsed ?? innerCollapsed
  const { onCollapsedChange } = props
  const contentWidth = props.contentWidth ?? (navigation === "none" ? "reading" : "full")

  const hasNav = navigation !== "none"
  const canCollapse = navigation === "sidebar"
  const showSide = !narrow && (navigation === "sidebar" || navigation === "rail")
  const rail = navigation === "rail" || (canCollapse && collapsed)
  const active = [...nav, ...(navEnd ?? [])].find((i) => i.id === activeId)
  const showPanel = !narrow && sectionPanel && (navigation === "rail" || navigation === "top") && Boolean(active?.sections?.length)

  const toggle = React.useCallback(() => {
    if (narrow) setMenuOpen((o) => !o)
    else {
      setInnerCollapsed(!collapsed)
      onCollapsedChange?.(!collapsed)
    }
  }, [narrow, collapsed, onCollapsedChange])

  // Ctrl/Cmd+B, handled here in the capture phase so the sidebar primitive's own window-based handler does not also run.
  // It waits while a dialog is open, except for the frame's own navigation sheet, which it closes.
  const toggles = hasNav && (narrow || canCollapse)
  const isModalOpen = useModalGuard()
  React.useEffect(() => {
    if (!hasNav) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault()
        e.stopPropagation()
        if (toggles && (menuOpen || !isModalOpen())) toggle()
      }
    }
    document.addEventListener("keydown", onKey, true)
    return () => document.removeEventListener("keydown", onKey, true)
  }, [hasNav, toggles, toggle, menuOpen, isModalOpen])

  const navProps = { brand, nav, navEnd, activeId, activeSectionId }

  return (
    <SidebarProvider open={!(showSide && rail)} className={cn("h-full min-h-0", className)}>
      <div ref={ref} className="flex h-full min-w-0 flex-1 bg-background">
        {showSide && (
          <nav aria-label="Main" className="group flex h-full shrink-0 border-r" data-collapsible={rail ? "icon" : ""} data-state={rail ? "collapsed" : "expanded"}>
            <Sidebar collapsible="none" className={cn("transition-[width] duration-200 ease-linear motion-reduce:transition-none", rail && "w-(--sidebar-width-icon)")}>
              <VerticalNav {...navProps} onNavigate={onNavigate} iconsOnly={rail} sections={!rail ? "inline" : sectionPanel && navigation === "rail" ? "elsewhere" : "menu"} />
            </Sidebar>
          </nav>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-12 shrink-0 items-center gap-2 border-b px-3">
            {narrow && hasNav && (
              <Button variant="ghost" size="icon-sm" aria-label="Open navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
                <MenuIcon />
              </Button>
            )}
            {!narrow && canCollapse && (
              <Button variant="ghost" size="icon-sm" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} title="Ctrl+B" onClick={toggle}>
                <PanelLeftIcon />
              </Button>
            )}
            {!narrow && navigation === "top" ? (
              <>
                <div className="flex shrink-0 items-center gap-2 pr-3 text-sm font-semibold">
                  {brand.icon} {brand.name}
                </div>
                <nav aria-label="Main" className="no-scrollbar min-w-0 flex-1 overflow-x-auto p-0.5">
                  <SidebarMenu className="w-max flex-row">
                    {[...nav, ...(navEnd ?? [])].map((item) => (
                      <SidebarMenuItem key={item.id}>
                        {item.sections && !sectionPanel ? (
                          <SectionMenu item={item} side="bottom" activeSectionId={item.id === activeId ? activeSectionId : undefined} onNavigate={onNavigate}>
                            <SidebarMenuButton className="pr-2 pl-3" isActive={item.id === activeId} aria-current={item.id === activeId ? "page" : undefined}>
                              <span>{item.label}</span>
                              <ChevronDownIcon aria-hidden className="text-muted-foreground" />
                            </SidebarMenuButton>
                          </SectionMenu>
                        ) : (
                          <SidebarMenuButton className="px-3" isActive={item.id === activeId} aria-current={item.id === activeId ? "page" : undefined} onClick={() => onNavigate(item.id)}>
                            <span>{item.label}</span>
                          </SidebarMenuButton>
                        )}
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </nav>
                <h1 className="sr-only">{title}</h1>
              </>
            ) : (
              <>
                {navigation === "none" && <span className="flex shrink-0">{brand.icon}</span>}
                <h1 className="truncate text-base font-medium">{title}</h1>
              </>
            )}
            {actions && <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>}
          </header>

          <div className="flex min-h-0 flex-1">
            {showPanel && active?.sections && (
              <nav aria-label={`${active.label} sections`} className="w-(--sidebar-width) shrink-0 overflow-auto border-r p-2">
                <h2 className="flex h-8 items-center px-2 text-xs font-medium text-muted-foreground">{active.label}</h2>
                <SidebarMenu>
                  {active.sections.map((s) => (
                    <SidebarMenuItem key={s.id}>
                      <SidebarMenuButton isActive={s.id === activeSectionId} aria-current={s.id === activeSectionId ? "true" : undefined} onClick={() => onNavigate(active.id, s.id)}>
                        <span>{s.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </nav>
            )}
            <main className="@container/page flex min-w-0 flex-1 flex-col">
              {/* `relative` keeps positioned content (screen-reader texts too) inside this box, or the window would scroll as well. */}
              <div className={cn("relative min-h-0 flex-1", pageScroll ? "overflow-auto" : "overflow-hidden")}>
                <div className={cn("w-full", pageScroll ? "p-4 @3xl/page:p-6" : "h-full", CONTENT_WIDTH[contentWidth])}>{children}</div>
              </div>
              {footer && (
                <footer className="shrink-0 border-t bg-card">
                  <div className={cn("flex w-full items-center justify-end gap-2 px-4 py-3 @3xl/page:px-6", CONTENT_WIDTH[contentWidth])}>{footer}</div>
                </footer>
              )}
            </main>
          </div>
        </div>

        {narrow && hasNav && (
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetContent side="left" className="w-72 gap-0 bg-sidebar p-0 text-sidebar-foreground">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <SheetDescription className="sr-only">Places in {brand.name}</SheetDescription>
              <VerticalNav
                {...navProps}
                sections="inline"
                onNavigate={(id, section) => {
                  onNavigate(id, section)
                  // Opening an item with sections keeps the sheet open so one can be picked.
                  if (section || id === activeId || !nav.concat(navEnd ?? []).find((i) => i.id === id)?.sections) setMenuOpen(false)
                }}
              />
            </SheetContent>
          </Sheet>
        )}
      </div>
    </SidebarProvider>
  )
}
