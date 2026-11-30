import { useEffect, useRef, useState } from 'react'
import { QUESTIONS, QUESTION_IDS } from '@game/questions.js'
import { Avatar } from '../art/Avatar.jsx'
import { Confetti } from '../art/Confetti.jsx'
import { Flag } from '../art/Icons.jsx'
import { Mascot } from '../art/Mascot.jsx'
import { Button } from '../ui/Button.jsx'
import { Card } from '../ui/Card.jsx'
import { useReducedMotion } from '../ui/motion.js'
import { canStart } from '../net/lobbyRules.js'
import { useModeration } from './Moderation.jsx'
import { RoundPlayers } from './RoundPlayers.jsx'

const STEP_MS = 800
const LEAD_MS = 350

const byQuestionOrder = (a, b) => QUESTION_IDS.indexOf(a.questionId) - QUESTION_IDS.indexOf(b.questionId)

function Part({ part, index, target, canReport, onReport }) {
  const q = QUESTIONS[part.questionId]
  return (
    <li className="part-slot" style={{ '--i': index }}>
      <article className={`part ${part.fallback ? 'is-spare' : ''}`}>
        <span className="part-q">{q?.label ?? part.questionId}</span>
        <p className="part-text">{part.text}</p>
        <div className="part-by">
          <Avatar id={part.avatar} size={36} />
          <span className="part-name">{part.name}</span>
          {part.fallback && <span className="part-spare">🎲 yedek</span>}
          {canReport && (
            <Button
              variant="ghost"
              size="sm"
              className="part-report"
              onClick={() => onReport(target, part.questionId, part.text)}
              aria-label={`${part.name} adlı oyuncunun “${part.text}” cevabını raporla`}
            >
              <Flag size={16} /> Raporla
            </Button>
          )}
        </div>
      </article>
    </li>
  )
}

function EmptySlot({ questionId }) {
  return (
    <li className="part-slot" aria-hidden="true">
      <div className="part part-empty">
        <span className="part-q">{QUESTIONS[questionId]?.label}</span>
        <span className="part-wait">?</span>
      </div>
    </li>
  )
}

function HostActions({ view, actions, mod }) {
  const [busy, setBusy] = useState(null) // 'start' | 'lobby'
  const tooFew = !canStart(view.players)
  const go = (which, fn) => async () => {
    setBusy(which)
    const res = await mod.run(fn())
    if (!res?.ok) setBusy(null)
  }
  return (
    <div className="reveal-actions">
      <Button
        size="lg"
        className="reveal-next"
        data-testid="new-round"
        busy={busy === 'start'}
        disabled={tooFew || busy === 'lobby'}
        aria-describedby={tooFew ? 'reveal-few' : undefined}
        onClick={go('start', actions.start)}
      >
        Yeni tur
      </Button>
      <Button
        variant="ghost"
        className="reveal-lobby"
        data-testid="to-lobby"
        busy={busy === 'lobby'}
        disabled={busy === 'start'}
        onClick={go('lobby', actions.toLobby)}
      >
        Lobiye dön
      </Button>
      {tooFew && (
        <p id="reveal-few" className="control-hint reveal-few">
          En az 2 oyuncu gerekli
        </p>
      )}
    </div>
  )
}

/**
 * The sentence, part by part. `animate` is false when this client never saw the round being
 * written (joined or reloaded mid-reveal): then everything shows at once, with no replay.
 */
export function Reveal({ view, actions, animate }) {
  const mod = useModeration()
  const reduced = useReducedMotion()
  const round = view.round
  const parts = [...(round.parts ?? [])].sort(byQuestionOrder)
  const n = parts.length
  const play = animate && !reduced
  const [shown, setShown] = useState(play ? 0 : n)
  const doneRef = useRef(null)

  useEffect(() => {
    if (!play) {
      setShown(n)
      return undefined
    }
    const timers = []
    for (let i = 1; i <= n; i++) timers.push(setTimeout(() => setShown((s) => Math.max(s, i)), LEAD_MS + (i - 1) * STEP_MS))
    return () => timers.forEach(clearTimeout)
  }, [play, n])

  const done = shown >= n
  // Phones: bring the finished sentence into view once, if it landed below the fold.
  useEffect(() => {
    if (done && play) doneRef.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
  }, [done, play])

  const me = view.me
  const isHost = !!me?.isHost

  return (
    <main className="screen round-screen reveal-screen">
      <header className={`round-top ${isHost ? 'has-inbox' : ''}`}>
        <p className="logo logo-sm" aria-hidden="true">
          2k4n
        </p>
        <span className="round-chip">Tur {round.number}</span>
      </header>

      <div className="reveal">
        <h1 className="sr-only">Tur {round.number} cümlesi</h1>
        <ol className={`parts ${play ? 'is-playing' : ''}`}>
          {parts.map((part, i) => {
            if (i >= shown) return <EmptySlot key={part.questionId} questionId={part.questionId} />
            const target = view.players.find((p) => p.id === part.playerId)
            const canReport = !part.fallback && !!target && target.id !== me?.id && !target.isHost
            return (
              <Part
                key={part.questionId}
                part={part}
                index={i}
                target={target}
                canReport={canReport}
                onReport={mod.report}
              />
            )
          })}
        </ol>

        <div ref={doneRef} className="reveal-end" aria-live="polite">
          {done && round.sentence && (
            <Card className={`sentence-card ${play ? 'is-landing' : ''}`}>
              <p className="sentence" data-testid="sentence">
                {round.sentence}
              </p>
            </Card>
          )}
          {done && play && <Confetti />}
        </div>

        {done && (
          <div className="reveal-next-wrap">
            {isHost ? (
              <HostActions view={view} actions={actions} mod={mod} />
            ) : (
              <p className="reveal-wait">
                <Mascot mood="wait" size={64} className="is-bouncing" />
                <span>Oda sahibi yeni turu başlatacak</span>
              </p>
            )}
          </div>
        )}

        <RoundPlayers view={view} mod={mod} />
      </div>
    </main>
  )
}

export default Reveal
