import { Card } from '../ui/Card.jsx'
import { MAX_PLAYERS, PlayerList } from './PlayerList.jsx'

/** The lobby's players during a round, so anyone can still be reported (and kicked by the host). */
export function RoundPlayers({ view, mod }) {
  return (
    <Card as="aside" className="players-card round-players" aria-labelledby="round-players-title">
      <div className="players-head">
        <h2 id="round-players-title" className="section-title">
          Oyuncular
        </h2>
        <span className="players-count" aria-label={`${view.players.length} / ${MAX_PLAYERS} oyuncu`}>
          {view.players.length}/{MAX_PLAYERS}
        </span>
      </div>
      <PlayerList view={view} onKick={mod.kick} onBan={mod.ban} onReport={(p) => mod.report(p)} />
    </Card>
  )
}

export default RoundPlayers
