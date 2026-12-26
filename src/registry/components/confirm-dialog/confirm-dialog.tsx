import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

export type ConfirmDialogAlternative = { label: string; onSelect: () => void; destructive?: boolean }

export type ConfirmDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Say what will happen: "Delete 'Quarterly plan'?", not "Are you sure?". */
  title: string
  /** Consequences, including whether it can be undone. */
  description?: string
  /** Name the action: "Delete", "Discard changes", not "OK". */
  confirmLabel?: string
  cancelLabel?: string
  /** Styles the confirm button as destructive. */
  destructive?: boolean
  /** Runs when the user confirms. The dialog closes afterwards. */
  onConfirm: () => void
  /** A third way out, between cancelling and confirming: "Don't save" beside "Cancel" and "Save". Closes the dialog too. */
  alternative?: ConfirmDialogAlternative
  /**
   * What gets the focus afterwards when the control that opened the dialog is gone, for example because its row was
   * deleted. Called as the dialog closes; without it, or when it returns null, focus goes back to where it was.
   */
  returnFocus?: () => HTMLElement | null
}

/**
 * Confirmation for destructive or hard-to-reverse actions. Built on an alert dialog:
 * Escape and Cancel dismiss it, and focus starts on Cancel, so Enter never deletes by accident.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  alternative,
  returnFocus,
}: ConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent finalFocus={returnFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          {alternative && (
            <AlertDialogAction
              variant={alternative.destructive ? "destructive" : "outline"}
              onClick={() => {
                alternative.onSelect()
                onOpenChange(false)
              }}
            >
              {alternative.label}
            </AlertDialogAction>
          )}
          <AlertDialogAction
            variant={destructive ? "destructive" : "default"}
            onClick={() => {
              onConfirm()
              onOpenChange(false)
            }}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
