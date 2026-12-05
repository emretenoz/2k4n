import { useEffect, useMemo, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { clearSession, getClientId, loadSession, saveSession } from './identity.js'

const ACK_TIMEOUT_MS = 8000
const RESUME_RETRY_MS = 5000
const RESUME_RETRY_MAX = 3

// One socket per page, shared across renders (and StrictMode double effects).
let sharedSocket = null
function getSocket() {
  if (!sharedSocket) sharedSocket = io({ path: '/2k4n/socket.io' })
  return sharedSocket
}

// Every emit carries a payload object; the server ignores events whose payload is a function.
function emitAck(socket, event, payload = {}) {
  return new Promise((resolve) => {
    socket.timeout(ACK_TIMEOUT_MS).emit(event, payload, (err, res) => {
      if (err) resolve({ ok: false, error: 'TIMEOUT' })
      else if (res && typeof res === 'object') resolve(res)
      else resolve({ ok: false, error: 'BAD_REQUEST' })
    })
  })
}

const HOME = { status: 'home', view: null, notice: null, pending: null }

/**
 * status: 'home' | 'waiting' | 'in-lobby' | 'notice'
 * view: LobbyView | null, notice: { kind, reason } | null
 * pending: { code, name, avatar } while waiting for host approval
 * resuming: true while a saved session is being resumed
 * connected: socket connection state
 */
export function useGame() {
  const socket = getSocket()
  const stateRef = useRef(null)
  if (!stateRef.current) {
    stateRef.current = { ...HOME, resuming: loadSession() !== null, connected: socket.connected }
  }
  const [, setTick] = useState(0)
  const closingSelf = useRef(false)
  const resumeInFlight = useRef(false)
  const resumeRetries = useRef(0)
  const resumeTimer = useRef(null)

  const set = (patch) => {
    stateRef.current = { ...stateRef.current, ...patch }
    setTick((t) => t + 1)
  }
  const get = () => stateRef.current

  // With long-polling, an ack and the first lobby:state can arrive in one batch, so the state
  // event may run before the awaited ack continues. Keep the latest view and reuse it on entry.
  const viewFor = (code) => (get().view?.code === code ? get().view : null)

  const showNotice = (kind, reason = null) => {
    set({ status: 'notice', view: null, pending: null, notice: { kind, reason } })
  }

  useEffect(() => {
    async function tryResume() {
      const session = loadSession()
      if (!session || resumeInFlight.current || get().status === 'waiting') {
        if (!session && get().resuming) set({ resuming: false })
        return
      }
      resumeInFlight.current = true
      set({ resuming: get().status !== 'in-lobby' })
      const res = await emitAck(socket, 'lobby:resume', { code: session.code, sessionToken: session.sessionToken })
      resumeInFlight.current = false
      if (res.ok) {
        resumeRetries.current = 0
        if (get().status === 'home' || get().status === 'in-lobby') {
          set({ status: 'in-lobby', view: viewFor(session.code), resuming: false })
        }
        else set({ resuming: false })
        return
      }
      // Transient failure (offline, slow link, shared-IP limiter): keep the session. The next
      // `connect` retries; while still connected, retry a few times on a timer.
      if (res.error === 'TIMEOUT' || res.error === 'RATE_LIMITED') {
        set({ resuming: false })
        if (socket.connected && resumeRetries.current < RESUME_RETRY_MAX) {
          resumeRetries.current += 1
          clearTimeout(resumeTimer.current)
          resumeTimer.current = setTimeout(() => {
            const now = loadSession()
            if (now?.sessionToken === session.sessionToken && socket.connected) tryResume()
          }, RESUME_RETRY_MS)
        }
        return
      }
      clearSession()
      if (get().status === 'in-lobby') set({ ...HOME, resuming: false })
      else set({ resuming: false })
    }

    const onConnect = () => {
      set({ connected: true })
      resumeRetries.current = 0
      clearTimeout(resumeTimer.current)
      tryResume()
    }

    const onDisconnect = (reason) => {
      set({ connected: false })
      const { status } = get()
      // The server drops join requests on disconnect.
      if (status === 'waiting') showNotice('lost')
      if (reason === 'io server disconnect') {
        // Removed by the server (kick/ban already handled, or this session was opened elsewhere).
        if (status === 'in-lobby') {
          clearSession()
          set({ ...HOME })
        }
        socket.connect()
      }
    }

    const onState = (view) => {
      // receivedAt (local clock) lets the countdown use the server's msLeft, not the device clock.
      if (view && typeof view === 'object') set({ view: { ...view, receivedAt: Date.now() } })
    }

    const onApproved = ({ code, sessionToken } = {}) => {
      if (get().status !== 'waiting') return
      saveSession({ code, sessionToken })
      set({ status: 'in-lobby', view: viewFor(code), pending: null, notice: null })
    }

    const onRejected = ({ reason } = {}) => {
      if (get().status !== 'waiting') return
      if (reason === 'banned') showNotice('banned', reason)
      else if (reason === 'closed') showNotice('closed', reason)
      else showNotice('rejected', reason)
    }

    const onClosed = ({ reason } = {}) => {
      clearSession()
      if (closingSelf.current) {
        set({ ...HOME })
        return
      }
      const { status } = get()
      if (status === 'in-lobby' || status === 'waiting') showNotice('closed', reason)
    }

    const onRemoved = ({ banned } = {}) => {
      clearSession()
      showNotice(banned ? 'banned' : 'kicked')
    }

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('lobby:state', onState)
    socket.on('join:approved', onApproved)
    socket.on('join:rejected', onRejected)
    socket.on('lobby:closed', onClosed)
    socket.on('player:removed', onRemoved)
    if (socket.connected) onConnect()

    return () => {
      clearTimeout(resumeTimer.current)
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('lobby:state', onState)
      socket.off('join:approved', onApproved)
      socket.off('join:rejected', onRejected)
      socket.off('lobby:closed', onClosed)
      socket.off('player:removed', onRemoved)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket])

  const actions = useMemo(() => {
    const emit = (event, payload) => emitAck(socket, event, payload)
    return {
      async create(name, avatar) {
        const res = await emit('lobby:create', { name, avatar, clientId: getClientId() })
        if (res.ok) {
          saveSession({ code: res.code, sessionToken: res.sessionToken })
          set({ status: 'in-lobby', view: viewFor(res.code), notice: null, pending: null })
        }
        return res
      },
      async join(code, name, avatar) {
        const res = await emit('lobby:join', { code, name, avatar, clientId: getClientId() })
        if (res.ok) set({ status: 'waiting', view: null, notice: null, pending: { code, name, avatar } })
        return res
      },
      async leave() {
        if (get().status === 'waiting') {
          // There is no "cancel request" event: the server drops the request when the socket goes away.
          set({ ...HOME })
          socket.disconnect()
          socket.connect()
          return { ok: true }
        }
        const res = await emit('lobby:leave', {})
        clearSession()
        set({ ...HOME })
        return res
      },
      async close() {
        closingSelf.current = true
        const res = await emit('host:close', {})
        closingSelf.current = false
        if (res.ok) {
          clearSession()
          set({ ...HOME })
        }
        return res
      },
      home() {
        set({ ...HOME })
      },
      approve: (requestId) => emit('host:approve', { requestId }),
      reject: (requestId) => emit('host:reject', { requestId }),
      setSeconds: (roundSeconds) => emit('host:settings', { roundSeconds }),
      kick: (playerId) => emit('host:kick', { playerId }),
      ban: (playerId) => emit('host:ban', { playerId }),
      dismissReport: (reportId) => emit('host:dismissReport', { reportId }),
      start: () => emit('round:start', {}),
      toLobby: () => emit('round:toLobby', {}),
      answer: (questionId, text) => emit('round:answer', { questionId, text }),
      report: (targetPlayerId, reason, questionId) =>
        emit('report:create', questionId ? { targetPlayerId, reason, questionId } : { targetPlayerId, reason }),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket])

  const s = stateRef.current
  return {
    status: s.status,
    view: s.view,
    notice: s.notice,
    pending: s.pending,
    resuming: s.resuming,
    connected: s.connected,
    actions,
  }
}
