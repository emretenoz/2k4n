import { useEffect, useMemo, useState } from 'react'

/*
 * Clock skew: the server sends `endsAt` (its epoch ms) but not its own clock, so a true offset
 * cannot be measured. We trust `endsAt` against the local clock, which is right for any device
 * with network time. Only when that gives an impossible answer (more time left than the round
 * lasts, or the round ended longer ago than it lasts) do we assume the local clock is off and
 * count the full round from the moment this `endsAt` was first seen. The display is always
 * clamped to [0, roundSeconds]. The server decides when the round really ends.
 */
const SLACK_MS = 2000

function localDeadline(endsAt, totalMs) {
  const left = endsAt - Date.now()
  if (left > totalMs + SLACK_MS || left < -totalMs) return Date.now() + totalMs
  return endsAt
}

/** Milliseconds left until `endsAt`, clamped to [0, roundSeconds]. Re-renders 4× a second. */
export function useCountdown(endsAt, roundSeconds) {
  const totalMs = Math.max(1, roundSeconds) * 1000
  const deadline = useMemo(() => localDeadline(endsAt, totalMs), [endsAt, totalMs])
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    setNow(Date.now())
    if (deadline <= Date.now()) return undefined
    const id = setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (t >= deadline) clearInterval(id)
    }, 250)
    return () => clearInterval(id)
  }, [deadline])

  const msLeft = Math.min(totalMs, Math.max(0, deadline - now))
  return { msLeft, totalMs, secondsLeft: Math.ceil(msLeft / 1000), over: msLeft <= 0 }
}

/** The shrinking round bar: yellow, then coral for the last 10 seconds. */
export function Countdown({ msLeft, totalMs, secondsLeft, label }) {
  const urgent = secondsLeft <= 10
  const over = msLeft <= 0
  const ratio = msLeft / totalMs
  return (
    <div className={`countdown ${urgent ? 'is-urgent' : ''} ${over ? 'is-over' : ''}`}>
      {label && <span className="countdown-label">{label}</span>}
      <div className="countdown-track" aria-hidden="true">
        <div className="countdown-fill" style={{ transform: `scaleX(${ratio})` }} />
      </div>
      <span
        className="countdown-num"
        data-testid="countdown"
        role="timer"
        aria-label={over ? 'Süre doldu' : `Kalan süre: ${secondsLeft} saniye`}
      >
        {over ? 'Bitti' : secondsLeft}
      </span>
      {/* One polite heads-up instead of announcing every tick. */}
      <span className="sr-only" aria-live="polite">
        {over ? 'Süre doldu.' : urgent ? '10 saniye kaldı.' : ''}
      </span>
    </div>
  )
}

export default Countdown
