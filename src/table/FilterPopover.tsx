import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import type { Column } from './columns'
import type { FilterValue } from './model'

export interface FilterOption {
  value: string
  label: string
  count: number
}

interface Props {
  column: Column
  columnLabel: string
  anchor: HTMLElement
  value: FilterValue | undefined
  options: FilterOption[]
  onChange: (f: FilterValue | undefined) => void
  onClose: () => void
}

const WIDTH = 280

/** The small panel that opens under a column header to filter that column. */
export function FilterPopover({ column, columnLabel, anchor, value, options, onChange, onClose }: Props) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const [search, setSearch] = useState('')

  useLayoutEffect(() => {
    const r = anchor.getBoundingClientRect()
    setPos({ top: r.bottom + 4, left: Math.max(8, Math.min(r.left, window.innerWidth - WIDTH - 8)) })
  }, [anchor])

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('input, button')?.focus()
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node) && !anchor.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
        anchor.focus()
      }
    }
    const onScroll = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
    }
  }, [anchor, onClose])

  let body: React.ReactNode = null
  if (column.type === 'set') {
    const selected = value?.kind === 'set' ? value.values : []
    const visible = options.filter((o) => o.label.toLocaleLowerCase().includes(search.toLocaleLowerCase()))
    const toggle = (v: string) => {
      const next = selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v]
      onChange(next.length ? { kind: 'set', values: next } : undefined)
    }
    body = (
      <>
        {options.length > 7 && (
          <input
            className="fp-input"
            type="search"
            placeholder={t('table.filter.search')}
            aria-label={t('table.filter.search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        )}
        <ul className="fp-options">
          {visible.map((o) => (
            <li key={o.value}>
              <label>
                <input type="checkbox" checked={selected.includes(o.value)} onChange={() => toggle(o.value)} />
                <span className="fp-label">{o.label}</span>
                <span className="fp-count">{o.count}</span>
              </label>
            </li>
          ))}
        </ul>
        <div className="fp-actions">
          <button className="link-btn" onClick={() => onChange({ kind: 'set', values: options.map((o) => o.value) })}>
            {t('table.filter.selectAll')}
          </button>
          <button className="link-btn" onClick={() => onChange(undefined)}>{t('table.filter.clear')}</button>
        </div>
      </>
    )
  } else if (column.type === 'number') {
    const v = value?.kind === 'range' ? value : { kind: 'range' as const }
    const set = (key: 'min' | 'max', raw: string) => {
      const n = raw === '' ? undefined : Number(raw)
      const next = { ...v, [key]: Number.isFinite(n) ? n : undefined }
      onChange(next.min === undefined && next.max === undefined ? undefined : next)
    }
    body = (
      <div className="fp-range">
        <label>{t('table.filter.min')}<input className="fp-input" type="number" value={v.min ?? ''} onChange={(e) => set('min', e.target.value)} /></label>
        <label>{t('table.filter.max')}<input className="fp-input" type="number" value={v.max ?? ''} onChange={(e) => set('max', e.target.value)} /></label>
      </div>
    )
  } else if (column.type === 'date') {
    const v = value?.kind === 'dateRange' ? value : { kind: 'dateRange' as const }
    const set = (key: 'from' | 'to', raw: string) => {
      const next = { ...v, [key]: raw || undefined }
      onChange(!next.from && !next.to ? undefined : next)
    }
    body = (
      <div className="fp-range">
        <label>{t('table.filter.from')}<input className="fp-input" type="date" value={v.from ?? ''} onChange={(e) => set('from', e.target.value)} /></label>
        <label>{t('table.filter.to')}<input className="fp-input" type="date" value={v.to ?? ''} onChange={(e) => set('to', e.target.value)} /></label>
      </div>
    )
  } else {
    const text = value?.kind === 'text' ? value.text : ''
    body = (
      <label className="fp-text">
        {t('table.filter.contains')}
        <input
          className="fp-input"
          type="search"
          value={text}
          onChange={(e) => onChange(e.target.value ? { kind: 'text', text: e.target.value } : undefined)}
        />
      </label>
    )
  }

  return createPortal(
    <div ref={ref} className="filter-popover" role="dialog" aria-label={t('table.filterColumn', { column: columnLabel })} style={{ top: pos.top, left: pos.left, width: WIDTH }}>
      <div className="fp-title">{columnLabel}</div>
      {body}
      <div className="fp-footer">
        <button className="btn" onClick={onClose}>{t('table.filter.done')}</button>
      </div>
    </div>,
    document.body,
  )
}
