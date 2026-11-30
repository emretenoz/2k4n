import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../ui/Button.jsx'
import { Dialog } from '../ui/Dialog.jsx'
import { ReportDialog } from './ReportDialog.jsx'
import { errorText } from '../net/messages.js'

/*
 * Lobby-wide tools that live outside any one screen, so the lobby and the round screens share them:
 * the confirm dialog, the report dialog, kick/ban, and one aria-live toast for action results.
 */
const ModerationContext = createContext(null)

export function useModeration() {
  const ctx = useContext(ModerationContext)
  if (!ctx) throw new Error('useModeration needs <ModerationProvider>')
  return ctx
}

function ConfirmDialog({ title, body, confirmLabel, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const cancel = useRef(null)
  const go = async () => {
    setBusy(true)
    setError('')
    const res = await onConfirm()
    setBusy(false)
    if (res?.ok) onClose()
    else setError(errorText(res?.error))
  }
  return (
    <Dialog title={title} description={body} onClose={onClose} initialFocus={cancel} className="confirm-dialog">
      <p className="form-error is-shown" role="alert">
        {error}
      </p>
      <div className="dialog-actions">
        <Button ref={cancel} variant="ghost" onClick={onClose}>
          Vazgeç
        </Button>
        <Button variant="danger" busy={busy} onClick={go}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  )
}

export function ModerationProvider({ view, actions, children }) {
  const [confirm, setConfirm] = useState(null) // { title, body, confirmLabel, onConfirm, targetId? }
  const [report, setReport] = useState(null) // { target, questionId?, partText? }
  const [toast, setToast] = useState(null) // { text, kind, n }
  const timer = useRef(null)
  const counter = useRef(0)

  const notify = useCallback((text, kind = 'error') => {
    counter.current += 1
    setToast({ text, kind, n: counter.current })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToast(null), kind === 'error' ? 4500 : 3000)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])

  // Runs an action promise and surfaces a failure in the toast.
  const run = useCallback(
    async (promise) => {
      const res = await promise
      if (res && !res.ok) notify(errorText(res.error))
      return res
    },
    [notify],
  )

  const api = useMemo(
    () => ({
      notify,
      run,
      confirm: (opts) => setConfirm(opts),
      kick: async (player) => {
        const res = await run(actions.kick(player.id))
        if (res?.ok) notify(`${player.name} lobiden çıkarıldı.`, 'info')
        return res
      },
      ban: (player) =>
        setConfirm({
          targetId: player.id,
          title: `${player.name} engellensin mi?`,
          body: 'Lobiden çıkarılır ve bu lobiye bir daha giremez.',
          confirmLabel: 'Engelle',
          onConfirm: async () => {
            const res = await actions.ban(player.id)
            if (res?.ok) notify(`${player.name} engellendi.`, 'info')
            return res
          },
        }),
      report: (target, questionId, partText) => setReport({ target, questionId, partText }),
    }),
    [actions, notify, run],
  )

  // A dialog about a player who already left has nothing left to act on.
  const ids = view?.players?.map((p) => p.id).join('|') ?? ''
  useEffect(() => {
    const present = new Set(ids.split('|'))
    if (confirm?.targetId && !present.has(confirm.targetId)) setConfirm(null)
    if (report && !present.has(report.target.id)) setReport(null)
  }, [ids, confirm, report])

  return (
    <ModerationContext.Provider value={api}>
      {children}
      {confirm && <ConfirmDialog {...confirm} onClose={() => setConfirm(null)} />}
      {report && (
        <ReportDialog
          target={report.target}
          questionId={report.questionId}
          partText={report.partText}
          onClose={() => setReport(null)}
          onSubmit={async (reason) => {
            const res = await actions.report(report.target.id, reason, report.questionId)
            if (res?.ok) notify('Raporun oda sahibine iletildi.', 'info')
            return res
          }}
        />
      )}
      <div className="toast-region" aria-live="assertive" aria-atomic="true">
        {toast && (
          <p key={toast.n} className={`toast toast-${toast.kind}`}>
            {toast.text}
          </p>
        )}
      </div>
    </ModerationContext.Provider>
  )
}

export default ModerationProvider
