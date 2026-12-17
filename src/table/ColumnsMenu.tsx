import { useTranslation } from 'react-i18next'
import { Popover } from '../components/Popover'
import { Icon } from '../components/Icon'
import type { Column } from './columns'
import { DEFAULT_LAYOUT, moveColumn, orderedMovable, toggleColumn, type Layout } from './layout'

interface Props {
  anchor: HTMLElement
  base: Column[]
  layout: Layout
  onChange: (l: Layout) => void
  onClose: () => void
}

/** Show, hide and reorder the table's columns. */
export function ColumnsMenu({ anchor, base, layout, onChange, onClose }: Props) {
  const { t } = useTranslation()
  const name = (c: Column) => t(`columnTitles.${c.id}`, { defaultValue: t(`columns.${c.id}`) })
  const frozen = base.filter((c) => c.frozen)
  const movable = orderedMovable(base, layout)
  return (
    <Popover anchor={anchor} onClose={onClose} label={t('layout.columns')} width={300}>
      <div className="fp-title">{t('layout.columnsTitle')}</div>
      <ul className="fp-options col-list">
        {frozen.map((c) => (
          <li key={c.id}>
            <label className="disabled">
              <input type="checkbox" checked disabled />
              <span className="fp-label">{name(c)}</span>
              <span className="fp-count">{t('layout.alwaysShown')}</span>
            </label>
          </li>
        ))}
        {movable.map((c, i) => (
          <li key={c.id}>
            <label>
              <input type="checkbox" checked={!layout.hidden.includes(c.id)} onChange={() => onChange(toggleColumn(layout, c.id))} />
              <span className="fp-label">{name(c)}</span>
            </label>
            <button
              className="icon-btn"
              aria-label={t('layout.moveUp', { column: name(c) })}
              disabled={i === 0}
              onClick={() => onChange(moveColumn(base, layout, c.id, -1))}
            >
              <Icon name="arrowUp" size={14} />
            </button>
            <button
              className="icon-btn"
              aria-label={t('layout.moveDown', { column: name(c) })}
              disabled={i === movable.length - 1}
              onClick={() => onChange(moveColumn(base, layout, c.id, 1))}
            >
              <Icon name="arrowDown" size={14} />
            </button>
          </li>
        ))}
      </ul>
      <div className="fp-footer">
        <button className="link-btn" onClick={() => onChange({ ...layout, order: DEFAULT_LAYOUT.order, hidden: DEFAULT_LAYOUT.hidden })}>
          {t('layout.resetColumns')}
        </button>
      </div>
    </Popover>
  )
}
