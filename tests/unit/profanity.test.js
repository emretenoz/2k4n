import { describe, it, expect } from 'vitest'
import { normalizeForFilter, containsProfanity } from '../../server/game/profanity.js'
import { PROFANITY_ROOTS, DOTTED_ROOTS, WHOLE_WORDS } from '../../server/game/profanity-words.js'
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

const ascii = (s) => s.replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/ı/g, 'i')

describe('ASCII ile yazılmış küfür', () => {
  it('her kökün ASCII hâli ve ekli hâli yakalanır', () => {
    for (const root of PROFANITY_ROOTS) {
      expect(containsProfanity(ascii(root)), root).toBe(true)
      expect(containsProfanity(ascii(root).toUpperCase() + 'lar'), root).toBe(true)
      expect(containsProfanity('bir ' + ascii(root) + 'x ve'), root).toBe(true)
    }
  })
})

describe('yanlış pozitif listesi', () => {
  it('masum kelimeler geçer', () => {
    const ok = ['ama', 'amca', 'amcalar', 'ambulans', 'Amasya', 'sikke', 'götürmek', 'goturmek', 'gotik', 'piknik',
      'ananas', 'sıkıntı', 'sikinti', 'sıkıştı', 'sıkık', 'sıkıldım', 'göz', 'goz', 'pişmanım', 'pismanim',
      'sıcak', 'sicak', 'pusta', 'komşunun kedisiyle']
    for (const w of ok) expect(containsProfanity(w), w).toBe(false)
  })
})

describe('noktalı-i ve tam-kelime listeleri (I1)', () => {
  it('noktalı kökler ve ekli/leet/büyük hâlleri yakalanır', () => {
    for (const root of DOTTED_ROOTS) {
      expect(containsProfanity(root), root).toBe(true)
      expect(containsProfanity('bir ' + root + 'ler var'), root).toBe(true)
      expect(containsProfanity(leet(root)), root).toBe(true)
      expect(containsProfanity(root.toLocaleUpperCase('tr-TR')), root).toBe(true)
    }
  })
  it('tam kelimeler tek başına ve cümle içinde yakalanır', () => {
    for (const w of WHOLE_WORDS) {
      expect(containsProfanity(w), w).toBe(true)
      expect(containsProfanity('çok güzel ' + w), w).toBe(true)
      expect(containsProfanity(w.toLocaleUpperCase('tr-TR') + ' ya'), w).toBe(true)
    }
  })
  it('tam kelimeler başka kelimenin içinde/başında eşleşmez', () => {
    for (const w of WHOLE_WORDS) expect(containsProfanity(w + 'lak' + 'ma'), w).toBe(false)
  })
  it('noktasız ı ile yazılan masum kelimeler geçer', () => {
    const ok = ['sık sık', 'sıkık', 'sıkım', 'sıkış', 'sıkıştı', 'sıkıcı', 'sıkıldım', 'sıktı', 'SIKICI', 'öç aldı', 'sikke']
    for (const w of ok) expect(containsProfanity(w), w).toBe(false)
  })
})
