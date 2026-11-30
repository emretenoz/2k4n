import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { io as ioc } from 'socket.io-client'
import { createApp } from '../../server/app.js'

const NO_DIST = path.join(tmpdir(), '2k4n-no-such-dist-dir')

let app
let base
let clients = []
let tmpDirs = []

async function start(opts = {}) {
  app = createApp({ distDir: NO_DIST, ...opts })
  const port = await app.listen(0)
  base = `http://127.0.0.1:${port}`
}

function connect() {
  const sock = ioc(base, { path: '/2k4n/socket.io', transports: ['websocket'], forceNew: true })
  clients.push(sock)
  return new Promise((resolve, reject) => {
    sock.once('connect', () => resolve(sock))
    sock.once('connect_error', reject)
  })
}

const emitAck = (sock, ev, data) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`ack timeout: ${ev}`)), 2000)
    sock.emit(ev, data, (res) => {
      clearTimeout(t)
      resolve(res)
    })
  })

// Resolves on the next `ev` whose payload satisfies `pred`. Register before triggering.
const nextEvent = (sock, ev, pred = () => true, ms = 2000) =>
  new Promise((resolve, reject) => {
    const handler = (data) => {
      if (!pred(data)) return
      clearTimeout(t)
      sock.off(ev, handler)
      resolve(data)
    }
    const t = setTimeout(() => {
      sock.off(ev, handler)
      reject(new Error(`event timeout: ${ev}`))
    }, ms)
    sock.on(ev, handler)
  })

const health = async () => (await fetch(`${base}/2k4n/health`)).json()

async function createLobby(name = 'Ali', clientId = 'c-host') {
  const host = await connect()
  const res = await emitAck(host, 'lobby:create', { name, avatar: 0, clientId })
  expect(res.ok).toBe(true)
  return { host, ...res }
}

async function joinApproved(host, code, name = 'Veli', clientId = 'c-veli') {
  const p = await connect()
  const reqState = nextEvent(host, 'lobby:state', (s) => s.host?.requests.some((r) => r.name === name))
  const res = await emitAck(p, 'lobby:join', { code, name, avatar: 1, clientId })
  expect(res.ok).toBe(true)
  await reqState
  const approved = nextEvent(p, 'join:approved')
  const ack = await emitAck(host, 'host:approve', { requestId: res.requestId })
  expect(ack).toEqual({ ok: true })
  const info = await approved
  return { sock: p, ...info }
}

async function answerAll(sock, state) {
  for (const q of state.round.myQuestions) {
    const r = await emitAck(sock, 'round:answer', { questionId: q.questionId, text: 'bir şey' })
    expect(r).toEqual({ ok: true })
  }
}

beforeEach(() => {
  clients = []
  tmpDirs = []
})

afterEach(async () => {
  for (const c of clients) c.disconnect()
  await app?.close()
  app = null
  for (const d of tmpDirs) rmSync(d, { recursive: true, force: true })
})

describe('http', () => {
  it('health reports lobby count', async () => {
    await start()
    expect(await health()).toEqual({ ok: true, lobbies: 0 })
    await createLobby()
    expect(await health()).toEqual({ ok: true, lobbies: 1 })
    const raw = await (await fetch(`${base}/2k4n/health`)).text()
    expect(raw).toBe('{"ok":true,"lobbies":1}')
  })

  it('security headers', async () => {
    await start()
    const res = await fetch(`${base}/2k4n/health`)
    expect(res.headers.get('content-security-policy')).toBe(
      "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    )
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('referrer-policy')).toBe('no-referrer')
    expect(res.headers.get('x-powered-by')).toBeNull()
  })

  it('redirects /2k4n and 404s unknown routes', async () => {
    await start()
    const r = await fetch(`${base}/2k4n`, { redirect: 'manual' })
    expect(r.status).toBe(301)
    expect(r.headers.get('location')).toBe('/2k4n/')
    const nf = await fetch(`${base}/nope`)
    expect(nf.status).toBe(404)
    expect(nf.headers.get('content-security-policy')).toBeTruthy()
    const noIndex = await fetch(`${base}/2k4n/`)
    expect(noIndex.status).toBe(404)
  })

  it('serves dist with cache headers', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), '2k4n-dist-'))
    tmpDirs.push(dir)
    mkdirSync(path.join(dir, 'assets'))
    writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>2k4n</title>')
    writeFileSync(path.join(dir, 'assets', 'app-abc.js'), 'console.log(1)')
    await start({ distDir: dir })
    const idx = await fetch(`${base}/2k4n/`)
    expect(idx.status).toBe(200)
    expect(idx.headers.get('cache-control')).toBe('no-cache')
    const asset = await fetch(`${base}/2k4n/assets/app-abc.js`)
    expect(asset.status).toBe(200)
    expect(asset.headers.get('cache-control')).toBe('public, max-age=31536000, immutable')
  })
})

