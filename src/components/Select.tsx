import { useCallback, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icon'
import { Popover } from './Popover'

export interface SelectOption {
  value: string
  label: ReactNode
  /** Plain text for type-to-find when the label isn't a string. */
  text?: string
}

interface ListProps {
  options: SelectOption[]
  value: string
  onPick: (value: string) => void
  /** Letters already typed before the list opened, so typing can carry on, e.g. "1" then "2" for U12. */
  query?: string
}

/** Lower-case text to match typing against, plus a digits-only form so "12" finds "U12". */
const matchTexts = (o: SelectOption) => {
  const s = (o.text ?? String(o.label)).toLowerCase()
  return [s, s.replace(/^[^\d]+(?=\d)/, '')]
}

/** Finds the option that starts with what was typed, looking from `from` onwards. */
export function findTyped(options: SelectOption[], typed: string, from = 0): number | undefined {
  const q = typed.toLowerCase()
  return [...options.keys()].map((n) => (from + n) % options.length).find((n) => matchTexts(options[n]).some((s) => s.startsWith(q)))
}

/** The list inside a dropdown: arrow keys move, Enter picks, typing jumps to the first match. */
export function OptionList({ options, value, onPick, query }: ListProps) {
  // Quick typing builds up a search ("u", "u1", "u12"); a pause starts a new one.
  const typed = useRef({ text: query ?? '', at: query ? Date.now() : 0 })
  const onKeyDown = (e: React.KeyboardEvent<HTMLUListElement>) => {
    const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button')]
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const go = (n: number) => {
      e.preventDefault()
      buttons[Math.max(0, Math.min(buttons.length - 1, n))]?.focus()
    }
    switch (e.key) {
      case 'ArrowDown': return go(i + 1)
      case 'ArrowUp': return go(i - 1)
      case 'Home': return go(0)
      case 'End': return go(buttons.length - 1)
      case 'Tab': e.preventDefault(); return
    }
    if (e.key.length === 1 && /\S/.test(e.key)) {
      const now = Date.now()
      const fresh = now - typed.current.at > 900
      typed.current = { text: (fresh ? '' : typed.current.text) + e.key, at: now }
      // A new single letter moves on to the next match; a longer search stays on the first one.
      const one = typed.current.text.length === 1
      const next = findTyped(options, typed.current.text, one ? i + 1 : 0)
      if (next !== undefined) go(next)
      else e.preventDefault()
    }
  }
  return (
    <ul className="option-list" role="listbox" onKeyDown={onKeyDown}>
      {options.map((o) => (
        <li key={o.value} role="presentation">
          <button
            type="button"
            role="option"
            aria-selected={o.value === value}
            onClick={() => onPick(o.value)}
          >
            <span className="ol-label">{o.label}</span>
            {o.value === value && <Icon name="check" size={16} />}
          </button>
        </li>
      ))}
    </ul>
  )
}

interface Props {
  value: string
  options: SelectOption[]
  onChange: (value: string) => void
  /** Read out by screen readers, e.g. "Group rows by". */
  label: string
  /** Shown before the chosen value, e.g. "Set". */
  prefix?: ReactNode
  className?: string
  width?: number
}

/** A dropdown that looks like the rest of the app: a button that opens a short list. */
export function Select({ value, options, onChange, label, prefix, className, width = 240 }: Props) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const close = useCallback(() => setAnchor(null), [])
  const current = options.find((o) => o.value === value)
  return (
    <>
      <button
        type="button"
        className={`btn select-btn ${className ?? ''}`}
        aria-haspopup="listbox"
        aria-expanded={!!anchor}
        aria-label={`${label}: ${current?.text ?? (typeof current?.label === 'string' ? current.label : '')}`}
        onClick={(e) => {
          const a = e.currentTarget
          setAnchor((x) => (x ? null : a))
        }}
      >
        {prefix && <span className="select-prefix">{prefix}</span>}
        <span className="select-value">{current?.label}</span>
        <Icon name="chevron" size={16} />
      </button>
      {anchor && (
        <Popover anchor={anchor} onClose={close} label={label} width={Math.max(width, anchor.offsetWidth)} initialFocus="[aria-selected='true']" className="select-pop">
          <OptionList
            options={options}
            value={value}
            onPick={(v) => {
              onChange(v)
              close()
              anchor.focus()
            }}
          />
        </Popover>
      )}
    </>
  )
}
