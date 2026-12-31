import * as React from "react"
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core"
import { restrictToVerticalAxis } from "@dnd-kit/modifiers"
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnVisibilityState,
  type Row,
  type RowSelectionState,
} from "@tanstack/react-table"
import {
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  Columns3Icon,
  EllipsisVerticalIcon,
  GripVerticalIcon,
} from "lucide-react"

import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { MenuActionItems } from "@/registry/components/menu-actions/menu-action-items"
import type { MenuAction } from "@/registry/components/menu-actions/menu-actions-types"

// Declare only the table features used; anything unregistered is tree-shaken.
const features = tableFeatures({
  columnFilteringFeature,
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
})

export type DataTableRow = { id: string | number }

export type DataTableColumn<T> = {
  id: string
  header: React.ReactNode
  cell: (row: T) => React.ReactNode
  /** Label in the column-visibility menu. Defaults to `id`. */
  label?: string
  /**
   * `right` puts the heading and the cells at the right, with digits of equal width. For numbers that are compared, and for
   * actions in the last column. Text, dates and codes read best at the default `left`.
   */
  align?: "left" | "right"
  /** Whether the column can be hidden from the column menu. Default true. */
  hideable?: boolean
  /** Tailwind width class for the column header, for example `w-32`. Columns without one share the remaining space. */
  width?: string
  /** Sets `aria-sort` on this column's header. Use when the host sorts the data. */
  ariaSort?: "ascending" | "descending" | "none"
  /**
   * Lets the column move under the first one when the table is too narrow for every column, so nothing has to be scrolled
   * to sideways. The highest number moves first; columns without one always stay. Its header, with any sort button, moves too.
   */
  priority?: number
}

export type DataTableProps<T extends DataTableRow> = {
  data: T[]
  columns: DataTableColumn<T>[]
  loading?: boolean
  emptyMessage?: string
  /** Adds a checkbox column. */
  selectable?: boolean
  /**
   * The selected rows among `data`: what the footer counts. Called when the user changes the selection, and with
   * `syncSelection` also when `data` does.
   */
  onSelectionChange?: (rows: T[]) => void
  /**
   * Set when the host filters `data` itself: `onSelectionChange` is then also called when `data` gains or loses selected
   * rows, so it matches the footer. A hidden row keeps its tick and is reported again when it returns. Not while
   * `loading`. Leave it off where `data` is one page of many: the earlier pages' rows would be reported as gone.
   */
  syncSelection?: boolean
  /** Adds a drag handle column. Reordering is controlled: update `data` in `onReorder`. */
  onReorder?: (rows: T[]) => void
  /** Per-row overflow menu. */
  rowActions?: (row: T) => MenuAction[]
  /** Accessible name of a row's menu button. Default "Open row menu". */
  rowMenuLabel?: (row: T) => string
  /** Tailwind width class of the row menu, for example `w-56`. By default it is as wide as its longest label. */
  rowMenuWidth?: string
  /** Left side of the toolbar (title, filters, view switcher). */
  toolbarStart?: React.ReactNode
  /** Right side of the toolbar, next to the column menu. */
  toolbarEnd?: React.ReactNode
  /** Left side of the footer, before the selection count (for example "Showing 8 of 64"). */
  footerStart?: React.ReactNode
  pageSizeOptions?: number[]
  initialPageSize?: number
  /**
   * What the rows are a result of: the search, filters and sorting as one text. The table goes back to its first page when
   * this changes, and stays on its page when only `data` does (an edit, a refresh). Without it, every new `data` goes back.
   */
  resultKey?: string
}

/** The same for the same rows in any order. */
const selectionKey = (rows: DataTableRow[]) => JSON.stringify(rows.map((row) => String(row.id)).sort())

/**
 * On the cell itself, so it needs no element around the content. What `text-align` does not move is moved with `:where()`,
 * which any class of the app's own overrules: blocks narrower than the cell, and what is in a flex row.
 */
