const CLIENT_KEY = '2k4n:clientId'
const SESSION_KEY = '2k4n:session'

let memoryClientId = null

function randomId() {
  if (globalThis.crypto?.randomUUID) {
    try {
      return crypto.randomUUID()
    } catch {
      // randomUUID needs a secure context; fall through.
    }
  }
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

export function getClientId() {
  try {
    let id = localStorage.getItem(CLIENT_KEY)
    if (!id) {
      id = randomId()
      localStorage.setItem(CLIENT_KEY, id)
    }
    return id
  } catch {
    if (!memoryClientId) memoryClientId = randomId()
    return memoryClientId
  }
}

export function saveSession({ code, sessionToken }) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ code, sessionToken }))
  } catch {
    // Storage unavailable: the session just won't survive a reload.
  }
}

export function loadSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const s = JSON.parse(raw)
    if (typeof s?.code === 'string' && typeof s?.sessionToken === 'string') {
      return { code: s.code, sessionToken: s.sessionToken }
    }
  } catch {
    // ignore
  }
  return null
}

export function clearSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // ignore
  }
}
