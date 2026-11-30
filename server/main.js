import path from 'node:path'
import { createApp } from './app.js'

const port = Number(process.env.PORT ?? 4190)
const distDir = path.resolve(process.cwd(), process.env.DIST_DIR ?? './dist')

const app = createApp({ distDir })
const actualPort = await app.listen(port)
console.log(`[2k4n] listening on ${actualPort}`)

let stopping = false
function shutdown() {
  if (stopping) return
  stopping = true
  app.io.emit('lobby:closed', { reason: 'shutdown' })
  setTimeout(() => {
    app
      .close()
      .catch(() => {})
      .finally(() => process.exit(0))
  }, 500)
}

process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
