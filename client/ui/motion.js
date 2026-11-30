import { useEffect, useState } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

function matches() {
  try {
    return window.matchMedia?.(QUERY).matches ?? false
  } catch {
    return false
  }
}

/** True when the user asked the system for less motion. Follows live changes. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(matches)
  useEffect(() => {
    const mq = window.matchMedia?.(QUERY)
    if (!mq) return undefined
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])
  return reduced
}
