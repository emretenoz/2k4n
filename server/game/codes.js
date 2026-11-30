import { randomInt as cryptoRandomInt } from 'node:crypto'

export function createCodeGenerator({ randomInt = cryptoRandomInt } = {}) {
  const issued = new Set()
  return {
    next() {
      for (;;) {
        const code = String(randomInt(0, 100_000_000)).padStart(8, '0')
        if (!issued.has(code)) {
          issued.add(code)
          return code
        }
      }
    },
  }
}
