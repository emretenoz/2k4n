import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createLimiter } from '../../server/rateLimit.js'

describe('createLimiter', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  const mk = () => createLimiter({ limit: 3, windowMs: 10_000, blockMs: 20_000, now: () => Date.now() })

  it('allows limit hits, blocks the next, unblocks after blockMs', () => {
    const l = mk()
    expect(l.hit('a')).toBe(true)
    expect(l.hit('a')).toBe(true)
    expect(l.hit('a')).toBe(true)
    expect(l.blocked('a')).toBe(false)
    expect(l.hit('a')).toBe(false)
    expect(l.blocked('a')).toBe(true)
    expect(l.hit('a')).toBe(false)
    vi.advanceTimersByTime(19_999)
    expect(l.blocked('a')).toBe(true)
    vi.advanceTimersByTime(2)
    expect(l.blocked('a')).toBe(false)
    expect(l.hit('a')).toBe(true)
  })

  it('keys are independent and window slides', () => {
    const l = mk()
    l.hit('a'); l.hit('a'); l.hit('a')
    expect(l.hit('b')).toBe(true)
    vi.advanceTimersByTime(10_001)
    const l2 = mk()
    l2.hit('x'); l2.hit('x')
    vi.advanceTimersByTime(10_001)
    expect(l2.hit('x')).toBe(true)
    expect(l2.hit('x')).toBe(true)
    expect(l2.hit('x')).toBe(true)
    expect(l2.blocked('x')).toBe(false)
  })

  it('prunes empty keys', () => {
    const l = mk()
    l.hit('a'); l.hit('b')
    expect(l.size()).toBe(2)
    vi.advanceTimersByTime(10_001)
    expect(l.blocked('a')).toBe(false)
    l.hit('b')
    expect(l.size()).toBe(1)
  })
})