describe('socket protocol', () => {
  it('full happy path', async () => {
    await start()
    const { host, code } = await createLobby()
    expect(code).toMatch(/^\d{8}$/)
    const p2 = await connect()
    const reqState = nextEvent(host, 'lobby:state', (s) => s.host?.requests.length === 1)
    const j = await emitAck(p2, 'lobby:join', { code, name: 'Veli', avatar: 1, clientId: 'c-veli' })
    expect(j.ok).toBe(true)
    expect(typeof j.requestId).toBe('string')
    await reqState
    const approved = nextEvent(p2, 'join:approved')
    const p2State = nextEvent(p2, 'lobby:state', (s) => s.players.length === 2)
    expect(await emitAck(host, 'host:approve', { requestId: j.requestId })).toEqual({ ok: true })
    const info = await approved
    expect(info.code).toBe(code)
    expect(typeof info.playerId).toBe('string')
    expect(typeof info.sessionToken).toBe('string')
    const s2 = await p2State
    expect(s2.host).toBeNull()

    const hostWriting = nextEvent(host, 'lobby:state', (s) => s.phase === 'writing')
    const p2Writing = nextEvent(p2, 'lobby:state', (s) => s.phase === 'writing')
    expect(await emitAck(host, 'round:start', {})).toEqual({ ok: true })
    const [hw, pw] = await Promise.all([hostWriting, p2Writing])
    expect(hw.round.myQuestions.length + pw.round.myQuestions.length).toBe(6)

    const hostReveal = nextEvent(host, 'lobby:state', (s) => s.phase === 'reveal')
    const p2Reveal = nextEvent(p2, 'lobby:state', (s) => s.phase === 'reveal')
    await answerAll(host, hw)
    await answerAll(p2, pw)
    const [hr, pr] = await Promise.all([hostReveal, p2Reveal])
    for (const s of [hr, pr]) {
      expect(typeof s.round.sentence).toBe('string')
      expect(s.round.sentence.length).toBeGreaterThan(0)
      expect(s.round.parts).toHaveLength(6)
    }

    const back = nextEvent(p2, 'lobby:state', (s) => s.phase === 'lobby')
    expect(await emitAck(host, 'round:toLobby', {})).toEqual({ ok: true })
    await back
  })

  it('resume keeps host and round', async () => {
    await start()
    const { host, code, sessionToken, playerId } = await createLobby()
    await joinApproved(host, code)
    expect(await emitAck(host, 'round:start', {})).toEqual({ ok: true })
    host.disconnect()
    const again = await connect()
    const state = nextEvent(again, 'lobby:state')
    const res = await emitAck(again, 'lobby:resume', { code, sessionToken })
    expect(res).toEqual({ ok: true, playerId })
    const s = await state
    expect(s.phase).toBe('writing')
    expect(s.me.isHost).toBe(true)
    expect(s.players.find((p) => p.id === playerId).connected).toBe(true)
    expect(await health()).toEqual({ ok: true, lobbies: 1 })
  })

  it('resume with a bad token fails', async () => {
    await start()
    const { code } = await createLobby()
    const s = await connect()
    expect(await emitAck(s, 'lobby:resume', { code, sessionToken: 'nope' })).toEqual({ ok: false, error: 'NOT_FOUND' })
  })

  it('valid resume works while the IP is join-blocked; failed resumes do not burn the join budget', async () => {
    await start()
    const { host, code, sessionToken, playerId } = await createLobby()
    const s = await connect()
    // Failed resumes (e.g. after a lobby closed) must not count toward the join limiter.
    for (let i = 0; i < 35; i++) {
      expect((await emitAck(s, 'lobby:resume', { code: '00000000', sessionToken: `x${i}` })).ok).toBe(false)
    }
    expect(await emitAck(s, 'lobby:join', { code: '00000000', name: 'Deneme', avatar: 0, clientId: 'c-a' })).toEqual({
      ok: false,
      error: 'NOT_FOUND',
    })
    // Exhaust the per-IP join budget (30) with distinct clientIds.
    let last
    for (let i = 0; i < 31; i++) {
      last = await emitAck(s, 'lobby:join', { code: '00000000', name: 'Deneme', avatar: 0, clientId: `c-${i % 4}x${i}` })
    }
    expect(last).toEqual({ ok: false, error: 'RATE_LIMITED' })
    host.disconnect()
    const again = await connect()
    expect(await emitAck(again, 'lobby:resume', { code, sessionToken })).toEqual({ ok: true, playerId })
  })

  it('rejected creates do not use the per-IP create budget (M5)', async () => {
    await start()
    const s = await connect()
    for (let i = 0; i < 21; i++) {
      expect(await emitAck(s, 'lobby:create', { name: 'x', avatar: 0, clientId: 'c-x' })).toEqual({ ok: false, error: 'BAD_NAME' })
    }
    expect((await emitAck(s, 'lobby:create', { name: 'Ali', avatar: 0, clientId: 'c-x' })).ok).toBe(true)
  })

  it('kicking the last player who has not answered ends the round (M6)', async () => {
    await start()
    const { host, code } = await createLobby()
    const p2 = await joinApproved(host, code, 'Veli', 'c-veli')
    const p3 = await joinApproved(host, code, 'Cem', 'c-cem')
    const hostWriting = nextEvent(host, 'lobby:state', (st) => st.phase === 'writing')
    const p2Writing = nextEvent(p2.sock, 'lobby:state', (st) => st.phase === 'writing')
    expect(await emitAck(host, 'round:start', {})).toEqual({ ok: true })
    const [hw, pw] = await Promise.all([hostWriting, p2Writing])
    await answerAll(host, hw)
    await answerAll(p2.sock, pw)
    const reveal = nextEvent(host, 'lobby:state', (st) => st.phase === 'reveal')
    expect(await emitAck(host, 'host:kick', { playerId: p3.playerId })).toEqual({ ok: true })
    expect((await reveal).phase).toBe('reveal')
  })

  it('wrong codes are rate limited per clientId', async () => {
    await start()
    const s = await connect()
    const data = { code: '00000000', name: 'Deneme', avatar: 0, clientId: 'c-bad' }
    for (let i = 0; i < 10; i++) {
      expect(await emitAck(s, 'lobby:join', data)).toEqual({ ok: false, error: 'NOT_FOUND' })
    }
    expect(await emitAck(s, 'lobby:join', data)).toEqual({ ok: false, error: 'RATE_LIMITED' })
    // malformed code still counts and remains blocked
    expect(await emitAck(s, 'lobby:join', { ...data, code: 'abc' })).toEqual({ ok: false, error: 'RATE_LIMITED' })
  })

  it('rejects malformed payloads', async () => {
    await start()
    const s = await connect()
    expect(await emitAck(s, 'lobby:create', null)).toEqual({ ok: false, error: 'BAD_REQUEST' })
    expect(await emitAck(s, 'lobby:create', { name: 5, avatar: 0, clientId: 'x' })).toEqual({ ok: false, error: 'BAD_REQUEST' })
    expect(await emitAck(s, 'lobby:join', { code: 12345678, name: 'Ali', avatar: 0, clientId: 'x' })).toEqual({
      ok: false,
      error: 'BAD_REQUEST',
    })
    expect(await emitAck(s, 'round:start', {})).toEqual({ ok: false, error: 'BAD_REQUEST' })
    // event without ack is ignored and does not break the socket
    s.emit('lobby:create', { name: 'Ali', avatar: 0, clientId: 'x' })
    expect((await emitAck(s, 'lobby:create', { name: 'Ali', avatar: 0, clientId: 'x' })).ok).toBe(true)
    expect(await health()).toEqual({ ok: true, lobbies: 1 })
    // already in a lobby
    expect(await emitAck(s, 'lobby:create', { name: 'Ali', avatar: 0, clientId: 'x' })).toEqual({
      ok: false,
      error: 'BAD_REQUEST',
    })
  })

  it('ban sends player:removed and blocks rejoin', async () => {
    await start()
    const { host, code } = await createLobby()
    const p2 = await joinApproved(host, code, 'Veli', 'c-veli')
    const removed = nextEvent(p2.sock, 'player:removed')
    const gone = nextEvent(p2.sock, 'disconnect')
    const hostState = nextEvent(host, 'lobby:state', (s) => s.players.length === 1)
    expect(await emitAck(host, 'host:ban', { playerId: p2.playerId })).toEqual({ ok: true })
    expect(await removed).toEqual({ banned: true })
    await gone
    await hostState
    const again = await connect()
    expect(await emitAck(again, 'lobby:join', { code, name: 'Veli', avatar: 1, clientId: 'c-veli' })).toEqual({
      ok: false,
      error: 'BANNED',
    })
  })

  it('kick sends player:removed with banned false', async () => {
    await start()
    const { host, code } = await createLobby()
    const p2 = await joinApproved(host, code)
    const removed = nextEvent(p2.sock, 'player:removed')
    expect(await emitAck(host, 'host:kick', { playerId: p2.playerId })).toEqual({ ok: true })
    expect(await removed).toEqual({ banned: false })
  })

  it('non-host cannot kick', async () => {
    await start()
    const { host, code, playerId } = await createLobby()
    const p2 = await joinApproved(host, code)
    expect(await emitAck(p2.sock, 'host:kick', { playerId })).toEqual({ ok: false, error: 'NOT_HOST' })
  })

  it('reject notifies the requester', async () => {
    await start()
    const { host, code } = await createLobby()
    const p = await connect()
    const reqState = nextEvent(host, 'lobby:state', (s) => s.host?.requests.length === 1)
    const j = await emitAck(p, 'lobby:join', { code, name: 'Veli', avatar: 1, clientId: 'c-veli' })
    await reqState
    const rejected = nextEvent(p, 'join:rejected')
    expect(await emitAck(host, 'host:reject', { requestId: j.requestId })).toEqual({ ok: true })
    expect(await rejected).toEqual({ reason: 'rejected' })
  })

  it('re-request right after reject is RATE_LIMITED', async () => {
    await start()
    const { host, code } = await createLobby()
    const p = await connect()
    const reqState = nextEvent(host, 'lobby:state', (s) => s.host?.requests.length === 1)
    const j = await emitAck(p, 'lobby:join', { code, name: 'Veli', avatar: 1, clientId: 'c-veli' })
    await reqState
    const rejected = nextEvent(p, 'join:rejected')
    expect(await emitAck(host, 'host:reject', { requestId: j.requestId })).toEqual({ ok: true })
    await rejected
    expect(await emitAck(p, 'lobby:join', { code, name: 'Veli', avatar: 1, clientId: 'c-veli' })).toEqual({
      ok: false,
      error: 'RATE_LIMITED',
    })
  })

  it('21st pending join request is FULL', async () => {
    await start()
    const { code } = await createLobby()
    for (let i = 0; i < 20; i++) {
      const s = await connect()
      expect((await emitAck(s, 'lobby:join', { code, name: `Bekleyen${i}`, avatar: 1, clientId: `c-r${i}` })).ok).toBe(true)
    }
    const extra = await connect()
    expect(await emitAck(extra, 'lobby:join', { code, name: 'Fazla', avatar: 1, clientId: 'c-extra' })).toEqual({
      ok: false,
      error: 'FULL',
    })
  })

  it('host:close notifies everyone', async () => {
    await start()
    const { host, code } = await createLobby()
    const p2 = await joinApproved(host, code)
    const pending = await connect()
    const reqState = nextEvent(host, 'lobby:state', (s) => s.host?.requests.length === 1)
    await emitAck(pending, 'lobby:join', { code, name: 'Ayşe', avatar: 2, clientId: 'c-ayse' })
    await reqState
    const closedHost = nextEvent(host, 'lobby:closed')
    const closedP2 = nextEvent(p2.sock, 'lobby:closed')
    const rejected = nextEvent(pending, 'join:rejected')
    expect(await emitAck(host, 'host:close', {})).toEqual({ ok: true })
    expect(await closedHost).toEqual({ reason: 'host_closed' })
    expect(await closedP2).toEqual({ reason: 'host_closed' })
    expect(await rejected).toEqual({ reason: 'closed' })
    expect(await health()).toEqual({ ok: true, lobbies: 0 })
  })

  it('host leaving closes the lobby', async () => {
    await start()
    const { host, code } = await createLobby()
    const p2 = await joinApproved(host, code)
    const closed = nextEvent(p2.sock, 'lobby:closed')
    expect(await emitAck(host, 'lobby:leave', {})).toEqual({ ok: true })
    expect(await closed).toEqual({ reason: 'host_closed' })
    expect(await health()).toEqual({ ok: true, lobbies: 0 })
  })
})
