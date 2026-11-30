import { PROFANITY_ROOTS, ALLOW } from './profanity-words.js'

const LEET = { '@': 'a', '4': 'a', '1': 'i', '!': 'i', '0': 'o', '3': 'e', '5': 's', '$': 's', '7': 't' }

export function normalizeForFilter(s) {
  const lower = String(s ?? '').toLocaleLowerCase('tr-TR')
  let out = ''
  for (const ch of lower) out += LEET[ch] ?? ch
  return out.replace(/(\p{L})\1+/gu, '$1')
}

const ROOTS = PROFANITY_ROOTS.map(normalizeForFilter)
const ALLOWED = ALLOW.map(normalizeForFilter)

export function containsProfanity(s) {
  const words = normalizeForFilter(s).split(/[^\p{L}]+/u).filter(Boolean)
  return words.some(
    (w) => !ALLOWED.some((a) => w.startsWith(a)) && ROOTS.some((r) => w.startsWith(r)),
  )
}
