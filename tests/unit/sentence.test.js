import { describe, it, expect } from 'vitest'
import { buildSentence, capitalizeTr } from '../../server/game/sentence.js'

const base = [
  { questionId: 'neyapiyor', text: 'dans ediyor' },
  { questionId: 'kim', text: 'ali' },
  { questionId: 'kiminle', text: 'kediyle' },
  { questionId: 'nerede', text: 'mutfakta' },
  { questionId: 'nezaman', text: 'gece yarısı' },
  { questionId: 'nasil', text: 'sessizce' },
]
const partsWith = (id, text) => base.map((p) => (p.questionId === id ? { ...p, text } : p))

describe('sentence', () => {
  it('siraya dizer ve buyuk harfle baslar', () => {
    expect(buildSentence(base)).toBe('Ali, kediyle, mutfakta, gece yarısı, sessizce, dans ediyor.')
  })
  it('capitalizeTr', () => {
    expect(capitalizeTr('ışık')).toBe('Işık')
    expect(capitalizeTr('istanbul')).toBe('İstanbul')
    expect(capitalizeTr('')).toBe('')
  })
  it('cift nokta olmaz', () => {
    expect(buildSentence(partsWith('neyapiyor', 'uyuyor.'))).toBe('Ali, kediyle, mutfakta, gece yarısı, sessizce, uyuyor.')
    expect(buildSentence(partsWith('neyapiyor', ' uyuyor?!.. '))).toBe('Ali, kediyle, mutfakta, gece yarısı, sessizce, uyuyor.')
  })
})
