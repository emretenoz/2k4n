export function createLimiter({ limit, windowMs, blockMs, now = Date.now }) {
  const entries = new Map() // key -> { hits: number[], blockedUntil: number }

  const prune = (key, t) => {
    const e = entries.get(key)
    if (!e) return null
    const cutoff = t - windowMs
    let i = 0
    while (i < e.hits.length && e.hits[i] <= cutoff) i++
    if (i > 0) e.hits.splice(0, i)
    if (e.hits.length === 0 && t >= e.blockedUntil) {
      entries.delete(key)
      return null
    }
    return e
  }

  return {
    hit(key) {
      const t = now()
      let e = prune(key, t)
      if (e && t < e.blockedUntil) return false
      if (!e) {
        e = { hits: [], blockedUntil: 0 }
        entries.set(key, e)
      }
      e.hits.push(t)
      if (e.hits.length > limit) {
        e.blockedUntil = t + blockMs
        return false
      }
      return true
    },
    blocked(key) {
      const t = now()
      const e = prune(key, t)
      return !!e && t < e.blockedUntil
    },
    size() {
      return entries.size
    },
  }
}
