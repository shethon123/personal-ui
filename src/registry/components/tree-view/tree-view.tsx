import * as React from "react"
import { ChevronRightIcon } from "lucide-react"

import { cn } from "@/lib/utils"

export type TreeNode = {
  id: string
  label: string
  icon?: React.ReactNode
  children?: TreeNode[]
  /** Secondary text at the end of the row (a count, a size). */
  meta?: string
  disabled?: boolean
}

export type TreeViewProps = {
  nodes: TreeNode[]
  /** Names the tree for assistive tech, for example "Project files". */
  ariaLabel: string
  selectedId?: string | null
  onSelect?: (id: string) => void
  /** Controlled expansion. Omit to let the tree manage it, starting from `defaultExpandedIds`. */
  expandedIds?: string[]
  defaultExpandedIds?: string[]
  onExpandedChange?: (ids: string[]) => void
  /** Shown when `nodes` is empty. */
  emptyMessage?: string
  className?: string
}

type Row = { node: TreeNode; level: number; parent: string | null }

/**
 * Expandable hierarchy (files, outlines, categories). Keyboard follows the ARIA tree pattern: Up and Down move,
 * Right expands or enters, Left collapses or goes to the parent, Home and End jump, Enter or Space selects.
 * One tab stop for the whole tree.
 */
export function TreeView({ nodes, ariaLabel, selectedId, onSelect, expandedIds, defaultExpandedIds = [], onExpandedChange, emptyMessage = "Nothing to show.", className }: TreeViewProps) {
  const [inner, setInner] = React.useState(defaultExpandedIds)
  const expanded = expandedIds ?? inner
  const setExpanded = (ids: string[]) => {
    if (expandedIds === undefined) setInner(ids)
    onExpandedChange?.(ids)
  }
  const [focusId, setFocusId] = React.useState<string | null>(null)
  const refs = React.useRef(new Map<string, HTMLDivElement>())

  const rows = React.useMemo(() => {
    const out: Row[] = []
    const walk = (list: TreeNode[], level: number, parent: string | null) => {
      for (const node of list) {
        out.push({ node, level, parent })
        if (node.children?.length && expanded.includes(node.id)) walk(node.children, level + 1, node.id)
      }
    }
    walk(nodes, 1, null)
    return out
  }, [nodes, expanded])

  if (rows.length === 0) return <p className="px-2 py-3 text-sm text-muted-foreground">{emptyMessage}</p>

  const enabled = rows.filter((r) => !r.node.disabled)
  // The tab stop: the focused row, else the selected one, else the first.
  const tabId = [focusId, selectedId].find((id) => id && enabled.some((r) => r.node.id === id)) ?? enabled[0]?.node.id
  const focus = (id: string | undefined) => {
    if (!id) return
    setFocusId(id)
    refs.current.get(id)?.focus()
  }
  const toggle = (id: string, open: boolean) => setExpanded(open ? [...expanded, id] : expanded.filter((e) => e !== id))

  const onKeyDown = (e: React.KeyboardEvent, row: Row) => {
    const i = enabled.indexOf(row)
    const hasKids = !!row.node.children?.length
    const open = expanded.includes(row.node.id)
    switch (e.key) {
      case "ArrowDown":
        focus(enabled[Math.min(enabled.length - 1, i + 1)]?.node.id)
        break
      case "ArrowUp":
        focus(enabled[Math.max(0, i - 1)]?.node.id)
        break
      case "Home":
        focus(enabled[0]?.node.id)
        break
      case "End":
        focus(enabled[enabled.length - 1]?.node.id)
        break
      case "ArrowRight":
        if (hasKids && !open) toggle(row.node.id, true)
        else if (hasKids) focus(enabled.find((r) => r.parent === row.node.id)?.node.id)
        break
      case "ArrowLeft":
        if (hasKids && open) toggle(row.node.id, false)
        else if (row.parent) focus(row.parent)
        break
      case "Enter":
      case " ":
        onSelect?.(row.node.id)
        break
      default:
        return
    }
    e.preventDefault()
  }

  return (
    <div role="tree" aria-label={ariaLabel} className={cn("flex flex-col text-sm", className)}>
      {rows.map((row) => {
        const { node, level } = row
        const hasKids = !!node.children?.length
        const open = expanded.includes(node.id)
        const selected = node.id === selectedId
        return (
          <div
            key={node.id}
            ref={(el) => {
              if (el) refs.current.set(node.id, el)
              else refs.current.delete(node.id)
            }}
            role="treeitem"
            aria-level={level}
            aria-expanded={hasKids ? open : undefined}
            aria-selected={selected}
            aria-disabled={node.disabled || undefined}
            tabIndex={node.id === tabId ? 0 : -1}
            style={{ paddingLeft: `calc(var(--spacing) * ${1.5 + (level - 1) * 4})` }}
            className={cn(
              "flex h-8 cursor-default items-center gap-1.5 rounded-md pr-2 outline-none select-none focus-visible:ring-2 focus-visible:ring-ring",
              selected ? "bg-accent font-medium text-accent-foreground" : "hover:bg-muted",
              node.disabled && "pointer-events-none opacity-50",
            )}
            onFocus={() => setFocusId(node.id)}
            onClick={() => onSelect?.(node.id)}
            onKeyDown={(e) => {
              if (e.target === e.currentTarget) onKeyDown(e, row)
            }}
          >
            <span className="flex size-4 shrink-0 items-center justify-center">
              {hasKids && (
                <ChevronRightIcon
                  aria-hidden
                  className={cn("size-3.5 text-muted-foreground transition-transform motion-reduce:transition-none", open && "rotate-90")}
                  onClick={(e) => {
                    e.stopPropagation()
                    toggle(node.id, !open)
                  }}
                />
              )}
            </span>
            {node.icon && <span className="flex shrink-0 text-muted-foreground [&_svg]:size-4">{node.icon}</span>}
            <span className="min-w-0 flex-1 truncate">{node.label}</span>
            {node.meta && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{node.meta}</span>}
          </div>
        )
      })}
    </div>
  )
}
