import express from 'express'
import { createServer } from 'node:http'
import path from 'node:path'
import { Server } from 'socket.io'
import { LobbyManager } from './game/manager.js'
import { createLimiter } from './rateLimit.js'
import { registerSocketHandlers } from './socket.js'

const TEN_MIN = 10 * 60_000

export const SECURITY_HEADERS = Object.freeze({
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
})

export function createApp({ distDir, now = Date.now } = {}) {
  const root = path.resolve(distDir ?? 'dist')
  const app = express()
  app.disable('x-powered-by')

  app.use((_req, res, next) => {
    res.set(SECURITY_HEADERS)
    next()
  })

  app.use((req, res, next) => {
    if (req.path === '/2k4n' && (req.method === 'GET' || req.method === 'HEAD')) {
      res.redirect(301, '/2k4n/')
      return
    }
    next()
  })

  let hooks = null
  const manager = new LobbyManager({
    now,
    onClose: (code, reason) => hooks?.onClose(code, reason),
    onRoundEnd: (code) => hooks?.broadcast(code),
    onChange: (code) => hooks?.broadcast(code),
  })

  app.get('/2k4n/health', (_req, res) => {
    res.json({ ok: true, lobbies: manager.count() })
  })

  app.use(
    '/2k4n',
    express.static(root, {
      index: 'index.html',
      redirect: false,
      fallthrough: true,
      setHeaders(res, filePath) {
        const rel = path.relative(root, filePath)
        if (rel === 'index.html') res.setHeader('Cache-Control', 'no-cache')
        else if (rel.startsWith('assets' + path.sep)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
      },
    }),
  )

  app.use((_req, res) => {
    res.status(404).type('text/plain').send('Not Found')
  })

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    const status = Number.isInteger(err?.status) && err.status >= 400 && err.status < 600 ? err.status : 500
    res.status(status).type('text/plain').send(status === 500 ? 'Internal Server Error' : 'Bad Request')
  })

  const httpServer = createServer(app)
  const io = new Server(httpServer, {
    path: '/2k4n/socket.io',
    serveClient: false,
    maxHttpBufferSize: 4096,
  })
  io.engine.on('headers', (headers) => {
    Object.assign(headers, SECURITY_HEADERS)
  })

  const limiters = {
    joinIp: createLimiter({ limit: 30, windowMs: TEN_MIN, blockMs: TEN_MIN, now }),
    joinClient: createLimiter({ limit: 10, windowMs: TEN_MIN, blockMs: TEN_MIN, now }),
    createIp: createLimiter({ limit: 20, windowMs: TEN_MIN, blockMs: TEN_MIN, now }),
    // Failed resumes only (valid resumes never touch a limiter). Generous: a whole school can
    // hold stale sessions after a lobby closes or a deploy.
    resumeIp: createLimiter({ limit: 200, windowMs: TEN_MIN, blockMs: TEN_MIN, now }),
  }
  hooks = registerSocketHandlers(io, manager, limiters)

  return {
    httpServer,
    io,
    manager,
    listen(port) {
      return new Promise((resolve, reject) => {
        httpServer.once('error', reject)
        httpServer.listen(port, () => {
          httpServer.off('error', reject)
          manager.start()
          resolve(httpServer.address().port)
        })
      })
    },
    close() {
      manager.stop()
      return new Promise((resolve) => {
        io.close(() => resolve())
      })
    },
  }
}
