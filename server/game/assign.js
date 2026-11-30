import { QUESTION_IDS } from './questions.js'

function shuffle(arr, rand) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function assignQuestions(playerIds, playedCounts, rand = Math.random) {
  if (!Array.isArray(playerIds) || playerIds.length === 0) {
    throw new Error('assignQuestions: en az 1 oyuncu gerekli')
  }
  let chosen = playerIds
  if (playerIds.length > QUESTION_IDS.length) {
    // eşitlikte rastgele: önce karıştır, sonra kararlı sıralama
    chosen = shuffle(playerIds, rand)
      .sort((a, b) => (playedCounts.get(a) ?? 0) - (playedCounts.get(b) ?? 0))
      .slice(0, QUESTION_IDS.length)
  }
  const order = shuffle(chosen, rand)
  return QUESTION_IDS.map((questionId, i) => ({ questionId, playerId: order[i % order.length] }))
}
