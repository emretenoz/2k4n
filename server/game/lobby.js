import { randomUUID } from 'node:crypto'
import { GameError } from './errors.js'
import { QUESTION_IDS, QUESTIONS } from './questions.js'
import { validateName, nameKey, validateAnswer } from './text.js'
import { assignQuestions } from './assign.js'
import { buildSentence } from './sentence.js'

const MAX_PLAYERS = 6
const ROUND_OPTIONS = [30, 60, 90]
const REASONS = ['kufur', 'rahatsiz', 'diger']
const GRACE_MS = 1000
const MAX_REQUESTS = 20 // pending join requests per lobby
const REJECT_COOLDOWN_MS = 30_000 // a rejected clientId must wait this long before asking again

const fail = (code) => {
  throw new GameError(code)
}

export class Lobby {
  constructor({ code, host, now }) {
    this.code = code
    this.phase = 'lobby'
    this.settings = { roundSeconds: 60 }
    this.players = new Map()
    this.requests = new Map()
    this.reports = new Map()
    this.bannedClientIds = new Set()
    this.rejectedUntil = new Map() // clientId -> time until which new requests are refused
    this.playedCounts = new Map()
    this.round = null
    this.roundCounter = 0
    this.lastActivity = now ?? Date.now()
    const name = validateName(host.name)
    if (!name.ok) fail(name.error)
    this.#checkAvatar(host.avatar)
    this.hostId = this.#addPlayer(name.value, host.avatar, host.clientId).id
  }

