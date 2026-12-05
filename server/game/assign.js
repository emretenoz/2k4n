import { QUESTION_IDS } from './questions.js'

function shuffle(arr, rand) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const repeats = (owner, lastQuestions) =>
  QUESTION_IDS.reduce((n, q, i) => n + (lastQuestions.get(owner[i])?.has(q) ? 1 : 0), 0)

/**
 * One player per question. Players get the questions in a random grouping (not fixed pairs), and
 * nobody gets a question they had last round when that can be avoided (`lastQuestions`:
 * playerId -> Set of questionIds from the previous round).
 */
export function assignQuestions(playerIds, playedCounts, rand = Math.random, lastQuestions = new Map()) {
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

  let best = null
  let bestScore = Infinity
  for (let attempt = 0; attempt < 20 && bestScore > 0; attempt++) {
    // Slots: each chosen player once (so everyone plays), the rest spread evenly, in random order.
    const players = shuffle(chosen, rand)
    const owner = shuffle(QUESTION_IDS.map((_, i) => players[i % players.length]), rand)
    // Swap owners between questions while that removes repeats from last round.
    let score = repeats(owner, lastQuestions)
    for (let improved = true; improved && score > 0; ) {
      improved = false
      for (let i = 0; i < owner.length && score > 0; i++) {
        for (let j = i + 1; j < owner.length; j++) {
          if (owner[i] === owner[j]) continue
          ;[owner[i], owner[j]] = [owner[j], owner[i]]
          const s = repeats(owner, lastQuestions)
          if (s < score) {
            score = s
            improved = true
            break
          }
          ;[owner[i], owner[j]] = [owner[j], owner[i]]
        }
      }
    }
    if (score < bestScore) {
      best = owner
      bestScore = score
    }
  }
  return QUESTION_IDS.map((questionId, i) => ({ questionId, playerId: best[i] }))
}
