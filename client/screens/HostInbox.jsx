import { useEffect, useId, useRef, useState } from 'react'
import { Avatar } from '../art/Avatar.jsx'
import { Close, Tray } from '../art/Icons.jsx'
import { Button } from '../ui/Button.jsx'
import { accusative } from '../net/turkish.js'
import { reasonLabel } from './ReportDialog.jsx'
import { useModeration } from './Moderation.jsx'

function RequestRow({ r, actions, mod }) {
  const [busy, setBusy] = useState(null)
  const act = async (kind) => {
    setBusy(kind)
    const res = await mod.run(kind === 'approve' ? actions.approve(r.requestId) : actions.reject(r.requestId))
    // On success the row disappears with the next lobby:state.
    if (!res?.ok) setBusy(null)
  }
  return (
    <li className="inbox-row">
      <div className="inbox-who">
        <Avatar id={r.avatar} size={44} />
        <span className="inbox-name">{r.name}</span>
      </div>
      <div className="inbox-btns">
        <Button size="sm" busy={busy === 'approve'} disabled={!!busy} onClick={() => act('approve')}>
          Kabul
        </Button>
        <Button size="sm" variant="ghost" busy={busy === 'reject'} disabled={!!busy} onClick={() => act('reject')}>
          Reddet
        </Button>
      </div>
    </li>
  )
}

function ReportRow({ r, view, actions, mod }) {
  const [busy, setBusy] = useState(null)
  const target = view.players.find((p) => p.id === r.targetId) ?? { id: r.targetId, name: r.targetName }
  const dismiss = async () => {
    setBusy('dismiss')
    const res = await mod.run(actions.dismissReport(r.reportId))
    if (!res?.ok) setBusy(null)
  }
  const kick = async () => {
    setBusy('kick')
    const res = await mod.kick(target)
    if (!res?.ok) setBusy(null)
  }
  return (
    <li className="inbox-row inbox-report">
      <p className="report-line">
        <b>{r.reporterName}</b>, <b>{accusative(r.targetName)}</b> raporladı:{' '}
        <span className="reason-chip">{reasonLabel(r.reason)}</span>
      </p>
      {r.partText && <p className="quote">“{r.partText}”</p>}
      <div className="inbox-btns">
        <Button size="sm" variant="ghost" busy={busy === 'dismiss'} disabled={!!busy} onClick={dismiss}>
          Yoksay
        </Button>
        <Button size="sm" variant="secondary" busy={busy === 'kick'} disabled={!!busy} onClick={kick}>
          At
        </Button>
        <Button size="sm" variant="danger" disabled={!!busy} onClick={() => mod.ban(target)}>
          Engelle
        </Button>
      </div>
    </li>
  )
}

/**
 * Host-only corner badge with the count of join requests + reports, and the panel that handles them.
 * Rendered by App next to whichever screen is showing, so it works in the lobby and during rounds.
 */
export function HostInbox({ view, actions }) {
  const mod = useModeration()
  const uid = useId()
  const [open, setOpen] = useState(false)
  const [bump, setBump] = useState(0)
  const btn = useRef(null)
  const wrap = useRef(null)
  const requests = view.host?.requests ?? []
  const reports = view.host?.reports ?? []
  const count = requests.length + reports.length

  // New join request: bounce the badge and announce who is knocking.
  const seen = useRef(null)
  const reqKey = requests.map((r) => r.requestId).join('|')
  const repKey = reports.map((r) => r.reportId).join('|')
  useEffect(() => {
    const prev = seen.current
    seen.current = { req: new Set(requests.map((r) => r.requestId)), rep: new Set(reports.map((r) => r.reportId)) }
    if (!prev) {
      if (count > 0) setBump((b) => b + 1)
      return
    }
    const newReq = requests.filter((r) => !prev.req.has(r.requestId))
    const newRep = reports.filter((r) => !prev.rep.has(r.reportId))
    if (newReq.length || newRep.length) setBump((b) => b + 1)
    if (!open) {
      if (newReq.length === 1) mod.notify(`${newReq[0].name} katılmak istiyor.`, 'info')
      else if (newReq.length > 1) mod.notify(`${newReq.length} kişi katılmak istiyor.`, 'info')
      else if (newRep.length) mod.notify('Yeni bir rapor var.', 'info')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reqKey, repKey])

  // Esc and clicks outside close the panel; focus goes back to the badge on Esc.
  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key === 'Escape' && !document.querySelector('.dialog-backdrop')) {
        setOpen(false)
        btn.current?.focus()
      }
    }
    const onDown = (e) => {
      if (wrap.current?.contains(e.target) || e.target.closest?.('.dialog-backdrop')) return
      setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [open])

  if (!view.me?.isHost || !view.host) return null

  const label = count === 0 ? 'Gelen kutusu, boş' : `Gelen kutusu, ${count} yeni`
  return (
    <div className="inbox" ref={wrap}>
      <button
        ref={btn}
        type="button"
        className={`inbox-btn ${count ? 'has-items' : ''}`}
        aria-expanded={open}
        aria-controls={`${uid}-panel`}
        aria-label={label}
        onClick={() => setOpen((o) => !o)}
      >
        <span key={bump} className={bump ? 'inbox-bump' : undefined}>
          <Tray size={30} />
        </span>
        {count > 0 && (
          <span className="inbox-count" aria-hidden="true">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>
      {open && (
        <section id={`${uid}-panel`} className="inbox-panel" aria-label="Gelen kutusu">
          <div className="inbox-head">
            <h2 className="inbox-title">Gelen kutusu</h2>
            <button
              type="button"
              className="icon-btn"
              aria-label="Kapat"
              onClick={() => {
                setOpen(false)
                btn.current?.focus()
              }}
            >
              <Close />
            </button>
          </div>
          {count === 0 && <p className="inbox-empty">Şimdilik bir şey yok. Katılma istekleri ve raporlar burada görünür.</p>}
          {requests.length > 0 && (
            <>
              <h3 className="inbox-sub">
                Katılmak isteyenler <span className="inbox-sub-n">{requests.length}</span>
              </h3>
              <ul className="inbox-list">
                {requests.map((r) => (
                  <RequestRow key={r.requestId} r={r} actions={actions} mod={mod} />
                ))}
              </ul>
            </>
          )}
          {reports.length > 0 && (
            <>
              <h3 className="inbox-sub">
                Raporlar <span className="inbox-sub-n">{reports.length}</span>
              </h3>
              <ul className="inbox-list">
                {reports.map((r) => (
                  <ReportRow key={r.reportId} r={r} view={view} actions={actions} mod={mod} />
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  )
}

export default HostInbox
