import { describe, it, expect } from 'vitest'
import { canStart, roundDeadline } from '../../client/net/lobbyRules.js'

describe('roundDeadline', () => {
  const SERVER_NOW = 1_000_000
  const round = { endsAt: SERVER_NOW + 60_000, msLeft: 60_000 }

  it('cihaz saati 45 sn ileri olsa da 60 sn kalir', () => {
    const deviceNow = SERVER_NOW + 45_000
    expect(roundDeadline(round, deviceNow) - deviceNow).toBe(60_000)
  })
  it('cihaz saati geri olsa da 60 sn kalir', () => {
    const deviceNow = SERVER_NOW - 300_000
    expect(roundDeadline(round, deviceNow) - deviceNow).toBe(60_000)
  })
  it('msLeft yoksa endsAt kullanilir', () => {
    expect(roundDeadline({ endsAt: 5 }, 0)).toBe(5)
  })
})

const p = (connected) => ({ connected })

describe('canStart', () => {
  it('en az 2 bagli oyuncu gerekir', () => {
    expect(canStart([p(true)])).toBe(false)
    expect(canStart([p(true), p(true)])).toBe(true)
  })
  it('bagli olmayan oyuncu sayilmaz', () => {
    expect(canStart([p(true), p(false)])).toBe(false)
    expect(canStart([p(true), p(false), p(true)])).toBe(true)
  })
  it('bos/eksik liste', () => {
    expect(canStart([])).toBe(false)
    expect(canStart(undefined)).toBe(false)
  })
})
