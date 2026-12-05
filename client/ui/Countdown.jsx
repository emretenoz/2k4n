import { useEffect, useState } from 'react'

/*
 * Clock skew: device clocks can be minutes off, so the caller passes a deadline on this
 * device's own clock (see roundDeadline in net/lobbyRules.js: the moment the server's state
 * arrived plus the server's msLeft). The display is clamped to [0, roundSeconds].
 * The server decides when the round really ends.
 */

/** Milliseconds left until `deadline` (local clock), clamped to [0, roundSeconds]. Re-renders 4× a second. */
export function useCountdown(deadline, roundSeconds) {
  const totalMs = Math.max(1, roundSeconds) * 1000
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
