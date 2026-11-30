import { useEffect, useState } from 'react'
import { Avatar } from '../art/Avatar.jsx'
import { Block, Boot, Crown, Flag } from '../art/Icons.jsx'
import { Button } from '../ui/Button.jsx'
import { Dialog } from '../ui/Dialog.jsx'

export const MAX_PLAYERS = 10

/** What `me` may do to `p`: report anyone but the host and yourself; the host may also kick/ban. */
export function playerActions(view, p) {
  const me = view.me
  if (!me || p.id === me.id) return { report: false, kick: false, ban: false }
  return { report: !p.isHost, kick: me.isHost, ban: me.isHost }
}

function PlayerMenu({ player, can, onKick, onBan, onReport, onClose }) {
  const pick = (fn) => () => {
    onClose()
    fn(player)
  }
  return (
    <Dialog title={player.name} onClose={onClose} className="player-menu">
      <div className="player-menu-art">
        <Avatar id={player.avatar} size={84} />
        {!player.connected && <span className="away-note">Bağlantısı koptu</span>}
      </div>
      <div className="menu-actions">
        {can.report && (
          <Button variant="ghost" className="btn-block" onClick={pick(onReport)}>
            <Flag /> Raporla
          </Button>
        )}
        {can.kick && (
          <Button variant="secondary" className="btn-block" onClick={pick(onKick)}>
            <Boot /> At
          </Button>
        )}
        {can.ban && (
          <Button variant="danger" className="btn-block" onClick={pick(onBan)}>
            <Block /> Engelle
          </Button>
        )}
      </div>
    </Dialog>
  )
}

function PlayerTag({ p, isMe }) {
  return (
    <>
      <span className="player-avatar">
        <Avatar id={p.avatar} size={52} />
        {p.isHost && <Crown className="player-crown" size={26} />}
      </span>
      <span className="player-text">
        <span className="player-name">{p.name}</span>
        <span className="player-meta">
          {p.isHost && <span>Oda sahibi</span>}
          {isMe && <span className="me-tag">Sen</span>}
          {!p.connected && <span className="away-note">Bağlantı koptu</span>}
        </span>
      </span>
    </>
  )
}

/**
 * Players as sticker tiles. Tapping someone opens a menu with what you may do to them.
 * Props: view (LobbyView), onKick/onBan/onReport(player), showOpenSlot (lobby: invite tile).
 */
export function PlayerList({ view, onKick, onBan, onReport, showOpenSlot = false }) {
  const [menuFor, setMenuFor] = useState(null)
  const players = view.players
  const menuPlayer = players.find((p) => p.id === menuFor) ?? null

  // The menu closes when its player leaves.
  useEffect(() => {
    if (menuFor && !menuPlayer) setMenuFor(null)
  }, [menuFor, menuPlayer])

  return (
    <>
      <ul className="player-list">
        {players.map((p) => {
          const can = playerActions(view, p)
          const isMe = p.id === view.me?.id
          const cls = `player ${p.connected ? '' : 'is-away'} ${p.isHost ? 'is-host' : ''} ${isMe ? 'is-me' : ''}`
          return (
            <li key={p.id} className="player-item">
              {can.report || can.kick ? (
                <button
                  type="button"
                  className={`${cls} is-tappable`}
                  aria-haspopup="dialog"
                  onClick={() => setMenuFor(p.id)}
                >
                  <PlayerTag p={p} isMe={isMe} />
                </button>
              ) : (
                <div className={cls}>
                  <PlayerTag p={p} isMe={isMe} />
                </div>
              )}
            </li>
          )
        })}
        {showOpenSlot && players.length < MAX_PLAYERS && (
          <li className="player-item" aria-hidden="true">
            <div className="player player-open">
              <span className="player-open-plus">+</span>
              <span className="player-open-text">Boş yer</span>
            </div>
          </li>
        )}
      </ul>
      {menuPlayer && (
        <PlayerMenu
          player={menuPlayer}
          can={playerActions(view, menuPlayer)}
          onKick={onKick}
          onBan={onBan}
          onReport={onReport}
          onClose={() => setMenuFor(null)}
        />
      )}
    </>
  )
}

export default PlayerList
