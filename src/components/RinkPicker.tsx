import { useTranslation } from 'react-i18next'
import type { Position } from '../data/types'

/**
 * Half an ice rink, seen from above, with the team's own goal at the bottom.
 * Sizes follow an IIHF rink (30 m wide), 10 SVG units per metre:
 * centre red line at the top, blue line 22.86 m from the end boards, goal line 4 m from the end,
 * end-zone faceoff circles (4.5 m radius) 10 m from the end and 7 m either side of the middle.
 * Players face up the ice, so a left winger stands on the left.
 */
const SPOTS: { pos: Position; short: string; x: number; y: number }[] = [
  { pos: 'forward', short: 'F', x: 150, y: 86 },
  { pos: 'leftWing', short: 'LW', x: 62, y: 138 },
  { pos: 'center', short: 'C', x: 150, y: 138 },
  { pos: 'rightWing', short: 'RW', x: 238, y: 138 },
  { pos: 'leftDefence', short: 'LD', x: 88, y: 192 },
  { pos: 'defence', short: 'D', x: 150, y: 192 },
  { pos: 'rightDefence', short: 'RD', x: 212, y: 192 },
  { pos: 'goalie', short: 'G', x: 150, y: 249 },
]

const W = 300
const H = 300
const BLUE = H - 228.6
const GOAL = H - 40

interface Props {
  value: string
  onPick: (value: string) => void
}

/** Pick a position by tapping where the player stands on the ice. */
export function RinkPicker({ value, onPick }: Props) {
  const { t } = useTranslation()
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button')]
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const go = (n: number) => {
      e.preventDefault()
      buttons[(n + buttons.length) % buttons.length]?.focus()
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') go(i + 1)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') go(i - 1)
    else if (e.key === 'Tab') e.preventDefault()
  }

  return (
    <div className="rink-picker" onKeyDown={onKeyDown} role="group" aria-label={t('rink.label')}>
      <div className="rink">
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
          {/* Boards with rounded corners (8.5 m) at the end */}
          <path className="rink-ice" d={`M0 0H${W}V${H - 85}A85 85 0 0 1 ${W - 85} ${H}H85A85 85 0 0 1 0 ${H - 85}Z`} />
          {/* Centre line and half of the centre circle */}
          <rect className="rink-red-fill" x="0" y="-3" width={W} height="6" />
          <path className="rink-blue-line" d="M105 0A45 45 0 0 0 195 0" fill="none" />
          {/* Blue line and neutral-zone faceoff dots */}
          <rect className="rink-blue-fill" x="0" y={BLUE - 1.5} width={W} height="3" />
          <circle className="rink-red-fill" cx="80" cy={BLUE - 15} r="3" />
          <circle className="rink-red-fill" cx="220" cy={BLUE - 15} r="3" />
          {/* End-zone faceoff circles with their dots */}
          {[80, 220].map((cx) => (
            <g key={cx}>
              <circle className="rink-red-line" cx={cx} cy="200" r="45" fill="none" />
              <circle className="rink-red-fill" cx={cx} cy="200" r="3" />
            </g>
          ))}
          {/* Goal line, goal crease and the net */}
          <line className="rink-red-line" x1="12" y1={GOAL} x2={W - 12} y2={GOAL} />
          <path className="rink-crease" d={`M132 ${GOAL}A18 18 0 0 1 168 ${GOAL}Z`} />
          <rect className="rink-net" x="140.85" y={GOAL} width="18.3" height="11" rx="3" />
          {/* Boards outline on top */}
          <path className="rink-boards" d={`M0 0V${H - 85}A85 85 0 0 0 85 ${H}H${W - 85}A85 85 0 0 0 ${W} ${H - 85}V0`} fill="none" />
        </svg>
        {SPOTS.map((s) => {
          const label = t(`positionLabel.${s.pos}`)
          return (
            <button
              key={s.pos}
              type="button"
              className={s.pos === 'goalie' ? 'rink-spot rink-spot-side' : 'rink-spot'}
              aria-pressed={value === s.pos}
              aria-label={label}
              title={label}
              style={{ left: `${(s.x / W) * 100}%`, top: `${(s.y / H) * 100}%` }}
              onClick={() => onPick(s.pos)}
            >
              <span className="rink-dot">{s.short}</span>
              <span className="rink-name">{label}</span>
            </button>
          )
        })}
      </div>
      <div className="rink-foot">
        <span className="hint">{t('rink.hint')}</span>
        <button type="button" className="link-btn" onClick={() => onPick('')}>{t('rink.clear')}</button>
      </div>
    </div>
  )
}
