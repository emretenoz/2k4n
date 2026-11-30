// TEMPORARY (Task 8): stands in for the writing/reveal screens until Task 9 builds them.
import { Button } from '../ui/Button.jsx'
import { Card } from '../ui/Card.jsx'
import { PlayerList } from './PlayerList.jsx'
import { useModeration } from './Moderation.jsx'

export function RoundPlaceholder({ view, actions }) {
  const mod = useModeration()
  const label = view.phase === 'writing' ? 'Cevaplar yazılıyor…' : 'Cümle ortaya çıktı!'
  return (
    <main className="screen center-screen">
      <Card className="status-card">
        <h1 className="status-title" role="status">
          {label}
        </h1>
        <p className="status-hint">Tur {view.round?.number ?? 1}</p>
        {view.round?.sentence && <p className="quote">{view.round.sentence}</p>}
        <PlayerList view={view} onKick={mod.kick} onBan={mod.ban} onReport={(p) => mod.report(p)} />
        {view.phase === 'reveal' && view.me?.isHost && (
          <Button onClick={() => mod.run(actions.toLobby())}>Lobiye dön</Button>
        )}
      </Card>
    </main>
  )
}

export default RoundPlaceholder
