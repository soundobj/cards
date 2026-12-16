import Avatar from '../Avatar/Avatar'
import type { AvatarId } from '../avatars'
import './PlayerTurn.css'

export type TurnPlayer = {
  name: string
  avatar: AvatarId
  playerId?: number
}

type PlayerTurnProps = {
  players: TurnPlayer[]
  currentPlayerName: string | null
}

export function PlayerTurn({ players, currentPlayerName }: PlayerTurnProps) {
  if (!currentPlayerName || players.length === 0) return null

  return (
    <div aria-label="Player turns" className="player-turn" role="group">
      {players.map((player) => {
        const isCurrent = player.name === currentPlayerName

        return (
          <div
            aria-current={isCurrent ? 'true' : undefined}
            aria-label={isCurrent ? 'Current player turn' : 'Waiting player'}
            className={isCurrent ? 'player-turn__player player-turn__player--current' : 'player-turn__player'}
            key={`${player.name}-${player.avatar}`}
          >
            <Avatar avatarId={player.avatar} />
          </div>
        )
      })}
    </div>
  )
}

export default PlayerTurn
