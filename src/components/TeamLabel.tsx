import { useTranslation } from 'react-i18next'
import type { Player } from '../data/types'

/** The team's name, with a small tag when it isn't the player's main team. */
export function TeamLabel({ player, teamId, hideMain = false }: { player: Player; teamId?: string; hideMain?: boolean }) {
  const { t } = useTranslation()
  const team = player.teams.find((tm) => tm.id === teamId)
  if (!team || (hideMain && team.kind === 'main')) return null
  return (
    <span className="team-label">
      <span>{team.name}</span>
      {team.kind !== 'main' && (
        <span className={`team-tag team-tag-${team.kind}`} title={t(`teamKind.${team.kind}`)}>
          {t(`teamKindShort.${team.kind}`)}
        </span>
      )}
    </span>
  )
}