const ALIGN_RIGHT = "text-right tabular-nums [:where(&>*)]:ml-auto [:where(&>.flex)]:justify-end"
/** A sort button's arrow goes before its label, so the label ends where the numbers do. */
const ALIGN_RIGHT_HEAD = "[:where(&>button)]:-mr-2 [:where(&>button)]:flex-row-reverse"

type DragHandleProps = Pick<ReturnType<typeof useSortable>, "attributes" | "listeners" | "setActivatorNodeRef">

/** From a draggable row to the handle in one of its cells, so each row registers with dnd-kit once. */
const DragHandleContext = React.createContext<DragHandleProps | null>(null)

function DragHandle() {
  const handle = React.useContext(DragHandleContext)
  return (
    <Button
      ref={handle?.setActivatorNodeRef}
      {...handle?.attributes}
      {...handle?.listeners}
      variant="ghost"
      size="icon"
      className="size-7 text-muted-foreground hover:bg-transparent"
    >
      <GripVerticalIcon className="size-3 text-muted-foreground" />
      <span className="sr-only">Drag to reorder</span>
    </Button>
  )
}

/**
 * One cell of a host's column. A component of its own, so the cell keeps its elements, and with them the focus and any open
 * menu, when the host passes new `columns`: rendering `column.cell` as the component would rebuild it every time.
 */
