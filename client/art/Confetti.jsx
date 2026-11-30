import { useEffect, useMemo, useState } from 'react'

// One celebratory burst of paper confetti: plain DOM pieces animated by CSS (see `.confetti` in
// styles.css). Each piece gets its own drift, spin, delay and duration through CSS variables.
const COLORS = ['#FFD23F', '#FFF8E7', '#A98BF5', '#FF7A93', '#4B1FA8', '#FFFFFF']
const SHAPES = ['rect', 'circle', 'tri', 'strip']
const COUNT = 42
const LIFETIME_MS = 4200

function pieces() {
  const r = Math.random
  return Array.from({ length: COUNT }, (_, i) => ({
    id: i,
    shape: SHAPES[i % SHAPES.length],
    color: COLORS[Math.floor(r() * COLORS.length)],
    left: `${(r() * 100).toFixed(1)}%`,
    size: `${Math.round(10 + r() * 10)}px`,
    drift: `${Math.round((r() - 0.5) * 220)}px`,
    spin: `${Math.round(360 + r() * 720) * (r() < 0.5 ? -1 : 1)}deg`,
    delay: `${Math.round(r() * 700)}ms`,
    dur: `${Math.round(2200 + r() * 1400)}ms`,
  }))
}

export function Confetti() {
  const items = useMemo(pieces, [])
  const [alive, setAlive] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setAlive(false), LIFETIME_MS)
    return () => clearTimeout(t)
  }, [])
  if (!alive) return null
  return (
    <div className="confetti" aria-hidden="true">
      {items.map((p) => (
        <i
          key={p.id}
          className={`confetti-piece is-${p.shape}`}
          style={{
            left: p.left,
            '--c': p.color,
            '--s': p.size,
            '--drift': p.drift,
            '--spin': p.spin,
            '--delay': p.delay,
            '--dur': p.dur,
          }}
        />
      ))}
    </div>
  )
}

export default Confetti
