// Client mirrors of server lobby rules (server/game/lobby.js).

export const MIN_PLAYERS = 2

/** The server starts a round only with at least 2 connected players. */
export function canStart(players) {
  return (players ?? []).filter((p) => p.connected).length >= MIN_PLAYERS
}