function SpecCell<T>({ column, row, stacked }: { column: DataTableColumn<T>; row: T; stacked?: DataTableColumn<T>[] }) {
  const content = column.cell(row)
  if (!stacked?.length) return content
  return (
    <div className="flex min-w-0 flex-col items-start gap-1 whitespace-normal">
      {content}
      <dl className="flex flex-col gap-0.5 text-xs text-muted-foreground">
        {stacked.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center gap-x-1">
            <dt>{c.label ?? (typeof c.header === "string" ? c.header : c.id)}:</dt>
            <dd className={cn("min-w-0 wrap-anywhere text-foreground", c.align === "right" && "tabular-nums")}>
              <SpecCell column={c} row={row} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function RowMenu({ actions, label, width }: { actions: MenuAction[]; label: string; width: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" className="flex size-8 text-muted-foreground data-open:bg-muted" size="icon" />}>
        <EllipsisVerticalIcon />
        <span className="sr-only">{label}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={width}>
        <MenuActionItems actions={actions} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Stays focusable at the first and last page, so paging by keyboard does not lose its place there. */
function PageButton({ label, unavailable, onClick, className, children }: { label: string; unavailable: boolean; onClick: () => void; className?: string; children: React.ReactNode }) {
  return (
    <Button
      variant="outline"
      size="icon"
      aria-disabled={unavailable || undefined}
      className={cn("size-8 aria-disabled:pointer-events-none aria-disabled:opacity-50", className)}
      onClick={unavailable ? undefined : onClick}
    >
      <span className="sr-only">{label}</span>
      {children}
    </Button>
  )
}

type DataRowProps<T extends DataTableRow> = { row: Row<typeof features, T>; renderCell: (columnId: string, row: Row<typeof features, T>) => React.ReactNode; cellClass: (columnId: string) => string | undefined }

function DataRow<T extends DataTableRow>({ row, renderCell, cellClass, ...props }: DataRowProps<T> & React.ComponentProps<typeof TableRow>) {
  return (
    <TableRow data-state={row.getIsSelected() && "selected"} {...props}>
      {row.getVisibleCells().map((cell) => (
        <TableCell key={cell.id} className={cellClass(cell.column.id)}>{renderCell(cell.column.id, row)}</TableCell>
      ))}
    </TableRow>
  )
}

function DraggableRow<T extends DataTableRow>({ row, ...cells }: DataRowProps<T>) {
  const { attributes, listeners, setActivatorNodeRef, transform, transition, setNodeRef, isDragging } = useSortable({ id: row.original.id })
  return (
    <DragHandleContext.Provider value={{ attributes, listeners, setActivatorNodeRef }}>
      <DataRow
        row={row}
        {...cells}
        data-dragging={isDragging}
        ref={setNodeRef}
        className="relative z-0 data-[dragging=true]:z-10 data-[dragging=true]:opacity-80"
        style={{ transform: CSS.Transform.toString(transform), transition }}
      />
    </DragHandleContext.Provider>
  )
}

/**
 * How many of the columns with a priority have to give way for the table to fit. Tries with all of them, and takes one
 * more away as long as the table is wider than its box. It starts over when the box or the set of columns changes, but not
 * for new rows or a new order: columns that jump back and forth would lose the focus of what is in them.
 */
function useColumnsThatFit(movable: number, columns: unknown): [(el: HTMLDivElement | null) => (() => void) | undefined, number] {
  const box = React.useRef<HTMLDivElement | null>(null)
  const [width, setWidth] = React.useState(0)
  const [fit, setFit] = React.useState<{ width: number; columns: unknown; moved: number }>({ width: 0, columns: null, moved: 0 })
  const moved = fit.width === width && fit.columns === columns ? Math.min(fit.moved, movable) : 0

  // After every render, since any content can be too wide, and before the browser paints, so no attempt is ever seen.
  // It ends: each time one column fewer is left to move.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useLayoutEffect(() => {
    const scroller = box.current?.querySelector<HTMLElement>("[data-slot=table-container]")
    if (scroller && moved < movable && scroller.scrollWidth > scroller.clientWidth + 1) setFit({ width, columns, moved: moved + 1 })
  })

  const ref = React.useCallback((el: HTMLDivElement | null) => {
    box.current = el
    if (!el) return
    setWidth(el.clientWidth)
    const observer = new ResizeObserver(() => setWidth(el.clientWidth))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, moved]
}

/** Drag and drop for the rows inside. Rendered only for tables that can be reordered. */
function ReorderContext<T extends DataTableRow>({ data, onReorder, children }: { data: T[]; onReorder: (rows: T[]) => void; children: React.ReactNode }) {
  const id = React.useId()
  const sensors = useSensors(
    useSensor(MouseSensor),
    useSensor(TouchSensor),
    // Arrow keys move the row by whole rows; the sensor's own default is a fixed number of pixels.
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )
  const dataIds = React.useMemo<UniqueIdentifier[]>(() => data.map((row) => row.id), [data])

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return
    onReorder(arrayMove(data, dataIds.indexOf(active.id), dataIds.indexOf(over.id)))
  }

  return (
    <DndContext collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis]} onDragEnd={handleDragEnd} sensors={sensors} id={id}>
      <SortableContext items={dataIds} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  )
}

export function DataTable<T extends DataTableRow>({
  data,
  columns: spec,
  loading = false,
  emptyMessage = "No results.",
  selectable = false,
  onSelectionChange,
  syncSelection = false,
  onReorder,
  rowActions,
  rowMenuLabel,
  rowMenuWidth = "w-auto max-w-72",
  toolbarStart,
  toolbarEnd,
  footerStart,
  pageSizeOptions = [10, 20, 30, 40, 50],
  initialPageSize = 10,
  resultKey,
}: DataTableProps<T>) {
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})
  const [columnVisibility, setColumnVisibility] = React.useState<ColumnVisibilityState>({})
  const [requested, setPagination] = React.useState({ pageIndex: 0, pageSize: initialPageSize })
  // Rows can disappear from under the current page (deleted by the host): show the last page that still has some.
  const lastPage = Math.max(0, Math.ceil(data.length / requested.pageSize) - 1)
  const pagination = requested.pageIndex > lastPage ? { ...requested, pageIndex: lastPage } : requested
  const [shownResult, setShownResult] = React.useState(resultKey)
  if (shownResult !== resultKey) {
    setShownResult(resultKey)
    setPagination({ ...requested, pageIndex: 0 })
  }
  // What the host was last told, so it hears about each change of the selected rows once.
  const reported = React.useRef(selectionKey([]))
  React.useEffect(() => {
    if (!syncSelection || loading || !selectable || !onSelectionChange) return
    const selected = data.filter((row) => rowSelection[String(row.id)])
    const key = selectionKey(selected)
    if (key === reported.current) return
    reported.current = key
    onSelectionChange(selected)
  }, [data, loading, selectable, rowSelection, onSelectionChange, syncSelection])
  const tableId = React.useId()
  const labels = React.useMemo(() => new Map(spec.map((c) => [c.id, c.label ?? c.id])), [spec])
  const byId = React.useMemo(() => new Map(spec.map((c) => [c.id, c])), [spec])

  // Columns the user hid are not in the way. The first one is where the others move to, so it stays.
  const movable = spec
    .slice(1)
    .filter((c) => c.priority !== undefined && columnVisibility[c.id] !== false)
    .sort((a, b) => b.priority! - a.priority!)
  const [fitRef, movedCount] = useColumnsThatFit(movable.length, movable.map((c) => c.id).join("\n"))
  const moved = new Set(movable.slice(0, movedCount).map((c) => c.id))
  const stacked = spec.filter((c) => moved.has(c.id))

  // Only ids and order: what is in a cell comes from `renderCell`, so new `spec` or `rowActions` do not rebuild the table.
  const columnIds = [onReorder && "drag", selectable && "select", ...spec.map((c) => `:${c.id}`), rowActions && "actions"].filter(Boolean).join("\n")
  const hideableIds = spec.filter((c) => c.hideable !== false).map((c) => c.id).join("\n")
  const columns = React.useMemo(() => {
    const helper = createColumnHelper<typeof features, T>()
    const hideable = new Set(hideableIds.split("\n"))
    return helper.columns(columnIds.split("\n").map((id) => (id.startsWith(":") ? helper.display({ id: id.slice(1), enableHiding: hideable.has(id.slice(1)) }) : helper.display({ id, enableHiding: false }))))
  }, [columnIds, hideableIds])

  const isStackedOn = (id: string) => stacked.length > 0 && id === spec[0]?.id
  /** A first column with others under it reads from the left, whatever its own alignment. The row menu keeps to the edge. */
  const cellClass = (id: string) => {
    if (id === "actions" && !byId.has(id)) return cn(ALIGN_RIGHT, "w-px")
    return byId.get(id)?.align === "right" && !isStackedOn(id) ? ALIGN_RIGHT : undefined
  }

  const renderCell = (id: string, row: Row<typeof features, T>) => {
    const column = byId.get(id)
    if (column) return <SpecCell column={column} row={row.original} stacked={isStackedOn(id) ? stacked : undefined} />
    if (id === "drag") return <DragHandle />
    if (id === "select")
      return (
        <div className="flex items-center justify-center">
          <Checkbox checked={row.getIsSelected()} onCheckedChange={(value) => row.toggleSelected(!!value)} aria-label="Select row" />
        </div>
      )
    return rowActions && <RowMenu actions={rowActions(row.original)} label={rowMenuLabel?.(row.original) ?? "Open row menu"} width={rowMenuWidth} />
  }

  const table = useTable({
    features,
    data,
    columns,
    state: { columnVisibility: moved.size ? { ...columnVisibility, ...Object.fromEntries([...moved].map((id) => [id, false])) } : columnVisibility, rowSelection, pagination },
    getRowId: (row) => String(row.id),
    enableRowSelection: selectable,
    onRowSelectionChange: (updater) => {
      const next = typeof updater === "function" ? updater(rowSelection) : updater
      setRowSelection(next)
      const selected = data.filter((row) => next[String(row.id)])
      reported.current = selectionKey(selected)
      onSelectionChange?.(selected)
    },
    onPaginationChange: setPagination,
    // New `data` normally means new results, read from the first page. After a reorder it is the same rows, so stay; with
    // `resultKey` the host says which it is.
    autoResetPageIndex: !onReorder && resultKey === undefined,
  })

  const hideableColumns = table.getAllColumns().filter((column) => column.getCanHide())
  const rows = table.getRowModel().rows
  // Paging controls only where they do something. The size stays after a larger one leaves one page: it is the way back.
  const hasPages = table.getPageCount() > 1
  const sizes = new Set([initialPageSize, ...pageSizeOptions])
  const hasSizes = sizes.size > 1 && data.length > Math.min(...sizes)

  const renderHeader = (id: string) => {
    const column = byId.get(id)
    if (column) {
      if (!isStackedOn(id)) return column.header
      return (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
          {column.header}
          {stacked.map((c) => (
            <React.Fragment key={c.id}>{c.header}</React.Fragment>
          ))}
        </div>
      )
    }
    if (id === "actions") return <span className="sr-only">Actions</span>
    if (id === "drag") return null
    return (
      <div className="flex items-center justify-center">
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          indeterminate={table.getIsSomePageRowsSelected() && !table.getIsAllPageRowsSelected()}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all rows on this page"
        />
      </div>
    )
  }
  /** The first column speaks for the headers that moved under it. */
  const ariaSortOf = (id: string) => {
    const own = byId.get(id)?.ariaSort
    return isStackedOn(id) ? ([own, ...stacked.map((c) => c.ariaSort)].find((sort) => sort && sort !== "none") ?? own) : own
  }

  const grid = (
    <Table aria-busy={loading}>
      <TableHeader className="sticky top-0 z-10 bg-muted">
        {table.getHeaderGroups().map((headerGroup) => (
          <TableRow key={headerGroup.id}>
            {headerGroup.headers.map((header) => (
              <TableHead key={header.id} colSpan={header.colSpan} aria-sort={ariaSortOf(header.column.id)} className={isStackedOn(header.column.id) ? "w-full whitespace-normal" : cn(byId.get(header.column.id)?.width, cellClass(header.column.id), cellClass(header.column.id) && ALIGN_RIGHT_HEAD)}>
                {header.isPlaceholder ? null : renderHeader(header.column.id)}
              </TableHead>
            ))}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody className="**:data-[slot=table-cell]:first:w-8">
        {loading ? (
          Array.from({ length: Math.min(pagination.pageSize, 5) }, (_, i) => (
            <TableRow key={i}>
              <TableCell colSpan={table.getVisibleLeafColumns().length}>
                <Skeleton className="h-6 w-full" />
              </TableCell>
            </TableRow>
          ))
        ) : rows.length ? (
          rows.map((row) => (onReorder ? <DraggableRow key={row.id} row={row} renderCell={renderCell} cellClass={cellClass} /> : <DataRow key={row.id} row={row} renderCell={renderCell} cellClass={cellClass} />))
        ) : (
          <TableRow>
            <TableCell colSpan={table.getVisibleLeafColumns().length} className="h-24 text-center">
              {emptyMessage}
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  )

  return (
    <div className="@container/table flex w-full flex-col gap-4 px-4 lg:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className={cn("flex min-w-0 items-center gap-2", toolbarStart ? "basis-full @lg/table:flex-1 @lg/table:basis-0" : "flex-1")}>{toolbarStart}</div>
        <div className="flex items-center gap-2">
          {hideableColumns.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
                <Columns3Icon data-icon="inline-start" />
                Columns
                <ChevronDownIcon data-icon="inline-end" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                {hideableColumns.map((column) => (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    checked={columnVisibility[column.id] !== false}
                    onCheckedChange={(value) => setColumnVisibility((v) => ({ ...v, [column.id]: !!value }))}
                  >
                    {labels.get(column.id) ?? column.id}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {toolbarEnd}
        </div>
      </div>

      <div ref={fitRef} className="overflow-hidden rounded-lg border">
        {onReorder ? (
          <ReorderContext data={data} onReorder={onReorder}>
            {grid}
          </ReorderContext>
        ) : (
          grid
        )}
      </div>

      {(footerStart || selectable || hasPages || hasSizes) && (
        <div className={cn("items-center justify-between gap-4 px-4", hasPages ? "flex" : "hidden @min-[40rem]/table:flex")}>
          <div className="hidden flex-1 flex-wrap items-center gap-x-3 text-sm text-muted-foreground @min-[40rem]/table:flex">
            {footerStart}
            {selectable && (
              <span>
                {table.getFilteredSelectedRowModel().rows.length} of {table.getFilteredRowModel().rows.length} row(s) selected.
              </span>
            )}
          </div>
          <div className="flex w-full items-center gap-4 @min-[40rem]/table:w-fit @3xl/table:gap-8">
            {hasSizes && (
              <div className="hidden items-center gap-2 @min-[40rem]/table:flex">
                <Label htmlFor={`${tableId}-rows-per-page`} className="text-sm font-medium">
                  Rows per page
                </Label>
                <Select
                  value={`${pagination.pageSize}`}
                  onValueChange={(value) => table.setPageSize(Number(value))}
                  items={pageSizeOptions.map((n) => ({ label: `${n}`, value: `${n}` }))}
                >
                  <SelectTrigger size="sm" className="w-20" id={`${tableId}-rows-per-page`}>
                    <SelectValue placeholder={pagination.pageSize} />
                  </SelectTrigger>
                  <SelectContent side="top">
                    <SelectGroup>
                      {pageSizeOptions.map((n) => (
                        <SelectItem key={n} value={`${n}`}>
                          {n}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            )}
            {hasPages && (
              <>
                <div className="flex w-fit items-center justify-center text-sm font-medium">
                  Page {pagination.pageIndex + 1} of {table.getPageCount()}
                </div>
                <div className="ml-auto flex items-center gap-2 @min-[40rem]/table:ml-0">
                  <PageButton label="Go to first page" className="hidden @min-[40rem]/table:flex" unavailable={!table.getCanPreviousPage()} onClick={() => table.setPageIndex(0)}>
                    <ChevronsLeftIcon />
                  </PageButton>
                  <PageButton label="Go to previous page" unavailable={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>
                    <ChevronLeftIcon />
                  </PageButton>
                  <PageButton label="Go to next page" unavailable={!table.getCanNextPage()} onClick={() => table.nextPage()}>
                    <ChevronRightIcon />
                  </PageButton>
                  <PageButton label="Go to last page" className="hidden @min-[40rem]/table:flex" unavailable={!table.getCanNextPage()} onClick={() => table.setPageIndex(table.getPageCount() - 1)}>
                    <ChevronsRightIcon />
                  </PageButton>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export type DataTableRowDrawerProps = {
  /** Text of the link-style button that opens the drawer; place it inside a column cell. */
  triggerLabel: string
  title: string
  description?: string
  /** Drawer body. */
  children: React.ReactNode
  /** Footer content. Defaults to a single "Done" close button. */
  footer?: React.ReactNode
}

/** Side drawer (bottom sheet on mobile) for viewing or editing a row. */
export function DataTableRowDrawer({
  triggerLabel,
  title,
  description,
  children,
  footer,
}: DataTableRowDrawerProps) {
  const isMobile = useIsMobile()
  return (
    <Drawer swipeDirection={isMobile ? "down" : "right"}>
      <DrawerTrigger
        render={<Button variant="link" className="w-fit px-0 text-left text-foreground" />}
      >
        {triggerLabel}
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader className="gap-1">
          <DrawerTitle>{title}</DrawerTitle>
          {description && <DrawerDescription>{description}</DrawerDescription>}
        </DrawerHeader>
        <div className="flex flex-col gap-4 overflow-y-auto px-4 text-sm">{children}</div>
        <DrawerFooter>
          {footer ?? <DrawerClose render={<Button variant="outline" />}>Done</DrawerClose>}
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}
