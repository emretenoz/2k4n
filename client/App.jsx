import { useGame } from './net/useGame.js'
import { Backdrop } from './art/Backdrop.jsx'
import { Mascot } from './art/Mascot.jsx'
import { Card } from './ui/Card.jsx'
import { Home } from './screens/Home.jsx'
import { Waiting } from './screens/Waiting.jsx'
import { Notice } from './screens/Notice.jsx'
import { Lobby } from './screens/Lobby.jsx'
import { RoundPlaceholder } from './screens/RoundPlaceholder.jsx'
import { HostInbox } from './screens/HostInbox.jsx'
import { ModerationProvider } from './screens/Moderation.jsx'

function InLobby({ view, actions }) {
  if (!view) {
    return (
      <main className="screen center-screen">
        <Card className="status-card">
          <p className="status-title" role="status">
            Lobi yükleniyor…
          </p>
        </Card>
      </main>
    )
  }
  // Host tools sit outside the phase screens so they stay reachable while a round runs.
  return (
    <ModerationProvider view={view} actions={actions}>
      {view.me?.isHost && <HostInbox view={view} actions={actions} />}
      {view.phase === 'lobby' ? (
        <Lobby view={view} actions={actions} />
      ) : (
        <RoundPlaceholder key={view.phase} view={view} actions={actions} />
      )}
    </ModerationProvider>
  )
}

function Screen({ game }) {
  const { status, view, notice, pending, resuming, actions } = game
  if (resuming && status === 'home') {
    return (
      <main className="screen center-screen">
        <Card className="status-card">
          <div className="status-art">
            <Mascot mood="wait" size={140} className="is-bouncing" />
          </div>
          <p className="status-title" role="status">
            Lobine geri dönülüyor…
          </p>
        </Card>
      </main>
    )
  }
  switch (status) {
    case 'waiting':
      return <Waiting pending={pending} actions={actions} />
    case 'in-lobby':
      return <InLobby view={view} actions={actions} />
    case 'notice':
      return <Notice notice={notice} actions={actions} />
    default:
      return <Home actions={actions} />
  }
}

export default function App() {
  const game = useGame()
  const offline = !game.connected && (game.status === 'in-lobby' || game.status === 'waiting')
  return (
    <div className="app">
      <Backdrop />
      {offline && (
        <div className="offline-bar" role="status">
          Bağlantı koptu, yeniden bağlanıyor…
        </div>
      )}
      <Screen key={game.status} game={game} />
    </div>
  )
}
