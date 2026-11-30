// TEMPORARY (Task 7): minimal in-lobby view until Task 8 builds the real Lobby screen.
import { useState } from 'react'
import { Avatar } from '../art/Avatar.jsx'
import { Button } from '../ui/Button.jsx'
import { Card } from '../ui/Card.jsx'
import { errorText } from '../net/messages.js'

export function LobbyPlaceholder({ view, actions }) {
  const [error, setError] = useState('')
  const run = async (p) => {
    setError('')
    const res = await p
    if (res && !res.ok) setError(errorText(res.error))
  }
  if (!view) {
    return (
      <main className="screen center-screen">
        <Card className="status-card">
          <p className="status-title">Lobi yükleniyor…</p>
        </Card>
      </main>
    )
  }
  const requests = view.host?.requests ?? []
  return (
    <main className="screen center-screen">
      <Card className="status-card">
        <p className="field-label">Lobi kodu</p>
        <h1 className="code-big code-digits">{view.code}</h1>
        <p className="status-hint">{view.players.length} / 10 oyuncu</p>
        <ul className="placeholder-list">
          {view.players.map((p) => (
            <li key={p.id}>
              <Avatar id={p.avatar} size={36} /> {p.name}
              {p.isHost ? ' (oda sahibi)' : ''}
            </li>
          ))}
        </ul>
        {requests.map((r) => (
          <div key={r.requestId} className="placeholder-request">
            <Avatar id={r.avatar} size={36} /> <span>{r.name}</span>
            <Button size="sm" onClick={() => run(actions.approve(r.requestId))}>
              Kabul et
            </Button>
            <Button size="sm" variant="ghost" onClick={() => run(actions.reject(r.requestId))}>
              Reddet
            </Button>
          </div>
        ))}
        <p className="form-error is-shown" role="alert">
          {error}
        </p>
        <Button variant="ghost" onClick={() => actions.leave()}>
          Lobiden çık
        </Button>
      </Card>
    </main>
  )
}

export default LobbyPlaceholder
