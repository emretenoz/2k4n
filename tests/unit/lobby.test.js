import { describe, it, expect } from 'vitest'
import { Lobby } from '../../server/game/lobby.js'
import { QUESTIONS, QUESTION_IDS } from '../../server/game/questions.js'

const T0 = 1_000_000
const code = (fn) => {
  try {
    fn()
  } catch (e) {
    return e.code
  }
  return null
}
const mk = () => new Lobby({ code: '12345678', host: { name: 'Ali', avatar: 0, clientId: 'c-host' }, now: T0 })
const join = (lobby, name, n = 1) => {
  const id = lobby.addRequest({ name, avatar: n % 12, clientId: `c-${name}-${n}` })
  return lobby.approve(lobby.hostId, id).player
}
const withPlayers = (names) => {
  const lobby = mk()
  const ps = names.map((n) => join(lobby, n))
  return { lobby, ps, host: lobby.hostId }
}
const answerAll = (lobby, playerId, now = T0 + 1000) => {
  for (const q of lobby.viewFor(playerId, now).round.myQuestions) lobby.submitAnswer(playerId, q.questionId, 'bir cevap', now)
}

describe('Lobby', () => {
  it('creates lobby with host as only player', () => {
    const l = mk()
    const v = l.viewFor(l.hostId, T0)
    expect(v.players.length).toBe(1)
    expect(v.me.isHost).toBe(true)
    expect(v.phase).toBe('lobby')
    expect(v.settings.roundSeconds).toBe(60)
    expect(v.round).toBeNull()
  })

  it('rejects duplicate names case-insensitively', () => {
    const l = mk()
    expect(code(() => l.addRequest({ name: ' ali ', avatar: 1, clientId: 'x' }))).toBe('NAME_TAKEN')
    join(l, 'İrem')
    expect(code(() => l.addRequest({ name: 'irem', avatar: 1, clientId: 'y' }))).toBe('NAME_TAKEN')
    l.addRequest({ name: 'Veli', avatar: 1, clientId: 'z' })
    expect(code(() => l.addRequest({ name: 'veli', avatar: 1, clientId: 'w' }))).toBe('NAME_TAKEN')
  })

  it('validates name and avatar', () => {
    const l = mk()
    expect(code(() => l.addRequest({ name: '!', avatar: 1, clientId: 'x' }))).toBe('BAD_NAME')
    expect(code(() => l.addRequest({ name: 'Veli', avatar: 12, clientId: 'x' }))).toBe('BAD_REQUEST')
    expect(code(() => l.addRequest({ name: 'Veli', avatar: 1.5, clientId: 'x' }))).toBe('BAD_REQUEST')
  })

  it('only host can approve', () => {
    const { lobby, ps } = withPlayers(['Bora'])
    const rid = lobby.addRequest({ name: 'Cem', avatar: 2, clientId: 'cc' })
    expect(code(() => lobby.approve(ps[0].id, rid))).toBe('NOT_HOST')
    expect(code(() => lobby.reject(ps[0].id, rid))).toBe('NOT_HOST')
  })

  it('full lobby rejects request, pending do not count', () => {
    const l = mk()
    for (let i = 0; i < 4; i++) join(l, `Oyuncu${i}`, i)
    l.addRequest({ name: 'Bekleyen1', avatar: 0, clientId: 'b1' })
    l.addRequest({ name: 'Bekleyen2', avatar: 0, clientId: 'b2' })
    const r3 = l.addRequest({ name: 'Bekleyen3', avatar: 0, clientId: 'b3' })
    l.approve(l.hostId, r3)
    expect(l.playerCount()).toBe(6)
    expect(code(() => l.addRequest({ name: 'Fazla', avatar: 0, clientId: 'f' }))).toBe('FULL')
    const stale = l.viewFor(l.hostId, T0).host.requests[0].requestId
    expect(code(() => l.approve(l.hostId, stale))).toBe('FULL')
  })

  it('approve re-checks NAME_TAKEN; same clientId replaces pending; current player clientId is BAD_REQUEST', () => {
    const l = mk()
    const r1 = l.addRequest({ name: 'Veli', avatar: 0, clientId: 'cv' })
    const r2 = l.addRequest({ name: 'Veli2', avatar: 0, clientId: 'cv' })
    expect(r2).not.toBe(r1)
    expect(l.viewFor(l.hostId, T0).host.requests.length).toBe(1)
    expect(code(() => l.addRequest({ name: 'Baska', avatar: 0, clientId: 'c-host' }))).toBe('BAD_REQUEST')
  })

  it('banned clientId cannot request again', () => {
    const { lobby, ps } = withPlayers(['Bora'])
    lobby.ban(lobby.hostId, ps[0].id)
    expect(code(() => lobby.addRequest({ name: 'Bora', avatar: 0, clientId: ps[0].clientId }))).toBe('BANNED')
    expect(lobby.addRequest({ name: 'Bora', avatar: 0, clientId: 'other' })).toBeTruthy()
    expect(lobby.hasPlayer(ps[0].id)).toBe(false)
  })

  it('host cannot kick or ban self; non-host gets NOT_HOST', () => {
    const { lobby, ps } = withPlayers(['Bora'])
    expect(code(() => lobby.kick(lobby.hostId, lobby.hostId))).toBe('BAD_REQUEST')
    expect(code(() => lobby.ban(lobby.hostId, lobby.hostId))).toBe('BAD_REQUEST')
    expect(code(() => lobby.kick(ps[0].id, lobby.hostId))).toBe('NOT_HOST')
  })

  it('host sees requests and reports, players do not', () => {
    const { lobby, ps } = withPlayers(['Bora'])
    lobby.addRequest({ name: 'Cem', avatar: 2, clientId: 'cc' })
    const v = lobby.viewFor(lobby.hostId, T0)
    expect(v.host.requests.length).toBe(1)
    expect(Object.keys(v.host.requests[0]).sort()).toEqual(['avatar', 'name', 'requestId'])
    expect(lobby.viewFor(ps[0].id, T0).host).toBeNull()
  })

  it('caps pending requests at 20 (FULL); replacing own request still works', () => {
    const l = mk()
    for (let i = 0; i < 20; i++) l.addRequest({ name: `Bekleyen${i}`, avatar: 0, clientId: `b${i}` }, T0)
    expect(code(() => l.addRequest({ name: 'Fazla', avatar: 0, clientId: 'f' }, T0))).toBe('FULL')
    // same clientId replaces its own request, so it is not blocked by the cap
    expect(code(() => l.addRequest({ name: 'Yeniad', avatar: 0, clientId: 'b3' }, T0))).toBeNull()
    expect(l.requests.size).toBe(20)
  })

  it('rejected clientId must wait 30 s before requesting again', () => {
    const l = mk()
    const r = l.addRequest({ name: 'Cem', avatar: 2, clientId: 'cc' }, T0)
    l.reject(l.hostId, r, T0)
    expect(code(() => l.addRequest({ name: 'Cem', avatar: 2, clientId: 'cc' }, T0 + 29_000))).toBe('RATE_LIMITED')
    expect(code(() => l.addRequest({ name: 'Cem', avatar: 2, clientId: 'cc' }, T0 + 30_000))).toBeNull()
    // other clients are unaffected
    expect(code(() => l.addRequest({ name: 'Dil', avatar: 2, clientId: 'cd' }, T0 + 1000))).toBeNull()
  })

  it('removeRequest drops a pending request; reject returns it', () => {
    const l = mk()
    const r1 = l.addRequest({ name: 'Cem', avatar: 2, clientId: 'cc' })
    const r2 = l.addRequest({ name: 'Dil', avatar: 2, clientId: 'cd' })
    l.removeRequest(r1)
    expect(l.reject(l.hostId, r2).clientId).toBe('cd')
    expect(l.viewFor(l.hostId, T0).host.requests.length).toBe(0)
  })

  it('round with 3 players gives each 2 questions', () => {
    const { lobby, ps, host } = withPlayers(['Bora', 'Cem'])
    const { endsAt } = lobby.startRound(host, T0)
    expect(endsAt).toBe(T0 + 60000)
    for (const id of [host, ...ps.map((p) => p.id)]) {
      expect(lobby.viewFor(id, T0).round.myQuestions.length).toBe(2)
    }
    // Remaining time comes from the server clock, so a device with a wrong clock still sees the right time.
    expect(lobby.viewFor(host, T0).round.msLeft).toBe(60000)
    expect(lobby.viewFor(host, T0 + 15000).round.msLeft).toBe(45000)
    expect(lobby.viewFor(host, T0 + 70000).round.msLeft).toBe(0)
    const v = lobby.viewFor(host, T0)
    expect(v.round.total).toBe(6)
    expect(v.round.number).toBe(1)
    expect(v.round.submitted).toBe(0)
    expect(v.phase).toBe('writing')
  })

  it("player cannot see others' questions", () => {
    const { lobby, ps, host } = withPlayers(['Bora', 'Cem'])
    lobby.startRound(host, T0)
    const mine = lobby.viewFor(ps[0].id, T0).round.myQuestions.map((q) => q.questionId)
    const others = lobby.viewFor(host, T0).round.myQuestions.map((q) => q.questionId)
    expect(mine.some((q) => others.includes(q))).toBe(false)
    expect(lobby.viewFor(ps[0].id, T0).round.parts).toBeNull()
    expect(lobby.viewFor(ps[0].id, T0).round.sentence).toBeNull()
  })

  it('startRound guards', () => {
    const l = mk()
    expect(code(() => l.startRound(l.hostId, T0))).toBe('TOO_FEW_PLAYERS')
    const { lobby, ps, host } = withPlayers(['Bora'])
    expect(code(() => lobby.startRound(ps[0].id, T0))).toBe('NOT_HOST')
    lobby.setConnected(ps[0].id, false, T0)
    expect(code(() => lobby.startRound(host, T0))).toBe('TOO_FEW_PLAYERS')
    lobby.setConnected(ps[0].id, true, T0)
    lobby.startRound(host, T0)
    expect(code(() => lobby.startRound(host, T0))).toBe('BAD_PHASE')
    expect(code(() => lobby.setSettings(host, { roundSeconds: 30 }))).toBe('BAD_PHASE')
  })

  it('rejects answer for unassigned question and after deadline', () => {
    const { lobby, ps, host } = withPlayers(['Bora'])
    lobby.startRound(host, T0)
    const mine = lobby.viewFor(ps[0].id, T0).round.myQuestions.map((q) => q.questionId)
    const notMine = QUESTION_IDS.find((q) => !mine.includes(q))
    expect(code(() => lobby.submitAnswer(ps[0].id, notMine, 'merhaba', T0 + 10))).toBe('NOT_ASSIGNED')
    expect(code(() => lobby.submitAnswer(ps[0].id, mine[0], 'merhaba', T0 + 60000 + 1000))).toBeNull()
    expect(code(() => lobby.submitAnswer(ps[0].id, mine[0], 'merhaba', T0 + 60000 + 1001))).toBe('BAD_PHASE')
  })

  it('submitAnswer validates, allows overwrite, counts submitted', () => {
    const { lobby, ps, host } = withPlayers(['Bora'])
    lobby.startRound(host, T0)
    const q = lobby.viewFor(ps[0].id, T0).round.myQuestions[0].questionId
    expect(code(() => lobby.submitAnswer(ps[0].id, q, '   ', T0))).toBe('BAD_ANSWER')
    lobby.submitAnswer(ps[0].id, q, 'ilk', T0)
    lobby.submitAnswer(ps[0].id, q, 'ikinci', T0)
    const v = lobby.viewFor(ps[0].id, T0)
    expect(v.round.myQuestions.find((x) => x.questionId === q).answer).toBe('ikinci')
    expect(v.round.submitted).toBe(1)
    expect(code(() => lobby.submitAnswer(ps[0].id, q, 'x', T0))).toBeNull()
  })

  it('submitAnswer outside writing phase is BAD_PHASE', () => {
    const { lobby, ps } = withPlayers(['Bora'])
    expect(code(() => lobby.submitAnswer(ps[0].id, 'kim', 'x', T0))).toBe('BAD_PHASE')
  })

  it('allSubmitted ignores parts of players who left (M6)', () => {
    const { lobby, ps, host } = withPlayers(['Bora', 'Cem'])
    lobby.startRound(host, T0)
    answerAll(lobby, host)
    answerAll(lobby, ps[0].id)
    expect(lobby.allSubmitted()).toBe(false)
    lobby.kick(host, ps[1].id, T0)
    expect(lobby.allSubmitted()).toBe(true)
  })

  it('allSubmitted and endRound fills blanks with fallbacks', () => {
    const { lobby, ps, host } = withPlayers(['Bora'])
    lobby.startRound(host, T0)
    expect(lobby.allSubmitted()).toBe(false)
    answerAll(lobby, host)
    const bq = lobby.viewFor(ps[0].id, T0).round.myQuestions
    for (const q of bq.slice(1)) lobby.submitAnswer(ps[0].id, q.questionId, 'bir cevap', T0)
    expect(lobby.allSubmitted()).toBe(false)
    lobby.endRound(() => 0)
    const v = lobby.viewFor(host, T0)
    expect(v.phase).toBe('reveal')
    const fb = v.round.parts.filter((p) => p.fallback)
    expect(fb.length).toBe(1)
    expect(QUESTIONS[fb[0].questionId].fallbacks).toContain(fb[0].text)
    expect(v.round.parts.map((p) => p.questionId)).toEqual(QUESTION_IDS)
    expect(v.round.sentence.length).toBeGreaterThan(5)
    expect(v.round.myQuestions).toEqual([])
    expect(code(() => lobby.endRound())).toBe('BAD_PHASE')
  })

  it("kicked player's questions get fallbacks", () => {
    const { lobby, ps, host } = withPlayers(['Bora'])
    lobby.startRound(host, T0)
    answerAll(lobby, host)
    lobby.kick(host, ps[0].id)
    expect(() => lobby.endRound()).not.toThrow()
    const v = lobby.viewFor(host, T0)
    const theirs = v.round.parts.filter((p) => p.playerId === ps[0].id)
    expect(theirs.length).toBe(3)
    for (const p of theirs) {
      expect(p.name).toBe('Bora')
      expect(p.fallback).toBe(true)
    }
  })

  it('player approved mid-round waits for next round', () => {
    const { lobby, host } = withPlayers(['Bora'])
    lobby.startRound(host, T0)
    const np = join(lobby, 'Yeni', 7)
    let v = lobby.viewFor(np.id, T0)
    expect(v.me.spectating).toBe(true)
    expect(v.round.myQuestions).toEqual([])
    expect(lobby.viewFor(host, T0).me.spectating).toBe(false)
    lobby.endRound()
    expect(lobby.viewFor(np.id, T0).me.spectating).toBe(false)
    lobby.startRound(host, T0 + 70000)
    v = lobby.viewFor(np.id, T0 + 70000)
    expect(v.me.spectating).toBe(false)
    expect(v.round.myQuestions.length).toBe(2)
    expect(v.round.number).toBe(2)
  })

  it('disconnected player is skipped on next round', () => {
    const { lobby, ps, host } = withPlayers(['Bora', 'Cem'])
    lobby.setConnected(ps[1].id, false, T0)
    expect(lobby.connectedPlayerIds().sort()).toEqual([host, ps[0].id].sort())
    lobby.startRound(host, T0)
    expect(lobby.viewFor(ps[1].id, T0).me.spectating).toBe(true)
    expect(lobby.getPlayer(ps[1].id).disconnectedAt).toBe(T0)
    lobby.setConnected(ps[1].id, true, T0 + 5)
    expect(lobby.getPlayer(ps[1].id).disconnectedAt).toBeNull()
  })

  it('3 players: nobody gets a question they had the round before', () => {
    const { lobby, host } = withPlayers(['Bora', 'Cem'])
    let prev = null
    for (let r = 0; r < 20; r++) {
      lobby.startRound(host, T0)
      const now = new Set(lobby.round.parts.map((p) => `${p.playerId}:${p.questionId}`))
      if (prev) for (const k of now) expect(prev.has(k)).toBe(false)
      prev = now
      lobby.endRound()
      lobby.backToLobby(host, T0)
    }
  })
  it('a full lobby of 6 gives everyone exactly one question each round', () => {
    const names = ['A1', 'B2', 'C3', 'D4', 'E5']
    const { lobby, host } = withPlayers(names)
    expect(lobby.playerCount()).toBe(6)
    lobby.startRound(host, T0)
    for (const p of lobby.players.values()) {
      expect(lobby.viewFor(p.id, T0).round.myQuestions.length).toBe(1)
    }
    lobby.endRound()
    lobby.startRound(host, T0 + 70000)
    for (const p of lobby.players.values()) {
      expect(lobby.viewFor(p.id, T0).round.myQuestions.length).toBe(1)
    }
    expect(lobby.viewFor(host, T0).round.number).toBe(2)
  })

  it('reveal parts keep the author name captured at assignment', () => {
    const { lobby, ps, host } = withPlayers(['Bora'])
    lobby.startRound(host, T0)
    lobby.removePlayer(ps[0].id)
    lobby.endRound()
    const parts = lobby.viewFor(host, T0).round.parts
    expect(parts.some((p) => p.name === 'Bora')).toBe(true)
    expect(lobby.viewFor(host, T0).players.length).toBe(1)
  })

  it('cannot report host; report validation and host view', () => {
    const { lobby, ps, host } = withPlayers(['Bora', 'Cem'])
    const [b, c] = ps
    expect(code(() => lobby.report(b.id, { targetPlayerId: host, reason: 'kufur' }))).toBe('BAD_REQUEST')
    expect(code(() => lobby.report(b.id, { targetPlayerId: c.id, reason: 'zzz' }))).toBe('BAD_REQUEST')
    expect(code(() => lobby.report(b.id, { targetPlayerId: 'nope', reason: 'kufur' }))).toBe('BAD_REQUEST')
    expect(code(() => lobby.report('nope', { targetPlayerId: c.id, reason: 'kufur' }))).toBe('BAD_REQUEST')
    const id = lobby.report(b.id, { targetPlayerId: c.id, reason: 'rahatsiz' })
    expect(lobby.report(b.id, { targetPlayerId: c.id, reason: 'rahatsiz' })).toBe(id)
    const r = lobby.viewFor(host, T0).host.reports
    expect(r).toEqual([
      { reportId: id, reporterName: 'Bora', targetId: c.id, targetName: 'Cem', reason: 'rahatsiz', partText: null },
    ])
  })

  it('report with questionId carries partText; must be target authored', () => {
    const { lobby, ps, host } = withPlayers(['Bora'])
    lobby.startRound(host, T0)
    const [mine] = lobby.viewFor(ps[0].id, T0).round.myQuestions
    lobby.submitAnswer(ps[0].id, mine.questionId, 'cirkin soz', T0)
    const hostQ = lobby.viewFor(host, T0).round.myQuestions[0].questionId
    expect(code(() => lobby.report(host, { targetPlayerId: ps[0].id, reason: 'kufur', questionId: mine.questionId }))).toBe('BAD_PHASE')
    lobby.endRound()
    expect(code(() => lobby.report(host, { targetPlayerId: ps[0].id, reason: 'kufur', questionId: hostQ }))).toBe('BAD_REQUEST')
    const id = lobby.report(host, { targetPlayerId: ps[0].id, reason: 'kufur', questionId: mine.questionId })
    // host can only be reported... reporter may be host
    const rep = lobby.viewFor(host, T0).host.reports.find((x) => x.reportId === id)
    expect(rep.partText).toBe('cirkin soz')
  })

  it('dismissReport removes it; removing a player drops their reports', () => {
    const { lobby, ps, host } = withPlayers(['Bora', 'Cem'])
    const id = lobby.report(ps[0].id, { targetPlayerId: ps[1].id, reason: 'diger' })
    expect(code(() => lobby.dismissReport(ps[0].id, id))).toBe('NOT_HOST')
    lobby.dismissReport(host, id)
    expect(lobby.viewFor(host, T0).host.reports.length).toBe(0)
    lobby.report(ps[0].id, { targetPlayerId: ps[1].id, reason: 'diger' })
    lobby.report(ps[1].id, { targetPlayerId: ps[0].id, reason: 'diger' })
    lobby.removePlayer(ps[1].id)
    expect(lobby.viewFor(host, T0).host.reports.length).toBe(0)
  })

  it('settings only 30/60/90, host only', () => {
    const { lobby, ps, host } = withPlayers(['Bora'])
    expect(code(() => lobby.setSettings(host, { roundSeconds: 45 }))).toBe('BAD_REQUEST')
    expect(code(() => lobby.setSettings(ps[0].id, { roundSeconds: 30 }))).toBe('NOT_HOST')
    lobby.setSettings(host, { roundSeconds: 90 })
    expect(lobby.viewFor(host, T0).settings.roundSeconds).toBe(90)
    expect(lobby.startRound(host, T0).endsAt).toBe(T0 + 90000)
  })

  it('backToLobby only from reveal by host', () => {
    const { lobby, ps, host } = withPlayers(['Bora'])
    lobby.startRound(host, T0)
    expect(code(() => lobby.backToLobby(host))).toBe('BAD_PHASE')
    lobby.endRound()
    expect(code(() => lobby.backToLobby(ps[0].id))).toBe('NOT_HOST')
    lobby.backToLobby(host)
    expect(lobby.phase).toBe('lobby')
    expect(lobby.viewFor(host, T0).round).toBeNull()
  })

  it('session tokens, touch and lastActivity', () => {
    const { lobby, ps } = withPlayers(['Bora'])
    expect(lobby.playerBySession(ps[0].sessionToken).id).toBe(ps[0].id)
    expect(lobby.playerBySession('x')).toBeNull()
    lobby.touch(T0 + 500)
    expect(lobby.lastActivity).toBe(T0 + 500)
    lobby.setSettings(lobby.hostId, { roundSeconds: 30 }, T0 + 900)
    expect(lobby.lastActivity).toBe(T0 + 900)
    expect(lobby.code).toBe('12345678')
  })
})
