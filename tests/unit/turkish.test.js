import { describe, it, expect } from 'vitest'
import { accusative } from '../../client/net/turkish.js'

describe('accusative', () => {
  it('unlu uyumu ve kaynastirma', () => {
    expect(accusative('Ali')).toBe("Ali'yi")
    expect(accusative('Ece')).toBe("Ece'yi")
    expect(accusative('Can')).toBe("Can'ı")
    expect(accusative('Burak')).toBe("Burak'ı")
    expect(accusative('Mert')).toBe("Mert'i")
    expect(accusative('Okul')).toBe("Okul'u")
    expect(accusative('Gül')).toBe("Gül'ü")
    expect(accusative('Uçan Patates')).toBe("Uçan Patates'i")
    expect(accusative('Su')).toBe("Su'yu")
  })
  it('buyuk harf ve Turkce I', () => {
    expect(accusative('İPEK')).toBe("İPEK'i")
    expect(accusative('ILGAZ')).toBe("ILGAZ'ı")
  })
  it('sondaki sayi okunusuna gore', () => {
    expect(accusative('Oyuncu 3')).toBe("Oyuncu 3'ü")
    expect(accusative('Kedi 2')).toBe("Kedi 2'yi")
    expect(accusative('Kedi 6')).toBe("Kedi 6'yı")
    expect(accusative('Kedi 10')).toBe("Kedi 10'u")
    expect(accusative('Kedi 40')).toBe("Kedi 40'ı")
    expect(accusative('Kedi 100')).toBe("Kedi 100'ü")
    expect(accusative('Kedi 0')).toBe("Kedi 0'ı")
  })
  it('unlusuz ad', () => {
    expect(accusative('Xyz')).toBe("Xyz'i")
  })
})
