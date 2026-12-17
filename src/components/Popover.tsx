import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  anchor: HTMLElement
  onClose: () => void
  label: string
  /** A fixed width in pixels, or 'fit' to size to the content (never narrower than the button that opened it). */
  width?: number | 'fit'
  /** Which element gets focus when it opens. Defaults to the first field or button. */
  initialFocus?: string
  className?: string
  children: ReactNode
}

/**
 * Widest a fitted dropdown gets. Lists size to their longest option (at least as wide as the
 * button or cell they open from), so short values like U12 get a narrow list and long names still fit.
 */
const FIT_MAX = 360

/** A small panel under a button. Closes on Escape or a click outside. */
export function Popover({ anchor, onClose, label, width = 280, initialFocus, className, children }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ top: 0, left: 0 })

  useLayoutEffect(() => {
    const r = anchor.getBoundingClientRect()
    const h = ref.current?.offsetHeight ?? 0
    const w = ref.current?.offsetWidth ?? (typeof width === 'number' ? width : 0)
    // Open upwards when there isn't room below.
    const top = r.bottom + 4 + h > window.innerHeight - 8 && r.top - 4 - h > 8 ? r.top - 4 - h : r.bottom + 4
    setPos({ top, left: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) })
  }, [anchor, width])

  useEffect(() => {
    const el = ref.current
    ;((initialFocus && el?.querySelector<HTMLElement>(initialFocus)) || el?.querySelector<HTMLElement>('input, button, select'))?.focus()
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node) && !anchor.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
        anchor.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [anchor, onClose, initialFocus])

  return createPortal(
    <div ref={ref} role="dialog" aria-label={label} className={`filter-popover ${className ?? ''}`} style={{ ...pos, ...(width === 'fit' ? { width: 'max-content', minWidth: anchor.offsetWidth, maxWidth: FIT_MAX } : { width }) }}>
      {children}
    </div>,
    // Inside an open dialog the popover must live in the dialog too, or it would sit behind it.
    anchor.closest('dialog') ?? document.body,
  )
}
