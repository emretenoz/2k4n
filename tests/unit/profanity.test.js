import { describe, it, expect } from 'vitest'
import { normalizeForFilter, containsProfanity } from '../../server/game/profanity.js'
import { PROFANITY_ROOTS } from '../../server/game/profanity-words.js'
import { validateAnswer } from '../../server/game/text.js'

const W = PROFANITY_ROOTS[0]
const leet = (s) => s.replace(/a/g, '@').replace(/i/g, '1').replace(/o/g, '0').replace(/e/g, '3')

describe('normalizeForFilter', () => {
  it('Türkçe küçük harfe çevirir', () => {
    expect(normalizeForFilter('İSTANBUL')).toBe('istanbul')
    expect(normalizeForFilter('IŞIK')).toBe('ışık')
  })
  it('leet karakterlerini çevirir', () => {
    expect(normalizeForFilter('s@1@m')).toBe('saiam')
  })
  it('tekrar eden harfleri teke indirir', () => {
    expect(normalizeForFilter('ooopps')).toBe('ops')
  })
})

describe('containsProfanity', () => {
  it('listedeki kelimeyi yakalar', () => {
    expect(containsProfanity(W)).toBe(true)
  })
  it('leet ve büyük harf ile gizlenmeyi yakalar', () => {
    expect(containsProfanity(leet(W).toUpperCase())).toBe(true)
  })
  it('tekrar eden harfle gizlenmeyi yakalar', () => {
    expect(containsProfanity(W + W.slice(-1).repeat(3))).toBe(true)
  })
  it('ek almış kelimeyi (kök ile başlayan) yakalar', () => {
    expect(containsProfanity('bir ' + W + 'ler daha')).toBe(true)
  })
  it('masum cümleyi geçirir', () => {
    expect(containsProfanity('sıradan bir cümle')).toBe(false)
  })
  it('yaygın masum kelimeleri geçirir', () => {
    for (const w of ['ama', 'ambulans', 'amca', 'götürmek', 'Amasya', 'sıkıntı', 'piyano', 'komşunun kedisiyle']) {
      expect(containsProfanity(w), w).toBe(false)
    }
  })
  it('validateAnswer PROFANITY döner', () => {
    expect(validateAnswer(W).error).toBe('PROFANITY')
  })
})
