import { containsProfanity } from './profanity.js'

const NAME_RE = /^[\p{L}\p{N} ]+$/u

export function validateName(raw) {
  if (typeof raw !== 'string') return { ok: false, error: 'BAD_NAME' }
  const value = raw.trim().replace(/\s+/gu, ' ')
  const len = [...value].length
  if (len < 2 || len > 16 || !NAME_RE.test(value)) return { ok: false, error: 'BAD_NAME' }
  if (containsProfanity(value)) return { ok: false, error: 'PROFANITY' }
  return { ok: true, value }
}

export function nameKey(name) {
  return String(name).toLocaleLowerCase('tr-TR').replace(/\s+/gu, '')
}

export function validateAnswer(raw) {
  if (typeof raw !== 'string') return { ok: false, error: 'BAD_ANSWER' }
  const value = raw
    .replace(/[\t\n\r\v\f]/gu, ' ')
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .trim()
    .replace(/\s+/gu, ' ')
  if (value === '') return { ok: false, error: 'BAD_ANSWER' }
  if ([...value].length > 40 || value.split(' ').length > 5) return { ok: false, error: 'BAD_ANSWER' }
  if (containsProfanity(value)) return { ok: false, error: 'PROFANITY' }
  return { ok: true, value }
}
