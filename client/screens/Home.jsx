import { useId, useState } from 'react'
import { validateName } from '@game/text.js'
import { QUESTION_IDS, QUESTIONS } from '@game/questions.js'
import { Avatar, AVATAR_COUNT, AVATAR_NAMES } from '../art/Avatar.jsx'
import { Mascot } from '../art/Mascot.jsx'
import { Button } from '../ui/Button.jsx'
import { Card } from '../ui/Card.jsx'
import { errorText } from '../net/messages.js'

const NAME_CHARS = /^[\p{L}\p{N} ]*$/u

function nameProblem(raw) {
  const res = validateName(raw)
  if (res.ok) return null
  if (res.error === 'PROFANITY') return errorText('PROFANITY')
  if (!NAME_CHARS.test(raw)) return 'Adda sadece harf, rakam ve boşluk olabilir.'
  return errorText('BAD_NAME')
}

export function Home({ actions }) {
  const uid = useId()
  const [name, setName] = useState('')
  const [nameTouched, setNameTouched] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const [avatar, setAvatar] = useState(() => Math.floor(Math.random() * AVATAR_COUNT))
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(null) // 'create' | 'join' | null
  const [error, setError] = useState('')

  const problem = name.trim() === '' ? 'Önce bir takma ad yaz.' : nameProblem(name)
  // Typing shows problems live; an empty field only complains after a button press.
  const showNameProblem = problem && ((nameTouched && name.trim() !== '') || attempted)

  const checkName = () => {
    if (!problem) return validateName(name).value
    setAttempted(true)
    document.getElementById(`${uid}-name`)?.focus()
    return null
  }

  const onCreate = async () => {
    setError('')
    const clean = checkName()
    if (!clean) return
    setBusy('create')
    const res = await actions.create(clean, avatar)
    setBusy(null)
    if (!res.ok) setError(errorText(res.error))
  }

  const onJoin = async (e) => {
    e.preventDefault()
    setError('')
    const clean = checkName()
    if (!clean) return
    if (!/^\d{8}$/.test(code)) {
      setError('Kod 8 haneli olmalı.')
      document.getElementById(`${uid}-code`)?.focus()
      return
    }
    setBusy('join')
    const res = await actions.join(code, clean, avatar)
    setBusy(null)
    if (!res.ok) setError(errorText(res.error))
  }

  return (
    <main className="screen home">
      <header className="hero">
        <div className="hero-mascot">
          <Mascot mood="happy" size={200} />
        </div>
        <div className="hero-words">
          <h1 className="logo">
            2k4n<span className="sr-only">: Kim, kiminle, nerede, ne zaman, nasıl, ne yapıyor?</span>
          </h1>
          <p className="tagline">Kim, kiminle, nerede…?</p>
        </div>
        <ul className="q-chips" aria-hidden="true">
          {QUESTION_IDS.map((q, i) => (
            <li key={q} className={`q-chip q-chip-${i}`}>
              {QUESTIONS[q].label}
            </li>
          ))}
        </ul>
      </header>

      <Card className="home-card">
        <div className="field">
          <label className="field-label" htmlFor={`${uid}-name`}>
            Takma adın
          </label>
          <input
            id={`${uid}-name`}
            className={`input ${showNameProblem ? 'is-invalid' : ''}`}
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setNameTouched(true)
              if (error) setError('')
            }}
            maxLength={16}
            autoComplete="off"
            autoCapitalize="words"
            spellCheck={false}
            placeholder="ör. Uçan Patates"
            aria-invalid={showNameProblem ? true : undefined}
            aria-describedby={`${uid}-name-msg`}
          />
          <p id={`${uid}-name-msg`} className={`field-msg ${showNameProblem ? 'is-error' : ''}`} aria-live="polite">
            {showNameProblem ? problem : '2-16 harf, herkes bu adı görecek.'}
          </p>
        </div>

        <fieldset className="field avatar-field">
          <legend className="field-label">Karakterini seç</legend>
          <div className="avatar-grid">
            {Array.from({ length: AVATAR_COUNT }, (_, i) => (
              <label key={i} className="avatar-option">
                <input
                  type="radio"
                  name={`${uid}-avatar`}
                  value={i}
                  checked={avatar === i}
                  onChange={() => setAvatar(i)}
                  className="sr-only"
                />
                <span className="avatar-tile">
                  <Avatar id={i} size={52} />
                </span>
                <span className="sr-only">{AVATAR_NAMES[i]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="home-actions">
          <Button variant="primary" size="lg" className="btn-block" busy={busy === 'create'} disabled={busy !== null} onClick={onCreate}>
            Lobi aç
          </Button>

          <div className="or" aria-hidden="true">
            <span>ya da</span>
          </div>

          <form className="join-row" onSubmit={onJoin} noValidate>
            <label className="sr-only" htmlFor={`${uid}-code`}>
              Lobi kodu
            </label>
            <input
              id={`${uid}-code`}
              className="input input-code"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, '').slice(0, 8))
                if (error) setError('')
              }}
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={8}
              autoComplete="off"
              placeholder="8 haneli kod"
            />
            <Button type="submit" variant="secondary" size="lg" busy={busy === 'join'} disabled={busy !== null}>
              Koda katıl
            </Button>
          </form>
        </div>

        <p className={`form-error ${error ? 'is-shown' : ''}`} role="alert" aria-live="assertive">
          {error}
        </p>
      </Card>
    </main>
  )
}

export default Home
