import type { TFunction } from 'i18next'
import type { SelectOption } from '../components/Select'

/** Short codes coaches write on line-up sheets. */
export const POSITION_CODES: Record<string, string> = {
  forward: 'F',
  leftWing: 'LW',
  rightWing: 'RW',
  center: 'C',
  leftDefence: 'LD',
  rightDefence: 'RD',
  goalie: 'G',
}

/** A position in a dropdown: the short code in its own column, then the full name. */
export function positionOption(value: string, t: TFunction): SelectOption {
  const name = t(`positionLabel.${value}`)
  const code = POSITION_CODES[value]
  if (!code) return { value, label: name }
  return {
    value,
    label: (
      <span className="pos-option">
        <span className="pos-code">{code}</span>
        {name}
      </span>
    ),
    text: `${code} ${name}`,
  }
}
