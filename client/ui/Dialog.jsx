import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Close } from '../art/Icons.jsx'

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Open dialogs, topmost last: only the top one reacts to Esc / Tab.
const stack = []

/**
 * Modal dialog: role="dialog", aria-modal, focus moves in (initialFocus ref or the first control),
 * Tab is trapped, Esc and the backdrop close it, focus returns to the opener on unmount.
 * Phones get a bottom sheet, wider screens a centred card.
 */
export function Dialog({ title, description, onClose, initialFocus, tone = 'paper', className = '', children }) {
  const uid = useId()
  const panel = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    const opener = document.activeElement
    const me = {}
    stack.push(me)
    const target = initialFocus?.current ?? panel.current?.querySelector(FOCUSABLE) ?? panel.current
    target?.focus()

    const onKey = (e) => {
      if (stack.at(-1) !== me) return
      if (e.key === 'Escape') {
        e.preventDefault()
        closeRef.current?.()
        return
      }
      if (e.key !== 'Tab' || !panel.current) return
      const items = [...panel.current.querySelectorAll(FOCUSABLE)]
      if (items.length === 0) {
        e.preventDefault()
        return
      }
      const first = items[0]
      const last = items.at(-1)
      if (e.shiftKey && (document.activeElement === first || !panel.current.contains(document.activeElement))) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', onKey)
      stack.splice(stack.indexOf(me), 1)
      if (stack.length === 0) document.body.style.overflow = prevOverflow
      if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return createPortal(
    <div
      className="dialog-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.()
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${uid}-t`}
        aria-describedby={description ? `${uid}-d` : undefined}
        tabIndex={-1}
        className={`dialog dialog-${tone} ${className}`}
      >
        <div className="dialog-head">
          <h2 id={`${uid}-t`} className="dialog-title">
            {title}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Kapat">
            <Close />
          </button>
        </div>
        {description && (
          <p id={`${uid}-d`} className="dialog-desc">
            {description}
          </p>
        )}
        {children}
      </div>
    </div>,
    document.body,
  )
}

export default Dialog
