// Client mirrors of server lobby rules (server/game/lobby.js).

export const MIN_PLAYERS = 2

/**
 * The round's end on this device's clock. Device clocks can be off by minutes, so instead of
 * comparing the server's `endsAt` with `Date.now()` we count the server's `msLeft` from the
 * moment the state arrived (`receivedAt`, local clock). Falls back to `endsAt` for old views.
 */
export function roundDeadline(round, receivedAt) {
  if (round && typeof round.msLeft === 'number' && typeof receivedAt === 'number') {
    return receivedAt + round.msLeft
  }
  return round?.endsAt ?? 0
}

/** The server starts a round only with at least 2 connected players. */
export function canStart(players) {
  return (players ?? []).filter((p) => p.connected).length >= MIN_PLAYERS
}
