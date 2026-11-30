import { describe, it, expect } from 'vitest'
import { createCodeGenerator } from '../../server/game/codes.js'

describe('createCodeGenerator', () => {
  it('8 haneli, padStart, tekrar atlanir', () => {
    const seq = [5, 5, 123]
    const gen = createCodeGenerator({ randomInt: () => seq.shift() })
    expect(gen.next()).toBe('00000005')
    expect(gen.next()).toBe('00000123')
  })
  it('varsayilan crypto.randomInt ile 8 rakam', () => {
    expect(createCodeGenerator().next()).toMatch(/^\d{8}$/)
  })
})
