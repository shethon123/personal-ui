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
  FlexRender,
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
  align?: "left" | "right"
  /** Whether the column can be hidden from the column menu. Default true. */
  hideable?: boolean
  /** Tailwind width class for the column header, for example `w-32`. Columns without one share the remaining space. */
  width?: string
  /** Sets `aria-sort` on this column's header. Use when the host sorts the data. */
  ariaSort?: "ascending" | "descending" | "none"
}

export type DataTableProps<T extends DataTableRow> = {
  data: T[]
  columns: DataTableColumn<T>[]
  loading?: boolean
  emptyMessage?: string
  /** Adds a checkbox column. */
  selectable?: boolean
  onSelectionChange?: (rows: T[]) => void
  /** Adds a drag handle column. Reordering is controlled: update `data` in `onReorder`. */
  onReorder?: (rows: T[]) => void
  /** Per-row overflow menu. */
  rowActions?: (row: T) => MenuAction[]
  /** Left side of the toolbar (title, filters, view switcher). */
  toolbarStart?: React.ReactNode
  /** Right side of the toolbar, next to the column menu. */
  toolbarEnd?: React.ReactNode
  /** Left side of the footer, before the selection count (for example "Showing 8 of 64"). */
  footerStart?: React.ReactNode
  pageSizeOptions?: number[]
  initialPageSize?: number
}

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

type DataRowProps<T extends DataTableRow> = { row: Row<typeof features, T> }

function DataRow<T extends DataTableRow>({ row, ...props }: DataRowProps<T> & React.ComponentProps<typeof TableRow>) {
  return (
    <TableRow data-state={row.getIsSelected() && "selected"} {...props}>
      {row.getVisibleCells().map((cell) => (
        <TableCell key={cell.id}>
          <FlexRender cell={cell} />
        </TableCell>
      ))}
    </TableRow>
  )
}

