import { PROFANITY_ROOTS, ALLOW, DOTTED_ROOTS, WHOLE_WORDS } from './profanity-words.js'

const LEET = { '@': 'a', '4': 'a', '1': 'i', '!': 'i', '0': 'o', '3': 'e', '5': 's', '$': 's', '7': 't' }
const FOLD = { 'ş': 's', 'ç': 'c', 'ğ': 'g', 'ö': 'o', 'ü': 'u', 'ı': 'i' }

export function normalizeForFilter(s) {
  const lower = String(s ?? '').toLocaleLowerCase('tr-TR')
  let out = ''
  for (const ch of lower) out += LEET[ch] ?? ch
  return out.replace(/(\p{L})\1+/gu, '$1')
}

// Yalnızca eşleştirme için: Türkçe harfleri ASCII karşılığına indirger (amcik == amcık).
export function foldForMatch(s) {
  let out = ''
  for (const ch of normalizeForFilter(s)) out += FOLD[ch] ?? ch
  return out
}

const ROOTS = PROFANITY_ROOTS.map(foldForMatch)
const ALLOWED = ALLOW.map(foldForMatch)

const DOTTED = DOTTED_ROOTS.map(normalizeForFilter)
const WHOLE = new Set(WHOLE_WORDS.map(normalizeForFilter))

const splitWords = (s) => s.split(/[^\p{L}]+/u).filter(Boolean)

export function containsProfanity(s) {
  const folded = splitWords(foldForMatch(s))
  if (folded.some((w) => !ALLOWED.some((a) => w.startsWith(a)) && ROOTS.some((r) => w.startsWith(r)))) return true
  // İkinci geçiş: katlanmamış metin (noktalı/noktasız i ayrımı korunur).
  return splitWords(normalizeForFilter(s)).some((w) => WHOLE.has(w) || DOTTED.some((r) => w.startsWith(r)))
}
