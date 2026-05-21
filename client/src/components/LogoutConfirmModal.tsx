import { useEffect, useId, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react'

type Props = {
  open: boolean
  onCancel: () => void
  onConfirm: () => void
}

/**
 * Accessible confirmation dialog: focus trap, Escape and backdrop dismiss as cancel.
 */
export function LogoutConfirmModal({ open, onCancel, onConfirm }: Props) {
  const titleId = useId()
  const descriptionId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const cancelButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return

    const previousActive = document.activeElement as HTMLElement | null
    document.body.style.overflow = 'hidden'

    const focusFrame = requestAnimationFrame(() => {
      cancelButtonRef.current?.focus()
    })

    function onDocumentKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault()
        onCancel()
      }
    }

    document.addEventListener('keydown', onDocumentKeyDown)

    return () => {
      cancelAnimationFrame(focusFrame)
      document.removeEventListener('keydown', onDocumentKeyDown)
      document.body.style.overflow = ''
      previousActive?.focus?.()
    }
  }, [open, onCancel])

  function handlePanelKeyDown(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'Tab' || !panelRef.current) return

    const buttons = panelRef.current.querySelectorAll<HTMLButtonElement>(
      'button:not([disabled])',
    )
    if (buttons.length === 0) return

    const first = buttons[0]
    const last = buttons[buttons.length - 1]

    if (e.shiftKey) {
      if (document.activeElement === first) {
        e.preventDefault()
        last.focus()
      }
    } else if (document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
    >
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        aria-hidden
        onClick={onCancel}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        onKeyDown={handlePanelKeyDown}
        className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white px-6 py-6 shadow-lg shadow-slate-200/80 outline-none ring-slate-300 focus-visible:ring-2 focus-visible:ring-slate-200"
      >
        <h2 id={titleId} className="text-lg font-semibold tracking-tight text-slate-900">
          Log out
        </h2>
        <p id={descriptionId} className="mt-3 text-sm leading-relaxed text-slate-600">
          Are you sure you want to log out?
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onCancel}
            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50 sm:w-auto"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-11 w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 sm:w-auto"
          >
            Logout
          </button>
        </div>
      </div>
    </div>
  )
}
