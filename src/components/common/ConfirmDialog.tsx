import { useEffect, useRef, type ReactNode } from 'react'

export interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  tone?: 'default' | 'danger'
  cancelLabel?: string
  confirmLabel?: string
  icon?: ReactNode
  onCancel: () => void
  onConfirm: () => void
  onClose: () => void
}

function ConfirmDialog({
  open,
  title,
  description,
  tone = 'default',
  cancelLabel = '취소',
  confirmLabel = '확인',
  icon,
  onCancel,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const confirmButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    confirmButtonRef.current?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [onClose, open])

  if (!open) return null

  return (
    <div
      className="confirm-dialog-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        aria-describedby="confirm-dialog-description"
        aria-labelledby="confirm-dialog-title"
        aria-modal="true"
        className={`confirm-dialog${tone === 'danger' ? ' confirm-dialog--danger' : ''}`}
        role="dialog"
      >
        <span aria-hidden="true" className="confirm-dialog-icon">
          {icon ?? (
            <svg fill="none" viewBox="0 0 40 40">
              <circle cx="20" cy="20" r="16" />
              <path d="M20 11v11m0 7h.01" />
            </svg>
          )}
        </span>
        <h2 id="confirm-dialog-title">{title}</h2>
        <p id="confirm-dialog-description">{description}</p>
        <div className="confirm-dialog-actions">
          <button
            className="confirm-dialog-secondary"
            onClick={onCancel}
            type="button"
          >
            {cancelLabel}
          </button>
          <button
            className={`confirm-dialog-primary${tone === 'danger' ? ' confirm-dialog-primary--danger' : ''}`}
            onClick={onConfirm}
            ref={confirmButtonRef}
            type="button"
          >
            {confirmLabel}
          </button>
        </div>
      </section>
    </div>
  )
}

export default ConfirmDialog
