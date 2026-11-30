import { describe, it, expect } from 'vitest'
import { canStart } from '../../client/net/lobbyRules.js'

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
