import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { LobbyManager } from '../../server/game/manager.js'
import { createCodeGenerator } from '../../server/game/codes.js'

const host = { name: 'Ali', avatar: 0, clientId: 'c-host' }
const now = () => Date.now()
const errCode = (fn) => {
  try {
    fn()
  } catch (e) {
    return e.code
  }
  return null
}

let manager
let onClose
let onRoundEnd
let onChange
const mk = (opts = {}) => {
  onClose = vi.fn()
  onRoundEnd = vi.fn()
  onChange = vi.fn()
  manager = new LobbyManager({ now, onClose, onRoundEnd, onChange, ...opts })
  return manager
}
const join = (lobby, name, n = 1) => {
  const id = lobby.addRequest({ name, avatar: n % 12, clientId: `c-${name}-${n}` }, Date.now())
  return lobby.approve(lobby.hostId, id, Date.now()).player
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  manager?.stop()
  vi.useRealTimers()
})

describe('LobbyManager', () => {
  it('create respects maxLobbies', () => {
    mk({ maxLobbies: 1 })
    manager.create(host)
    expect(errCode(() => manager.create({ ...host, clientId: 'x' }))).toBe('TOO_MANY_LOBBIES')
    expect(manager.count()).toBe(1)
  })

  it('create returns a registered lobby', () => {
    mk()
    const l = manager.create(host)
    expect(manager.get(l.code)).toBe(l)
    expect(l.code).toMatch(/^\d{8}$/)
  })

  it('closes idle lobby after 30 min', () => {
    mk()
    manager.start()
    const { code } = manager.create(host)
    vi.advanceTimersByTime(30 * 60_000 - 5_000)
    expect(manager.get(code)).toBeDefined()
    vi.advanceTimersByTime(10_000)
    expect(onClose).toHaveBeenCalledWith(code, 'idle')
    expect(manager.get(code)).toBeUndefined()
  })

  it('closes when host disconnected 60s', () => {
    mk()
    manager.start()
    const l = manager.create(host)
    join(l, 'Veli')
    l.setConnected(l.hostId, false, Date.now())
    vi.advanceTimersByTime(59_000)
    expect(manager.get(l.code)).toBeDefined()
    vi.advanceTimersByTime(7_000)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledWith(l.code, 'host_left')
    expect(manager.get(l.code)).toBeUndefined()
  })

  it('round ends automatically at endsAt', () => {
    mk()
    const l = manager.create(host)
    const v = join(l, 'Veli')
    l.startRound(l.hostId, Date.now())
    manager.scheduleRoundEnd(l.code)
    vi.advanceTimersByTime(59_999)
    expect(l.phase).toBe('writing')
    expect(onRoundEnd).not.toHaveBeenCalled()
    vi.advanceTimersByTime(2)
    expect(onRoundEnd).toHaveBeenCalledWith(l.code)
    expect(l.phase).toBe('reveal')
    expect(v).toBeTruthy()
  })

  it('endRoundNow ends early and onRoundEnd fires once', () => {
    mk()
    const l = manager.create(host)
    join(l, 'Veli')
    l.startRound(l.hostId, Date.now())
    manager.scheduleRoundEnd(l.code)
    vi.advanceTimersByTime(10_000)
    manager.endRoundNow(l.code)
    expect(l.phase).toBe('reveal')
    expect(onRoundEnd).toHaveBeenCalledTimes(1)
    manager.endRoundNow(l.code)
    vi.advanceTimersByTime(120_000)
    expect(onRoundEnd).toHaveBeenCalledTimes(1)
  })

  it('rescheduling clears the previous round timer', () => {
    mk()
    const l = manager.create(host)
    join(l, 'Veli')
    l.startRound(l.hostId, Date.now())
    manager.scheduleRoundEnd(l.code)
    manager.endRoundNow(l.code)
    l.backToLobby(l.hostId, Date.now())
    l.startRound(l.hostId, Date.now())
    manager.scheduleRoundEnd(l.code)
    vi.advanceTimersByTime(61_000)
    expect(onRoundEnd).toHaveBeenCalledTimes(2)
  })

  it('close clears round timer, calls onClose once, unknown code is no-op', () => {
    mk()
    const l = manager.create(host)
    join(l, 'Veli')
    l.startRound(l.hostId, Date.now())
    manager.scheduleRoundEnd(l.code)
    manager.close(l.code, 'host_closed')
    manager.close(l.code, 'host_closed')
    manager.close('99999999', 'x')
    expect(onClose).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(120_000)
    expect(onRoundEnd).not.toHaveBeenCalled()
  })

  it('closed code is never reissued', () => {
    const seq = [5, 5, 7]
    const codes = createCodeGenerator({ randomInt: () => seq.shift() })
    mk({ codes })
    const a = manager.create(host)
    manager.close(a.code, 'host_closed')
    const b = manager.create(host)
    expect(a.code).toBe('00000005')
    expect(b.code).toBe('00000007')
  })

  it('sweep removes a player disconnected 60s and calls onChange', () => {
    mk()
    manager.start()
    const l = manager.create(host)
    const v = join(l, 'Veli')
    l.setConnected(v.id, false, Date.now())
    vi.advanceTimersByTime(55_000)
    expect(l.hasPlayer(v.id)).toBe(true)
    vi.advanceTimersByTime(10_000)
    expect(l.hasPlayer(v.id)).toBe(false)
    expect(onChange).toHaveBeenCalledWith(l.code)
    expect(manager.get(l.code)).toBeDefined()
  })

  it('a throwing onClose does not stop the sweep of other lobbies', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    mk({ onClose: vi.fn(() => { throw new Error('boom') }) })
    const a = manager.create(host)
    const b = manager.create({ ...host, clientId: 'c2' })
    vi.advanceTimersByTime(30 * 60_000 + 1)
    expect(() => manager.sweep()).not.toThrow()
    expect(manager.get(a.code)).toBeUndefined()
    expect(manager.get(b.code)).toBeUndefined()
    expect(spy).toHaveBeenCalledWith('[2k4n] manager callback error', 'boom')
    spy.mockRestore()
  })

  it('a throwing onRoundEnd does not throw out of the timer', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    mk({ onRoundEnd: vi.fn(() => { throw new Error('boom') }) })
    const l = manager.create(host)
    join(l, 'Veli')
    l.startRound(l.hostId, Date.now())
    manager.scheduleRoundEnd(l.code)
    expect(() => vi.advanceTimersByTime(61_000)).not.toThrow()
    expect(l.phase).toBe('reveal')
    spy.mockRestore()
  })
})