function DraggableRow<T extends DataTableRow>({ row }: DataRowProps<T>) {
  const { attributes, listeners, setActivatorNodeRef, transform, transition, setNodeRef, isDragging } = useSortable({ id: row.original.id })
  return (
    <DragHandleContext.Provider value={{ attributes, listeners, setActivatorNodeRef }}>
      <DataRow
        row={row}
        data-dragging={isDragging}
        ref={setNodeRef}
        className="relative z-0 data-[dragging=true]:z-10 data-[dragging=true]:opacity-80"
        style={{ transform: CSS.Transform.toString(transform), transition }}
      />
    </DragHandleContext.Provider>
  )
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
  onReorder,
  rowActions,
  toolbarStart,
  toolbarEnd,
  footerStart,
  pageSizeOptions = [10, 20, 30, 40, 50],
  initialPageSize = 10,
}: DataTableProps<T>) {
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})
  const [columnVisibility, setColumnVisibility] = React.useState<ColumnVisibilityState>({})
  const [requested, setPagination] = React.useState({ pageIndex: 0, pageSize: initialPageSize })
  // Rows can disappear from under the current page (deleted by the host): show the last page that still has some.
  const lastPage = Math.max(0, Math.ceil(data.length / requested.pageSize) - 1)
  const pagination = requested.pageIndex > lastPage ? { ...requested, pageIndex: lastPage } : requested
  const tableId = React.useId()
  const labels = React.useMemo(() => new Map(spec.map((c) => [c.id, c.label ?? c.id])), [spec])
  const ariaSorts = React.useMemo(() => new Map(spec.map((c) => [c.id, c.ariaSort])), [spec])
  const widths = React.useMemo(() => new Map(spec.map((c) => [c.id, c.width])), [spec])

  const columns = React.useMemo(() => {
    const helper = createColumnHelper<typeof features, T>()
    return helper.columns([
      ...(onReorder
        ? [
            helper.display({
              id: "drag",
              header: () => null,
              cell: () => <DragHandle />,
              enableHiding: false,
            }),
          ]
        : []),
      ...(selectable
        ? [
            helper.display({
              id: "select",
              header: ({ table }) => (
                <div className="flex items-center justify-center">
                  <Checkbox
                    checked={table.getIsAllPageRowsSelected()}
                    indeterminate={table.getIsSomePageRowsSelected() && !table.getIsAllPageRowsSelected()}
                    onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
                    aria-label="Select all rows on this page"
                  />
                </div>
              ),
              cell: ({ row }) => (
                <div className="flex items-center justify-center">
                  <Checkbox
                    checked={row.getIsSelected()}
                    onCheckedChange={(value) => row.toggleSelected(!!value)}
                    aria-label="Select row"
                  />
                </div>
              ),
              enableHiding: false,
            }),
          ]
        : []),
      ...spec.map((c) =>
        helper.display({
          id: c.id,
          header: () => (c.align === "right" ? <div className="w-full text-right">{c.header}</div> : c.header),
          cell: ({ row }) => c.cell(row.original),
          enableHiding: c.hideable !== false,
        })
      ),
      ...(rowActions
        ? [
            helper.display({
              id: "actions",
              header: () => <span className="sr-only">Actions</span>,
              cell: ({ row }) => (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        className="flex size-8 text-muted-foreground data-open:bg-muted"
                        size="icon"
                      />
                    }
                  >
                    <EllipsisVerticalIcon />
                    <span className="sr-only">Open row menu</span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-32">
                    <MenuActionItems actions={rowActions(row.original)} />
                  </DropdownMenuContent>
                </DropdownMenu>
              ),
              enableHiding: false,
            }),
          ]
        : []),
    ])
  }, [spec, onReorder, selectable, rowActions])

  const table = useTable({
    features,
    data,
    columns,
    state: { columnVisibility, rowSelection, pagination },
    getRowId: (row) => String(row.id),
    enableRowSelection: selectable,
    onRowSelectionChange: (updater) => {
      const next = typeof updater === "function" ? updater(rowSelection) : updater
      setRowSelection(next)
      onSelectionChange?.(data.filter((row) => next[String(row.id)]))
    },
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    // New `data` normally means new results, read from the first page. After a reorder it is the same rows, so stay.
    autoResetPageIndex: !onReorder,
  })

  const hideableColumns = table.getAllColumns().filter((column) => column.getCanHide())
  const rows = table.getRowModel().rows

  const grid = (
    <Table aria-busy={loading}>
      <TableHeader className="sticky top-0 z-10 bg-muted">
        {table.getHeaderGroups().map((headerGroup) => (
          <TableRow key={headerGroup.id}>
            {headerGroup.headers.map((header) => (
              <TableHead key={header.id} colSpan={header.colSpan} aria-sort={ariaSorts.get(header.column.id)} className={widths.get(header.column.id)}>
                {header.isPlaceholder ? null : <FlexRender header={header} />}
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
          rows.map((row) => (onReorder ? <DraggableRow key={row.id} row={row} /> : <DataRow key={row.id} row={row} />))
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
    <div className="flex w-full flex-col gap-4 px-4 lg:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 basis-full items-center gap-2 sm:flex-1 sm:basis-0">{toolbarStart}</div>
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
                    checked={column.getIsVisible()}
                    onCheckedChange={(value) => column.toggleVisibility(!!value)}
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

      <div className="overflow-hidden rounded-lg border">
        {onReorder ? (
          <ReorderContext data={data} onReorder={onReorder}>
            {grid}
          </ReorderContext>
        ) : (
          grid
        )}
      </div>

      <div className="flex items-center justify-between px-4">
        <div className="hidden flex-1 items-center gap-3 text-sm text-muted-foreground lg:flex">
          {footerStart}
          {selectable && (
            <span>
              {table.getFilteredSelectedRowModel().rows.length} of {table.getFilteredRowModel().rows.length} row(s) selected.
            </span>
          )}
        </div>
        <div className="flex w-full items-center gap-8 lg:w-fit">
          <div className="hidden items-center gap-2 lg:flex">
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
          <div className="flex w-fit items-center justify-center text-sm font-medium">
            Page {pagination.pageIndex + 1} of {Math.max(table.getPageCount(), 1)}
          </div>
          <div className="ml-auto flex items-center gap-2 lg:ml-0">
            <Button
              variant="outline"
              className="hidden size-8 p-0 lg:flex"
              onClick={() => table.setPageIndex(0)}
              disabled={!table.getCanPreviousPage()}
            >
              <span className="sr-only">Go to first page</span>
              <ChevronsLeftIcon />
            </Button>
            <Button
              variant="outline"
              className="size-8"
              size="icon"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              <span className="sr-only">Go to previous page</span>
              <ChevronLeftIcon />
            </Button>
            <Button
              variant="outline"
              className="size-8"
              size="icon"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              <span className="sr-only">Go to next page</span>
              <ChevronRightIcon />
            </Button>
            <Button
              variant="outline"
              className="hidden size-8 lg:flex"
              size="icon"
              onClick={() => table.setPageIndex(table.getPageCount() - 1)}
              disabled={!table.getCanNextPage()}
            >
              <span className="sr-only">Go to last page</span>
              <ChevronsRightIcon />
            </Button>
          </div>
        </div>
      </div>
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
