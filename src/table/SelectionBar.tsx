import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Player } from '../data/types'
import { Icon } from '../components/Icon'
import { columnById } from './columns'
import { optionLabel } from './labels'

/** Fields that make sense to change for many matches at once, and their choices. */
export const BULK_FIELDS = ['competition', 'homeAway', 'team', 'position'] as const
export type BulkField = (typeof BULK_FIELDS)[number]

export function bulkChoices(field: BulkField, player: Player): string[] {
  switch (field) {
    case 'competition': return ['league', 'cup', 'tournament', 'friendly']
    case 'homeAway': return ['home', 'away']
    case 'team': return player.teams.map((tm) => tm.id)
    case 'position': return ['forward', 'defence', 'goalie']
  }
}

interface Props {
  count: number
  player: Player
  onSet: (field: BulkField, value: string) => void
  onExport: () => void
  onDelete: () => void
  onClear: () => void
}

/** Shown above the table while matches are selected. */
export function SelectionBar({ count, player, onSet, onExport, onDelete, onClear }: Props) {
  const { t } = useTranslation()
  const [field, setField] = useState<BulkField>('competition')
  const choices = bulkChoices(field, player)
  const [value, setValue] = useState(choices[0])
  const current = choices.includes(value) ? value : choices[0]
  const label = (f: BulkField, v: string) => optionLabel(columnById(f)!, v, player, t)

  return (
    <div className="selection-bar" role="region" aria-label={t('select.region')}>
      <strong>{t('select.count', { count })}</strong>
      <span className="sb-group">
        <label className="select-wrap small">
          <span className="sb-word">{t('select.set')}</span>
          <select aria-label={t('select.field')} value={field} onChange={(e) => setField(e.target.value as BulkField)}>
            {BULK_FIELDS.map((f) => <option key={f} value={f}>{t(`columnTitles.${f}`)}</option>)}
          </select>
          <Icon name="chevron" size={14} />
        </label>
        <label className="select-wrap small">
          <span className="sb-word">{t('select.to')}</span>
          <select aria-label={t('select.value')} value={current} onChange={(e) => setValue(e.target.value)}>
            {choices.map((v) => <option key={v} value={v}>{label(field, v)}</option>)}
          </select>
          <Icon name="chevron" size={14} />
        </label>
        <button className="btn" onClick={() => onSet(field, current)}>{t('select.apply')}</button>
      </span>
      <button className="btn" onClick={onExport}><Icon name="download" size={16} />{t('select.export')}</button>
      <button className="btn btn-danger-outline" onClick={onDelete}><Icon name="trash" size={16} />{t('select.delete')}</button>
      <button className="link-btn sb-clear" onClick={onClear}>{t('select.clear')}</button>
    </div>
  )
}
