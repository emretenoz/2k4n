export const ERROR_CODES = Object.freeze({
  NOT_FOUND: 'NOT_FOUND',
  FULL: 'FULL',
  BANNED: 'BANNED',
  NAME_TAKEN: 'NAME_TAKEN',
  BAD_NAME: 'BAD_NAME',
  BAD_ANSWER: 'BAD_ANSWER',
  PROFANITY: 'PROFANITY',
  RATE_LIMITED: 'RATE_LIMITED',
  NOT_HOST: 'NOT_HOST',
  BAD_PHASE: 'BAD_PHASE',
  NOT_ASSIGNED: 'NOT_ASSIGNED',
  TOO_FEW_PLAYERS: 'TOO_FEW_PLAYERS',
  TOO_MANY_LOBBIES: 'TOO_MANY_LOBBIES',
  BAD_REQUEST: 'BAD_REQUEST',
})

export class GameError extends Error {
  constructor(code, message) {
    super(message ?? code)
    this.name = 'GameError'
    this.code = code
  }
}
