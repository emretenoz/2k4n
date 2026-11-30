// Small Turkish grammar helpers for UI copy built around player names.

const BACK = { a: 'ı', ı: 'ı', o: 'u', u: 'u', e: 'i', i: 'i', ö: 'ü', ü: 'ü' }
const VOWELS = 'aıoueiöü'

// How a trailing number is read aloud: [last vowel of the word, ends in a vowel?]
const DIGIT = {
  1: ['i', false], // bir
  2: ['i', true], // iki
  3: ['ü', false], // üç
  4: ['ö', false], // dört
  5: ['e', false], // beş
  6: ['ı', true], // altı
  7: ['i', true], // yedi
  8: ['i', false], // sekiz
  9: ['u', false], // dokuz
}
const TENS = {
  1: ['o', false], // on
  2: ['i', true], // yirmi
  3: ['u', false], // otuz
  4: ['ı', false], // kırk
  5: ['i', true], // elli
  6: ['ı', false], // altmış
  7: ['i', false], // yetmiş
  8: ['e', false], // seksen
  9: ['a', false], // doksan
}

function spokenEnding(name) {
  const digits = name.match(/\d+$/)?.[0]
  if (digits) {
    const n = digits.replace(/^0+(?=\d)/, '')
    if (n === '0') return ['ı', false] // sıfır
    const last = n.at(-1)
    if (last !== '0') return DIGIT[last]
    const tens = n.at(-2)
    if (n.length >= 2 && tens !== '0') return TENS[tens]
    if (n.length >= 4 && n.endsWith('000')) return ['i', false] // bin
    return ['ü', false] // yüz
  }
  const lower = name.toLocaleLowerCase('tr-TR')
  let vowel = null
  for (const ch of lower) if (VOWELS.includes(ch)) vowel = ch
  return [vowel ?? 'i', VOWELS.includes(lower.at(-1))]
}

/** Accusative with apostrophe for a proper name: Ali → Ali'yi, Can → Can'ı, Oyuncu 3 → Oyuncu 3'ü. */
export function accusative(name) {
  const clean = String(name ?? '').trim()
  if (!clean) return clean
  const [vowel, endsInVowel] = spokenEnding(clean)
  return `${clean}'${endsInVowel ? 'y' : ''}${BACK[vowel]}`
}
