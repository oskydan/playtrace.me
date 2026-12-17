import { useCallback, useState, type ReactNode } from 'react'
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
}

/** The list inside a dropdown: arrow keys move, Enter picks, a letter jumps to the first match. */
export function OptionList({ options, value, onPick }: ListProps) {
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
      const k = e.key.toLowerCase()
      const texts = options.map((o) => (o.text ?? String(o.label)).toLowerCase())
      const next = [...texts.keys()].map((n) => (i + 1 + n) % texts.length).find((n) => texts[n].startsWith(k))
      if (next !== undefined) go(next)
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
