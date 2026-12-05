import { useEffect, useId, useRef, useState } from 'react'
import { QUESTIONS } from '@game/questions.js'
import { validateAnswer } from '@game/text.js'
import { Mascot } from '../art/Mascot.jsx'
import { Check, Pencil } from '../art/Icons.jsx'
import { Button } from '../ui/Button.jsx'
import { Card } from '../ui/Card.jsx'
import { Countdown, useCountdown } from '../ui/Countdown.jsx'
import { errorText } from '../net/messages.js'
import { roundDeadline } from '../net/lobbyRules.js'
import { useModeration } from './Moderation.jsx'
import { RoundPlayers } from './RoundPlayers.jsx'

const MAX_WORDS = 5
const MAX_CHARS = 40

function countWords(text) {
  const t = text.trim()
  return t ? t.split(/\s+/u).length : 0
}

function QuestionCard({ questionId, answer, timeUp, onSend, index }) {
  const q = QUESTIONS[questionId]
  const uid = useId()
  const input = useRef(null)
  const [editing, setEditing] = useState(answer === null)
  const [draft, setDraft] = useState(answer ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // A reopened answer that runs out of time still counts as sent: the server keeps it.
  const sent = answer !== null && (!editing || timeUp)
  const words = countWords(draft)
  const chars = [...draft].length
  const tooMany = words > MAX_WORDS

  // Focus the field when "Düzenle" reopens it (not on first render: that would scroll on phones).
  const reopened = useRef(false)
  useEffect(() => {
    if (editing && reopened.current) input.current?.focus()
  }, [editing])

  const submit = async (e) => {
    e.preventDefault()
    if (busy || timeUp) return
    const check = validateAnswer(draft)
    if (!check.ok) {
      setError(errorText(check.error))
      input.current?.focus()
      return
    }
    setBusy(true)
    setError('')
    const res = await onSend(questionId, check.value)
    setBusy(false)
    if (res?.ok) {
      setDraft(check.value)
      setEditing(false)
    } else {
      setError(errorText(res?.error))
    }
  }

  const edit = () => {
    reopened.current = true
    setDraft(answer ?? '')
    setError('')
    setEditing(true)
  }

  const state = sent ? 'is-sent' : timeUp ? 'is-closed' : ''
  return (
    <li className="q-item" style={{ '--i': index }}>
      <Card className={`q-card ${state}`} aria-labelledby={`${uid}-label`}>
        <div className="q-head">
          <h2 id={`${uid}-label`} className="q-label">
            {q.label}
          </h2>
          {sent && (
            <span className="q-badge">
              <Check size={18} /> Gönderildi
            </span>
          )}
        </div>

        {sent ? (
          <div className="q-sent">
            <p className="q-answer">{answer}</p>
            {!timeUp && (
              <Button variant="ghost" size="sm" onClick={edit} aria-label={`${q.label} cevabını düzenle`}>
                <Pencil size={18} /> Düzenle
              </Button>
            )}
          </div>
        ) : timeUp ? (
          <p className="q-closed">Süre doldu, buraya yedek bir cevap gelecek.</p>
        ) : (
          <form className="q-form" onSubmit={submit} noValidate>
            <label htmlFor={`${uid}-in`} className="sr-only">
              {q.label} cevabın
            </label>
            <div className="q-row">
              <input
                ref={input}
                id={`${uid}-in`}
                className={`input q-input ${error || tooMany ? 'is-invalid' : ''}`}
                data-testid={`answer-input-${questionId}`}
                value={draft}
                onChange={(e) => {
                  // maxLength counts UTF-16 units; also cap by characters, like the server.
                  setDraft([...e.target.value].slice(0, MAX_CHARS).join(''))
                  if (error) setError('')
                }}
                placeholder={q.hint}
                maxLength={MAX_CHARS}
                autoComplete="off"
                autoCapitalize="none"
                enterKeyHint="send"
                spellCheck={false}
                aria-invalid={!!error || tooMany}
                aria-describedby={`${uid}-meta ${uid}-err`}
              />
              <Button
                type="submit"
                className="q-send"
                busy={busy}
                disabled={!draft.trim() || tooMany}
                data-testid={`answer-submit-${questionId}`}
              >
                Gönder
              </Button>
            </div>
            <p id={`${uid}-meta`} className="q-meta">
              <span className={`q-words ${tooMany ? 'is-over' : ''}`}>
                {words}/{MAX_WORDS} kelime
              </span>
              <span className={`q-chars ${chars >= MAX_CHARS ? 'is-full' : ''}`}>
                {chars}/{MAX_CHARS}
              </span>
            </p>
            <p id={`${uid}-err`} className={`form-error ${error ? 'is-shown' : ''}`} role="alert">
              {error}
            </p>
          </form>
        )}
      </Card>
    </li>
  )
}

export function Writing({ view, actions }) {
  const mod = useModeration()
  const round = view.round
  const clock = useCountdown(roundDeadline(round, view.receivedAt), view.settings.roundSeconds)
  const mine = round.myQuestions ?? []
  const spectating = !!view.me?.spectating || mine.length === 0

  return (
    <main className="screen round-screen">
      <header className={`round-top ${view.me?.isHost ? 'has-inbox' : ''}`}>
        <Countdown {...clock} label={`Tur ${round.number}`} />
      </header>

      <div className="round-layout">
        <div className="round-main">
          {spectating ? (
            <Card className="status-card watch-card">
              <div className="status-art">
                <Mascot mood="wait" size={140} className="is-bouncing" />
              </div>
              <h1 className="status-title">Bu tur izliyorsun 👀</h1>
              <p className="status-hint">Cümle tur sonunda ortaya çıkacak.</p>
            </Card>
          ) : (
            <>
              <div className="round-intro">
                <h1 className="round-title">{mine.length > 1 ? 'Sorularını cevapla' : 'Sorunu cevapla'}</h1>
                <p className="round-sub">1–5 kelime yaz. Kimin ne yazdığı sonunda ortaya çıkar!</p>
              </div>
              <ol className="q-list">
                {mine.map((q, i) => (
                  <QuestionCard
                    key={q.questionId}
                    index={i}
                    questionId={q.questionId}
                    answer={q.answer}
                    timeUp={clock.over}
                    onSend={actions.answer}
                  />
                ))}
              </ol>
            </>
          )}

          <p className="round-progress" aria-live="polite">
            <span className="round-progress-dots" aria-hidden="true">
              {Array.from({ length: round.total }, (_, i) => (
                <i key={i} className={i < round.submitted ? 'is-on' : ''} />
              ))}
            </span>
            <span>
              Gönderilen: <b>{round.submitted}/{round.total}</b>
            </span>
          </p>
        </div>

        <RoundPlayers view={view} mod={mod} />
      </div>
    </main>
  )
}

export default Writing
