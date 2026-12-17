import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Popover } from '../components/Popover'
import { Icon } from '../components/Icon'
import type { SavedView } from './layout'

interface Props {
  anchor: HTMLElement
  views: SavedView[]
  onApply: (v: SavedView) => void
  onApplyDefault: () => void
  onSave: (name: string) => void
  onDelete: (id: string) => void
  onClose: () => void
}

/** Saved views: a name for a set of filters, sorting, grouping and columns. */
export function ViewsMenu({ anchor, views, onApply, onApplyDefault, onSave, onDelete, onClose }: Props) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    onSave(name.trim())
    setName('')
  }
  return (
    <Popover anchor={anchor} onClose={onClose} label={t('layout.views')} width={300}>
      <form className="view-save" onSubmit={save}>
        <label className="fp-text">
          {t('layout.saveViewLabel')}
          <input className="fp-input" value={name} placeholder={t('layout.saveViewPlaceholder')} onChange={(e) => setName(e.target.value)} />
        </label>
        <button className="btn" type="submit" disabled={!name.trim()}>{t('layout.saveView')}</button>
      </form>
      <ul className="fp-options view-list">
        <li>
          <button className="view-item" onClick={onApplyDefault}>
            <span className="fp-label">{t('layout.defaultView')}</span>
            <span className="fp-count">{t('layout.defaultViewHint')}</span>
          </button>
        </li>
        {views.map((v) => (
          <li key={v.id}>
            <button className="view-item" onClick={() => onApply(v)}>
              <span className="fp-label">{v.name}</span>
            </button>
            <button className="icon-btn" aria-label={t('layout.deleteView', { name: v.name })} onClick={() => onDelete(v.id)}>
              <Icon name="x" size={14} />
            </button>
          </li>
        ))}
      </ul>
      {views.length === 0 && <p className="hint">{t('layout.noViews')}</p>}
    </Popover>
  )
}
