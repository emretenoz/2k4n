import { QUESTION_IDS } from './questions.js'

export function capitalizeTr(s) {
  if (!s) return ''
  const first = String.fromCodePoint(s.codePointAt(0))
  return first.toLocaleUpperCase('tr-TR') + s.slice(first.length)
}

export function buildSentence(parts) {
  const byId = new Map(parts.map((p) => [p.questionId, p.text]))
  const pieces = QUESTION_IDS.filter((id) => byId.has(id))
    .map((id) => String(byId.get(id)).trim().replace(/[.!?]+$/u, '').trim())
    .filter((t) => t.length > 0)
  return capitalizeTr(pieces.join(', ')) + '.'
}
