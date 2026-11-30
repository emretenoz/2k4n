import { describe, it, expect } from 'vitest'
import { validateName, nameKey, validateAnswer } from '../../server/game/text.js'
import { QUESTION_IDS, QUESTIONS } from '../../server/game/questions.js'
import { GameError, ERROR_CODES } from '../../server/game/errors.js'
import { PROFANITY_ROOTS } from '../../server/game/profanity-words.js'

describe('validateName', () => {
  it('kırpar ve iç boşlukları teke indirir', () => {
    expect(validateName('  Ali  ')).toEqual({ ok: true, value: 'Ali' })
    expect(validateName('Ali    Veli').value).toBe('Ali Veli')
  })
  it('uzunluk sınırları', () => {
    expect(validateName('A').ok).toBe(false)
    expect(validateName('Al').ok).toBe(true)
    expect(validateName('x'.repeat(16)).ok).toBe(true)
    expect(validateName('x'.repeat(17)).ok).toBe(false)
  })
  it('geçersiz karakterleri reddeder', () => {
    expect(validateName('Ali<script>').error).toBe('BAD_NAME')
    expect(validateName('').error).toBe('BAD_NAME')
    expect(validateName(undefined).error).toBe('BAD_NAME')
  })
  it('Türkçe harfleri ve rakamı kabul eder', () => {
    expect(validateName('Çağrı Şen').ok).toBe(true)
    expect(validateName('Ece2').ok).toBe(true)
  })
  it('küfürü reddeder', () => {
    expect(validateName(PROFANITY_ROOTS[0]).error).toBe('PROFANITY')
  })
})

describe('nameKey', () => {
  it('büyük-küçük harf ve boşluk duyarsız', () => {
    expect(nameKey('İrem')).toBe(nameKey('irem'))
    expect(nameKey(' Ali ')).toBe(nameKey('ali'))
    expect(nameKey('Ali Veli')).toBe(nameKey('aliveli'))
  })
})

describe('validateAnswer', () => {
  it('geçerli cevap', () => {
    expect(validateAnswer('komşunun kedisiyle')).toEqual({ ok: true, value: 'komşunun kedisiyle' })
  })
  it('kelime ve uzunluk sınırları', () => {
    expect(validateAnswer('bir iki üç dört beş').ok).toBe(true)
    expect(validateAnswer('bir iki üç dört beş altı').error).toBe('BAD_ANSWER')
    expect(validateAnswer('   ').error).toBe('BAD_ANSWER')
    expect(validateAnswer('a'.repeat(40)).ok).toBe(true)
    expect(validateAnswer('a'.repeat(41)).error).toBe('BAD_ANSWER')
    expect(validateAnswer(42).error).toBe('BAD_ANSWER')
  })
  it('kontrol karakterlerini temizler', () => {
    expect(validateAnswer('gece\u0000yarısı').value).toBe('geceyarısı')
    expect(validateAnswer('gece\nyarısı').value).toBe('gece yarısı')
  })
  it('küfürü reddeder', () => {
    expect(validateAnswer(PROFANITY_ROOTS[0]).error).toBe('PROFANITY')
  })
})

describe('questions', () => {
  it('sabit sıra', () => {
    expect(QUESTION_IDS).toEqual(['kim', 'kiminle', 'nerede', 'nezaman', 'nasil', 'neyapiyor'])
  })
  it('her soruda en az 8 yedek, hepsi cevap kurallarına uyar', () => {
    for (const id of QUESTION_IDS) {
      const q = QUESTIONS[id]
      expect(q.label).toBeTruthy()
      expect(q.hint).toBeTruthy()
      expect(q.fallbacks.length).toBeGreaterThanOrEqual(8)
      for (const f of q.fallbacks) {
        const r = validateAnswer(f)
        expect(r.ok, `${id}: ${f}`).toBe(true)
        expect(r.value).toBe(f)
      }
    }
  })
  it('etiketler', () => {
    expect(QUESTION_IDS.map((id) => QUESTIONS[id].label)).toEqual(['Kim?', 'Kiminle?', 'Nerede?', 'Ne zaman?', 'Nasıl?', 'Ne yapıyor?'])
  })
})

describe('errors', () => {
  it('GameError code taşır', () => {
    const e = new GameError('FULL', 'dolu')
    expect(e).toBeInstanceOf(Error)
    expect(e.code).toBe('FULL')
    expect(ERROR_CODES.NOT_FOUND).toBe('NOT_FOUND')
    expect(Object.isFrozen(ERROR_CODES)).toBe(true)
    expect(Object.keys(ERROR_CODES)).toHaveLength(14)
  })
})