  // ---- helpers ----
  #checkAvatar(a) {
    if (!Number.isInteger(a) || a < 0 || a > 11) fail('BAD_REQUEST')
  }
  #addPlayer(name, avatar, clientId) {
    const p = {
      id: randomUUID(), name, avatar, clientId,
      sessionToken: randomUUID(), connected: true, disconnectedAt: null,
    }
    this.players.set(p.id, p)
    return p
  }
  #requireHost(actorId, now) {
    if (actorId !== this.hostId) fail('NOT_HOST')
    if (now !== undefined) this.touch(now)
  }
  #nameTaken(name, exceptRequestId) {
    const key = nameKey(name)
    for (const p of this.players.values()) if (nameKey(p.name) === key) return true
    for (const r of this.requests.values()) {
      if (r.requestId !== exceptRequestId && nameKey(r.name) === key) return true
    }
    return false
  }

  // ---- queries ----
  hasPlayer(id) { return this.players.has(id) }
  getPlayer(id) { return this.players.get(id) ?? null }
  playerCount() { return this.players.size }
  connectedPlayerIds() {
    return [...this.players.values()].filter((p) => p.connected).map((p) => p.id)
  }
  playerBySession(token) {
    for (const p of this.players.values()) if (p.sessionToken === token) return p
    return null
  }
  touch(now) { this.lastActivity = now }
  setConnected(playerId, connected, now) {
    const p = this.players.get(playerId)
    if (!p) return
    p.connected = !!connected
    p.disconnectedAt = connected ? null : now
    this.touch(now)
  }

  // ---- join flow ----
  addRequest({ name, avatar, clientId }, now) {
    const n = validateName(name)
    if (!n.ok) fail(n.error)
    this.#checkAvatar(avatar)
    if (typeof clientId !== 'string' || !clientId) fail('BAD_REQUEST')
    if (this.bannedClientIds.has(clientId)) fail('BANNED')
    if (now !== undefined && now < (this.rejectedUntil.get(clientId) ?? 0)) fail('RATE_LIMITED')
    if ([...this.players.values()].some((p) => p.clientId === clientId)) fail('BAD_REQUEST')
    if (this.players.size >= MAX_PLAYERS) fail('FULL')
    const old = [...this.requests.values()].find((r) => r.clientId === clientId)
    if (!old && this.requests.size >= MAX_REQUESTS) fail('FULL')
    if (this.#nameTaken(n.value, old?.requestId)) fail('NAME_TAKEN')
    if (old) this.requests.delete(old.requestId)
    const requestId = randomUUID()
    this.requests.set(requestId, { requestId, name: n.value, avatar, clientId })
    if (now !== undefined) this.touch(now)
    return requestId
  }
  removeRequest(requestId) { this.requests.delete(requestId) }
  approve(actorId, requestId, now) {
    this.#requireHost(actorId, now)
    const r = this.requests.get(requestId)
    if (!r) fail('NOT_FOUND')
    if (this.bannedClientIds.has(r.clientId)) fail('BANNED')
    if (this.players.size >= MAX_PLAYERS) fail('FULL')
    if (this.#nameTaken(r.name, requestId)) fail('NAME_TAKEN')
    this.requests.delete(requestId)
    const player = this.#addPlayer(r.name, r.avatar, r.clientId)
    return { player, sessionToken: player.sessionToken }
  }
  reject(actorId, requestId, now) {
    this.#requireHost(actorId, now)
    const r = this.requests.get(requestId)
    if (!r) fail('NOT_FOUND')
    this.requests.delete(requestId)
    if (now !== undefined) {
      for (const [cid, until] of this.rejectedUntil) if (until <= now) this.rejectedUntil.delete(cid)
      this.rejectedUntil.set(r.clientId, now + REJECT_COOLDOWN_MS)
    }
    return r
  }

  setSettings(actorId, { roundSeconds }, now) {
    this.#requireHost(actorId, now)
    if (this.phase !== 'lobby') fail('BAD_PHASE')
    if (!ROUND_OPTIONS.includes(roundSeconds)) fail('BAD_REQUEST')
    this.settings.roundSeconds = roundSeconds
  }

  // ---- round flow ----
  startRound(actorId, now, rand = Math.random) {
    this.#requireHost(actorId, now)
    if (this.phase === 'writing') fail('BAD_PHASE')
    const ids = this.connectedPlayerIds()
    if (ids.length < 2) fail('TOO_FEW_PLAYERS')
    // Last round's questions per player, so nobody gets the same question twice in a row.
    const last = new Map()
    for (const p of this.round?.parts ?? []) {
      if (!last.has(p.playerId)) last.set(p.playerId, new Set())
      last.get(p.playerId).add(p.questionId)
    }
    const parts = assignQuestions(ids, this.playedCounts, rand, last).map(({ questionId, playerId }) => {
      const p = this.players.get(playerId)
      return { questionId, playerId, name: p.name, avatar: p.avatar, text: null, fallback: false }
    })
    this.roundCounter += 1
    const endsAt = now + this.settings.roundSeconds * 1000
    this.round = { number: this.roundCounter, endsAt, parts, sentence: null }
    this.phase = 'writing'
    return { endsAt }
  }
  submitAnswer(playerId, questionId, text, now) {
    if (this.phase !== 'writing') fail('BAD_PHASE')
    const part = this.round.parts.find((p) => p.questionId === questionId && p.playerId === playerId)
    if (!part) fail('NOT_ASSIGNED')
    if (now > this.round.endsAt + GRACE_MS) fail('BAD_PHASE')
    const v = validateAnswer(text)
    if (!v.ok) fail(v.error)
    part.text = v.value
    this.touch(now)
  }
  allSubmitted() {
    // Parts of players who left (kick/ban/leave) cannot be answered any more; the timer fills them.
    return this.phase === 'writing' && this.round.parts.every((p) => p.text !== null || !this.players.has(p.playerId))
  }
  endRound(rand = Math.random) {
    if (this.phase !== 'writing') fail('BAD_PHASE')
    for (const part of this.round.parts) {
      if (part.text !== null) continue
      const fb = QUESTIONS[part.questionId].fallbacks
      part.text = fb[Math.floor(rand() * fb.length)]
      part.fallback = true
    }
    for (const id of new Set(this.round.parts.map((p) => p.playerId))) {
      if (this.players.has(id)) this.playedCounts.set(id, (this.playedCounts.get(id) ?? 0) + 1)
    }
    this.round.sentence = buildSentence(this.round.parts)
    this.phase = 'reveal'
  }
  backToLobby(actorId, now) {
    this.#requireHost(actorId, now)
    if (this.phase !== 'reveal') fail('BAD_PHASE')
    this.phase = 'lobby'
  }

  // ---- moderation ----
  removePlayer(playerId) {
    const p = this.players.get(playerId)
    if (!p) return null
    this.players.delete(playerId)
    this.playedCounts.delete(playerId)
    for (const [id, r] of this.reports) {
      if (r.reporterId === playerId || r.targetId === playerId) this.reports.delete(id)
    }
    return p
  }
  kick(actorId, playerId, now) {
    this.#requireHost(actorId, now)
    if (playerId === this.hostId) fail('BAD_REQUEST')
    if (!this.players.has(playerId)) fail('NOT_FOUND')
    return this.removePlayer(playerId)
  }
  ban(actorId, playerId, now) {
    const p = this.kick(actorId, playerId, now)
    this.bannedClientIds.add(p.clientId)
    return p
  }
  report(reporterId, { targetPlayerId, reason, questionId }, now) {
    if (!this.players.has(reporterId) || !this.players.has(targetPlayerId)) fail('BAD_REQUEST')
    if (targetPlayerId === this.hostId || !REASONS.includes(reason)) fail('BAD_REQUEST')
    let partText = null
    if (questionId !== undefined && questionId !== null) {
      if (this.phase === 'writing') fail('BAD_PHASE')
      const part = this.round?.parts.find((p) => p.questionId === questionId && p.playerId === targetPlayerId)
      if (!part) fail('BAD_REQUEST')
      partText = part.text
    } else questionId = null
    for (const [id, r] of this.reports) {
      if (r.reporterId === reporterId && r.targetId === targetPlayerId && r.questionId === questionId) return id
    }
    const reportId = randomUUID()
    this.reports.set(reportId, { reportId, reporterId, targetId: targetPlayerId, reason, questionId, partText })
    if (now !== undefined) this.touch(now)
    return reportId
  }
  dismissReport(actorId, reportId, now) {
    this.#requireHost(actorId, now)
    this.reports.delete(reportId)
  }

  // ---- view ----
  viewFor(playerId, now) {
    const isHost = playerId === this.hostId
    const writing = this.phase === 'writing'
    const assigned = this.round?.parts.some((p) => p.playerId === playerId) ?? false
    const view = {
      code: this.code,
      phase: this.phase,
      me: { id: playerId, isHost, spectating: writing && !assigned },
      players: [...this.players.values()].map((p) => ({
        id: p.id, name: p.name, avatar: p.avatar, isHost: p.id === this.hostId, connected: p.connected,
      })),
      settings: { roundSeconds: this.settings.roundSeconds },
      round: null,
      host: null,
    }
    if (this.round && this.phase !== 'lobby') {
      const r = this.round
      const reveal = this.phase === 'reveal'
      view.round = {
        number: r.number,
        endsAt: r.endsAt,
        // Time left by the server's clock; clients count down from when they receive this,
        // so a device whose clock is wrong still shows (and enforces) the right time.
        msLeft: Math.max(0, r.endsAt - now),
        myQuestions: writing
          ? r.parts.filter((p) => p.playerId === playerId).map((p) => ({ questionId: p.questionId, answer: p.text }))
          : [],
        submitted: r.parts.filter((p) => p.text !== null && !p.fallback).length,
        total: QUESTION_IDS.length,
        parts: reveal
          ? r.parts.map(({ questionId, text, playerId: pid, name, avatar, fallback }) => ({
              questionId, text, playerId: pid, name, avatar, fallback,
            }))
          : null,
        sentence: reveal ? r.sentence : null,
      }
    }
    if (isHost) {
      view.host = {
        requests: [...this.requests.values()].map(({ requestId, name, avatar }) => ({ requestId, name, avatar })),
        reports: [...this.reports.values()].map((r) => ({
          reportId: r.reportId,
          reporterName: this.players.get(r.reporterId).name,
          targetId: r.targetId,
          targetName: this.players.get(r.targetId).name,
          reason: r.reason,
          partText: r.partText,
        })),
      }
    }
    return view
  }
}
