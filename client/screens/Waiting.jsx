import { useState } from 'react'
import { Avatar } from '../art/Avatar.jsx'
import { Mascot } from '../art/Mascot.jsx'
import { Button } from '../ui/Button.jsx'
import { Card } from '../ui/Card.jsx'

export function Waiting({ pending, actions }) {
  const [busy, setBusy] = useState(false)
  const cancel = async () => {
    setBusy(true)
    await actions.leave()
  }
  return (
    <main className="screen center-screen">
      <Card className="status-card">
        <div className="status-art">
          <Mascot mood="wait" size={170} className="is-bouncing" />
        </div>
        <h1 className="status-title" aria-live="polite">
          Oda sahibinin onayı bekleniyor…
        </h1>
        {pending && (
          <div className="whoami">
            <Avatar id={pending.avatar} size={44} />
            <div className="whoami-text">
              <span className="whoami-name">{pending.name}</span>
              <span className="whoami-code">
                Lobi <b className="code-digits">{pending.code}</b>
              </span>
            </div>
          </div>
        )}
        <p className="status-hint">Bu ekranı kapatma. Kabul edilince lobiye girersin.</p>
        <Button variant="ghost" size="md" onClick={cancel} busy={busy}>
          Vazgeç
        </Button>
      </Card>
    </main>
  )
}

export default Waiting
