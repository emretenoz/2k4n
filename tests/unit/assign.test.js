import { describe, it, expect } from 'vitest'
import { assignQuestions } from '../../server/game/assign.js'
import { QUESTION_IDS } from '../../server/game/questions.js'

const count = (a, id) => a.filter((x) => x.playerId === id).length
const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`)

describe('assignQuestions', () => {
  it('2 oyuncu: her biri 3 soru, QUESTION_IDS sirasinda', () => {
    const a = assignQuestions(['p1', 'p2'], new Map())
    expect(a.map((x) => x.questionId)).toEqual(QUESTION_IDS)
    expect(count(a, 'p1')).toBe(3)
    expect(count(a, 'p2')).toBe(3)
  })
  it('4 oyuncu: herkes >=1, kimse >2', () => {
    const a = assignQuestions(ids(4), new Map())
    for (const id of ids(4)) {
      expect(count(a, id)).toBeGreaterThanOrEqual(1)
      expect(count(a, id)).toBeLessThanOrEqual(2)
    }
  })
  it('6 oyuncu: herkes tam 1', () => {
    const a = assignQuestions(ids(6), new Map())
    for (const id of ids(6)) expect(count(a, id)).toBe(1)
  })
  it('8 oyuncu: en cok oynayanlar disarida', () => {
    const a = assignQuestions(ids(8), new Map([['p1', 3], ['p2', 3]]))
    const set = new Set(a.map((x) => x.playerId))
    expect(set).not.toContain('p1')
    expect(set).not.toContain('p2')
    expect(set.size).toBe(6)
  })
  it('rand verilince deterministik', () => {
    const mk = () => { let s = 0.3; return () => (s = (s * 9301 + 0.49297) % 1) }
    expect(assignQuestions(ids(8), new Map(), mk())).toEqual(assignQuestions(ids(8), new Map(), mk()))
  })
  it('3 oyuncu: soru ikilileri sabit kalmaz', () => {
    const pairs = new Set()
    for (let i = 0; i < 200; i++) {
      const a = assignQuestions(ids(3), new Map())
      for (const id of ids(3)) pairs.add(a.filter((x) => x.playerId === id).map((x) => x.questionId).join('+'))
    }
    expect(pairs.size).toBeGreaterThan(3)
  })
  for (const n of [2, 3, 4, 5, 6]) {
    it(`${n} oyuncu: kimse bir onceki turdaki sorusunu tekrar almaz`, () => {
      let last = new Map()
      for (let round = 0; round < 50; round++) {
        const a = assignQuestions(ids(n), new Map(), Math.random, last)
        for (const { playerId, questionId } of a) expect(last.get(playerId)?.has(questionId) ?? false).toBe(false)
        last = new Map(ids(n).map((id) => [id, new Set(a.filter((x) => x.playerId === id).map((x) => x.questionId))]))
      }
    })
  }
  it('bos oyuncu listesi hata firlatir', () => {
    expect(() => assignQuestions([], new Map())).toThrow()
  })
})
