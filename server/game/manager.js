import { Lobby } from './lobby.js'
import { createCodeGenerator } from './codes.js'
import { GameError } from './errors.js'

const SWEEP_MS = 5_000
const DISCONNECT_MS = 60_000
const IDLE_MS = 30 * 60_000

export class LobbyManager {
  #lobbies = new Map()
  #roundTimers = new Map()
  #sweepTimer = null

  constructor({
    maxLobbies = 500,
    now = Date.now,
    onClose = () => {},
    onRoundEnd = () => {},
    onChange = () => {},
    codes = createCodeGenerator(),
  } = {}) {
    this.maxLobbies = maxLobbies
    this.now = now
    this.onClose = onClose
    this.onRoundEnd = onRoundEnd
    this.onChange = onChange
    this.codes = codes
  }

  create(host) {
    if (this.#lobbies.size >= this.maxLobbies) throw new GameError('TOO_MANY_LOBBIES')
    const lobby = new Lobby({ code: this.codes.next(), host, now: this.now() })
    this.#lobbies.set(lobby.code, lobby)
    return lobby
  }

  #safe(fn, ...args) {
    try {
      fn(...args)
    } catch (err) {
      console.error('[2k4n] manager callback error', err?.message)
    }
  }

  get(code) { return this.#lobbies.get(code) }
  count() { return this.#lobbies.size }

  #clearRoundTimer(code) {
    const t = this.#roundTimers.get(code)
    if (t !== undefined) clearTimeout(t)
    this.#roundTimers.delete(code)
  }

  close(code, reason) {
    if (!this.#lobbies.has(code)) return
    this.#clearRoundTimer(code)
    this.#lobbies.delete(code)
    this.#safe(this.onClose, code, reason)
  }

  scheduleRoundEnd(code) {
    this.#clearRoundTimer(code)
    const lobby = this.#lobbies.get(code)
    if (!lobby || lobby.phase !== 'writing') return
    const delay = Math.max(0, lobby.round.endsAt - this.now())
    this.#roundTimers.set(code, setTimeout(() => {
      try {
        this.endRoundNow(code)
      } catch (err) {
        console.error('[2k4n] manager callback error', err?.message)
      }
    }, delay))
  }

  endRoundNow(code) {
    this.#clearRoundTimer(code)
    const lobby = this.#lobbies.get(code)
    if (!lobby || lobby.phase !== 'writing') return
    lobby.endRound()
    this.#safe(this.onRoundEnd, code)
  }

  sweep() {
    const t = this.now()
    for (const lobby of [...this.#lobbies.values()]) {
      try {
        this.#sweepLobby(lobby, t)
      } catch (err) {
        console.error('[2k4n] manager callback error', err?.message)
      }
    }
  }

  #sweepLobby(lobby, t) {
    const host = lobby.getPlayer(lobby.hostId)
    if (host && !host.connected && t - host.disconnectedAt >= DISCONNECT_MS) {
      this.close(lobby.code, 'host_left')
      return
    }
    let removed = false
    for (const p of [...lobby.players.values()]) {
      if (p.id === lobby.hostId) continue
      if (!p.connected && t - p.disconnectedAt >= DISCONNECT_MS) {
        lobby.removePlayer(p.id)
        removed = true
      }
    }
    if (lobby.playerCount() === 0) {
      this.close(lobby.code, 'empty')
      return
    }
    if (t - lobby.lastActivity >= IDLE_MS) {
      this.close(lobby.code, 'idle')
      return
    }
    if (removed) this.#safe(this.onChange, lobby.code)
  }

  start() {
    if (this.#sweepTimer) return
    this.#sweepTimer = setInterval(() => this.sweep(), SWEEP_MS)
    this.#sweepTimer.unref?.()
  }

  stop() {
    if (this.#sweepTimer) clearInterval(this.#sweepTimer)
    this.#sweepTimer = null
    for (const t of this.#roundTimers.values()) clearTimeout(t)
    this.#roundTimers.clear()
  }
}
