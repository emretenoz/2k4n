import { useEffect, useId, useRef, useState } from 'react'
import { Mascot } from '../art/Mascot.jsx'
import { Button } from '../ui/Button.jsx'
import { Card } from '../ui/Card.jsx'
import { MAX_PLAYERS, PlayerList } from './PlayerList.jsx'
import { useModeration } from './Moderation.jsx'
import { canStart } from '../net/lobbyRules.js'

const SECONDS = [30, 60, 90]

function CodeBadge({ code }) {
  const [copied, setCopied] = useState(false)
  const digits = useRef(null)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])

  const selectCode = () => {
    const sel = window.getSelection?.()
    if (!sel || !digits.current) return
    const range = document.createRange()
    range.selectNodeContents(digits.current)
    sel.removeAllRanges()
    sel.addRange(range)
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 2000)
    } catch {
      // No clipboard (insecure context, permission): select it so the user can copy by hand.
      setCopied(false)
      selectCode()
    }
  }

  return (
    <Card className="code-card" aria-labelledby="lobby-code-label">
      <p id="lobby-code-label" className="code-label">
        Lobi kodu
      </p>
      <p ref={digits} className="code-giant code-digits" aria-hidden="true">
        <span>{code.slice(0, 4)}</span>
        <span>{code.slice(4)}</span>
      </p>
      <p className="sr-only">{code.split('').join(' ')}</p>
      <div className="code-row">
        <Button variant="secondary" size="sm" onClick={copy} className="copy-btn">
          {copied ? 'Kopyalandı!' : 'Kopyala'}
        </Button>
        <span className="code-hint">Arkadaşların bu kodla katılır.</span>
      </div>
      <span className="sr-only" aria-live="polite">
        {copied ? 'Kod kopyalandı.' : ''}
      </span>
    </Card>
  )
}

function SecondsPicker({ value, onChange, disabled }) {
  const uid = useId()
  return (
    <fieldset className="field seconds" disabled={disabled}>
      <legend className="field-label">Tur süresi</legend>
      <div className="segmented">
        {SECONDS.map((s) => (
          <label key={s} className="segment">
            <input type="radio" name={`${uid}-sec`} value={s} checked={value === s} onChange={() => onChange(s)} />
            <span className="segment-face">
              <b>{s}</b> sn
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function HostControls({ view, actions, mod }) {
  const hintId = useId()
  const [pendingSec, setPendingSec] = useState(null)
  const [starting, setStarting] = useState(false)
  // Mirrors the server: only connected players count toward the minimum.
  const tooFew = !canStart(view.players)
  const seconds = pendingSec ?? view.settings.roundSeconds

  const changeSeconds = async (s) => {
    if (s === view.settings.roundSeconds) return
    setPendingSec(s)
    await mod.run(actions.setSeconds(s))
    setPendingSec(null)
  }
  const start = async () => {
    setStarting(true)
    const res = await mod.run(actions.start())
    if (!res?.ok) setStarting(false)
  }

  return (
    <Card className="control-card">
      <SecondsPicker value={seconds} onChange={changeSeconds} />
      <Button
        size="lg"
        className="btn-block start-btn"
        onClick={start}
        busy={starting}
        disabled={tooFew}
        aria-describedby={tooFew ? hintId : undefined}
      >
        Başlat
      </Button>
      {tooFew && (
        <p id={hintId} className="control-hint">
          En az 2 oyuncu gerekli
        </p>
      )}
    </Card>
  )
}

function GuestControls({ view }) {
  return (
    <Card className="control-card guest-card">
      <Mascot mood="wait" size={92} className="is-bouncing guest-mascot" />
      <div>
        <p className="guest-title">Oda sahibi başlatınca oyun başlayacak</p>
        <p className="guest-sub">
          Tur süresi: <b>{view.settings.roundSeconds} sn</b>
        </p>
      </div>
    </Card>
  )
}

export function Lobby({ view, actions }) {
  const mod = useModeration()
  const isHost = !!view.me?.isHost
  const [leaving, setLeaving] = useState(false)

  const leave = async () => {
    setLeaving(true)
    await actions.leave()
  }
  const closeLobby = () =>
    mod.confirm({
      title: 'Lobi kapatılsın mı?',
      body: 'Herkes lobiden çıkar ve bu kod bir daha çalışmaz.',
      confirmLabel: 'Lobiyi kapat',
      onConfirm: () => actions.close(),
    })

  return (
    <main className="screen lobby-screen">
      <header className="lobby-top">
        <p className="logo logo-sm" aria-hidden="true">
          2k4n
        </p>
        <h1 className="sr-only">Lobi</h1>
      </header>
      <div className="lobby">
        <CodeBadge code={view.code} />

        <Card className="players-card" aria-labelledby="players-title">
          <div className="players-head">
            <h2 id="players-title" className="section-title">
              Oyuncular
            </h2>
            <span className="players-count" aria-label={`${view.players.length} / ${MAX_PLAYERS} oyuncu`}>
              {view.players.length}/{MAX_PLAYERS}
            </span>
          </div>
          <PlayerList view={view} onKick={mod.kick} onBan={mod.ban} onReport={(p) => mod.report(p)} showOpenSlot />
        </Card>

        <div className="lobby-controls">
          {isHost ? <HostControls view={view} actions={actions} mod={mod} /> : <GuestControls view={view} />}
          <div className="lobby-exit">
            {isHost ? (
              <Button variant="ghost" size="sm" onClick={closeLobby}>
                Lobiyi kapat
              </Button>
            ) : (
              <Button variant="ghost" size="sm" onClick={leave} busy={leaving}>
                Lobiden çık
              </Button>
            )}
          </div>
        </div>
      </div>
    </main>
  )
}

export default Lobby
