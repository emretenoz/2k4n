import { GameError } from './game/errors.js'

const CODE_RE = /^\d{8}$/
const MAX_ID_LEN = 100

const fail = (code) => {
  throw new GameError(code)
}

const isPlainObject = (v) => {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return false
  const proto = Object.getPrototypeOf(v)
  return proto === Object.prototype || proto === null
}

const str = (v) => {
  if (typeof v !== 'string' || v.length > MAX_ID_LEN * 4) fail('BAD_REQUEST')
  return v
}
const id = (v) => {
  if (typeof v !== 'string' || !v || v.length > MAX_ID_LEN) fail('BAD_REQUEST')
  return v
}

// Traefik in front: trust only the first X-Forwarded-For value. Used only as an in-memory limiter key.
export function clientIp(socket) {
  const xff = socket.handshake.headers['x-forwarded-for']
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim()
  return socket.handshake.address
}

const getOrCreate = (map, key) => {
  let m = map.get(key)
  if (!m) map.set(key, (m = new Map()))
  return m
}

export function registerSocketHandlers(io, manager, limiters) {
  const playerOf = new Map() // socketId -> { code, playerId }
  const requestOf = new Map() // socketId -> { code, requestId }
  const lobbyPlayers = new Map() // code -> Map(playerId -> socketId)
  const lobbyRequests = new Map() // code -> Map(requestId -> socketId)

  const sockById = (sid) => io.sockets.sockets.get(sid)

  function mapPlayer(sid, code, playerId) {
    playerOf.set(sid, { code, playerId })
    getOrCreate(lobbyPlayers, code).set(playerId, sid)
  }
  function unmapPlayer(sid) {
    const m = playerOf.get(sid)
    if (!m) return null
    playerOf.delete(sid)
    const lp = lobbyPlayers.get(m.code)
    if (lp?.get(m.playerId) === sid) lp.delete(m.playerId)
    if (lp?.size === 0) lobbyPlayers.delete(m.code)
    return m
  }
  function mapRequest(sid, code, requestId) {
    requestOf.set(sid, { code, requestId })
    getOrCreate(lobbyRequests, code).set(requestId, sid)
  }
  function unmapRequest(sid) {
    const m = requestOf.get(sid)
    if (!m) return null
    requestOf.delete(sid)
    const lr = lobbyRequests.get(m.code)
    lr?.delete(m.requestId)
    if (lr?.size === 0) lobbyRequests.delete(m.code)
    return m
  }
  // Drop requester mappings whose request no longer exists (e.g. replaced by a newer request).
  function pruneRequests(lobby) {
    const lr = lobbyRequests.get(lobby.code)
    if (!lr) return
    for (const [requestId, sid] of [...lr]) if (!lobby.requests.has(requestId)) unmapRequest(sid)
  }

  function broadcast(code) {
    const lobby = manager.get(code)
    const lp = lobbyPlayers.get(code)
    if (!lobby || !lp) return
    const t = manager.now()
    for (const [playerId, sid] of lp) {
      if (!lobby.hasPlayer(playerId)) continue
      sockById(sid)?.emit('lobby:state', lobby.viewFor(playerId, t))
    }
  }

  // After an answer or a player leaving: end the round early if nothing is left to wait for.
  function broadcastOrEndRound(lobby, code) {
    if (lobby.allSubmitted()) manager.endRoundNow(code)
    else broadcast(code)
  }

  function onClose(code, reason) {
    for (const sid of [...(lobbyPlayers.get(code)?.values() ?? [])]) {
      unmapPlayer(sid)
      sockById(sid)?.emit('lobby:closed', { reason })
    }
    for (const sid of [...(lobbyRequests.get(code)?.values() ?? [])]) {
      unmapRequest(sid)
      sockById(sid)?.emit('join:rejected', { reason: 'closed' })
    }
    lobbyPlayers.delete(code)
    lobbyRequests.delete(code)
  }

  function removePlayerSocket(code, playerId, banned) {
    const sid = lobbyPlayers.get(code)?.get(playerId)
    if (!sid) return
    unmapPlayer(sid)
    const s = sockById(sid)
    if (!s) return
    s.emit('player:removed', { banned })
    s.disconnect(true)
  }

  const logError = (event, err) => console.error('[2k4n] handler error', event, err?.message)

  io.on('connection', (socket) => {
    const ip = clientIp(socket)
    const sid = socket.id

    // Every event: payload must be a plain object, ack must be a function. Handlers may
    // queue post-ack work via `after` (broadcasts), so the ack reaches the client first.
    const on = (event, handler) => {
      socket.on(event, (payload, ack) => {
        if (typeof ack !== 'function') return
        const queue = []
        try {
          if (!isPlainObject(payload)) fail('BAD_REQUEST')
          const res = handler(payload, (fn) => queue.push(fn)) ?? {}
          ack({ ok: true, ...res })
        } catch (err) {
          if (err instanceof GameError) ack({ ok: false, error: err.code })
          else {
            logError(event, err)
            ack({ ok: false, error: 'BAD_REQUEST' })
          }
          return
        }
        for (const fn of queue) {
          try {
            fn()
          } catch (err) {
            if (!(err instanceof GameError)) logError(event, err)
          }
        }
      })
    }

    const requireFree = () => {
      if (playerOf.has(sid) || requestOf.has(sid)) fail('BAD_REQUEST')
    }
    const checkBlocked = (clientId) => {
      if (limiters.joinIp.blocked(ip) || limiters.joinClient.blocked(clientId)) fail('RATE_LIMITED')
    }
    // A failed join attempt: counts against IP and clientId.
    const failedAttempt = (clientId) => {
      const a = limiters.joinIp.hit(ip)
      const b = limiters.joinClient.hit(clientId)
      fail(a && b ? 'NOT_FOUND' : 'RATE_LIMITED')
    }
    const ctx = () => {
      const m = playerOf.get(sid)
      if (!m) fail('BAD_REQUEST')
      const lobby = manager.get(m.code)
      if (!lobby || !lobby.hasPlayer(m.playerId)) fail('NOT_FOUND')
      return { lobby, code: m.code, me: m.playerId, now: manager.now() }
    }

    on('lobby:create', (p, after) => {
      requireFree()
      const name = str(p.name)
      const clientId = id(p.clientId)
      // Only successful creates count (a rejected name must not use a classroom's shared budget).
      if (limiters.createIp.blocked(ip)) fail('RATE_LIMITED')
      const lobby = manager.create({ name, avatar: p.avatar, clientId })
      limiters.createIp.hit(ip)
      const host = lobby.getPlayer(lobby.hostId)
      mapPlayer(sid, lobby.code, host.id)
      after(() => broadcast(lobby.code))
      return { code: lobby.code, playerId: host.id, sessionToken: host.sessionToken }
    })

    on('lobby:join', (p, after) => {
      requireFree()
      const code = str(p.code)
      const name = str(p.name)
      const clientId = id(p.clientId)
      checkBlocked(clientId)
      const lobby = CODE_RE.test(code) ? manager.get(code) : undefined
      if (!lobby) failedAttempt(clientId)
      const requestId = lobby.addRequest({ name, avatar: p.avatar, clientId }, manager.now())
      pruneRequests(lobby)
      mapRequest(sid, code, requestId)
      after(() => broadcast(code))
      return { requestId }
    })

    on('lobby:resume', (p, after) => {
      requireFree()
      const code = str(p.code)
      const token = id(p.sessionToken)
      // A valid code + 122-bit token is never rate limited (a shared school IP may be join-blocked).
      // Failed resumes are not a code oracle (same NOT_FOUND either way), so they count only
      // against their own generous per-IP limiter, never the join budget.
      const lobby = CODE_RE.test(code) ? manager.get(code) : undefined
      const player = lobby?.playerBySession(token)
      if (!player) fail(limiters.resumeIp.hit(ip) ? 'NOT_FOUND' : 'RATE_LIMITED')
      const oldSid = lobbyPlayers.get(code)?.get(player.id)
      if (oldSid && oldSid !== sid) {
        unmapPlayer(oldSid)
        sockById(oldSid)?.disconnect(true)
      }
      lobby.setConnected(player.id, true, manager.now())
      mapPlayer(sid, code, player.id)
      after(() => broadcast(code))
      return { playerId: player.id }
    })

    on('lobby:leave', (_p, after) => {
      const { lobby, code, me, now } = ctx()
      unmapPlayer(sid)
      if (me === lobby.hostId) {
        manager.close(code, 'host_closed')
        return
      }
      lobby.removePlayer(me)
      lobby.touch(now)
      if (lobby.playerCount() === 0) manager.close(code, 'empty')
      else after(() => broadcastOrEndRound(lobby, code))
    })

    on('host:approve', (p, after) => {
      const { lobby, code, me, now } = ctx()
      const requestId = id(p.requestId)
      const reqSid = lobbyRequests.get(code)?.get(requestId)
      let result
      try {
        result = lobby.approve(me, requestId, now)
      } catch (err) {
        if (err instanceof GameError && err.code === 'BANNED') {
          lobby.removeRequest(requestId)
          if (reqSid) {
            unmapRequest(reqSid)
            sockById(reqSid)?.emit('join:rejected', { reason: 'banned' })
          }
          broadcast(code) // the ack is an error, so the post-ack queue is skipped
        }
        throw err
      }
      const { player, sessionToken } = result
      const reqSock = reqSid ? sockById(reqSid) : null
      if (reqSid) unmapRequest(reqSid)
      if (reqSock?.connected) {
        mapPlayer(reqSid, code, player.id)
        reqSock.emit('join:approved', { code, playerId: player.id, sessionToken })
      } else {
        lobby.setConnected(player.id, false, now)
      }
      after(() => broadcast(code))
    })

    on('host:reject', (p, after) => {
      const { lobby, code, me, now } = ctx()
      const requestId = id(p.requestId)
      lobby.reject(me, requestId, now)
      const reqSid = lobbyRequests.get(code)?.get(requestId)
      if (reqSid) {
        unmapRequest(reqSid)
        sockById(reqSid)?.emit('join:rejected', { reason: 'rejected' })
      }
      after(() => broadcast(code))
    })

    on('host:settings', (p, after) => {
      const { lobby, code, me, now } = ctx()
      lobby.setSettings(me, { roundSeconds: p.roundSeconds }, now)
      after(() => broadcast(code))
    })

    for (const [event, banned] of [['host:kick', false], ['host:ban', true]]) {
      on(event, (p, after) => {
        const { lobby, code, me, now } = ctx()
        const playerId = id(p.playerId)
        if (banned) lobby.ban(me, playerId, now)
        else lobby.kick(me, playerId, now)
        removePlayerSocket(code, playerId, banned)
        after(() => broadcastOrEndRound(lobby, code))
      })
    }

    on('host:dismissReport', (p, after) => {
      const { lobby, code, me, now } = ctx()
      lobby.dismissReport(me, id(p.reportId), now)
      after(() => broadcast(code))
    })

    on('host:close', () => {
      const { lobby, code, me } = ctx()
      if (me !== lobby.hostId) fail('NOT_HOST')
      manager.close(code, 'host_closed')
    })

    on('round:start', (_p, after) => {
      const { lobby, code, me, now } = ctx()
      lobby.startRound(me, now)
      manager.scheduleRoundEnd(code)
      after(() => broadcast(code))
    })

    on('round:toLobby', (_p, after) => {
      const { lobby, code, me, now } = ctx()
      lobby.backToLobby(me, now)
      after(() => broadcast(code))
    })

    on('round:answer', (p, after) => {
      const { lobby, code, me, now } = ctx()
      lobby.submitAnswer(me, id(p.questionId), str(p.text), now)
      after(() => broadcastOrEndRound(lobby, code))
    })

    on('report:create', (p, after) => {
      const { lobby, code, me, now } = ctx()
      const questionId = p.questionId === undefined || p.questionId === null ? undefined : id(p.questionId)
      lobby.report(me, { targetPlayerId: id(p.targetPlayerId), reason: id(p.reason), questionId }, now)
      after(() => broadcast(code))
    })

    socket.on('disconnect', () => {
      try {
        const pm = unmapPlayer(sid)
        if (pm) {
          manager.get(pm.code)?.setConnected(pm.playerId, false, manager.now())
          broadcast(pm.code)
        }
        const rm = unmapRequest(sid)
        if (rm) {
          manager.get(rm.code)?.removeRequest(rm.requestId)
          broadcast(rm.code)
        }
      } catch (err) {
        logError('disconnect', err)
      }
    })
  })

  return { broadcast, onClose }
}
