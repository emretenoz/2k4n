import { useId, useRef, useState } from 'react'
import { Avatar } from '../art/Avatar.jsx'
import { Button } from '../ui/Button.jsx'
import { Dialog } from '../ui/Dialog.jsx'
import { errorText } from '../net/messages.js'

export const REPORT_REASONS = [
  { id: 'kufur', label: 'Küfür/Hakaret' },
  { id: 'rahatsiz', label: 'Rahatsız edici' },
  { id: 'diger', label: 'Diğer' },
]

export const reasonLabel = (id) => REPORT_REASONS.find((r) => r.id === id)?.label ?? 'Diğer'

/**
 * target: { id, name, avatar }. questionId (optional) reports one revealed answer.
 * onSubmit(reason) → Promise<{ ok, error? }>; the dialog closes itself through onClose on success.
 */
export function ReportDialog({ target, questionId, partText, onSubmit, onClose }) {
  const uid = useId()
  const [reason, setReason] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const first = useRef(null)

  const submit = async (e) => {
    e.preventDefault()
    if (!reason) {
      setError('Bir sebep seç.')
      first.current?.focus()
      return
    }
    setBusy(true)
    setError('')
    const res = await onSubmit(reason)
    setBusy(false)
    if (res?.ok) onClose()
    else setError(errorText(res?.error))
  }

  return (
    <Dialog
      title="Raporla"
      description="Raporu sadece oda sahibi görür."
      onClose={onClose}
      initialFocus={first}
      className="report-dialog"
    >
      <div className="dialog-who">
        <Avatar id={target.avatar} size={44} />
        <span className="dialog-who-name">{target.name}</span>
      </div>
      {questionId && partText && <p className="quote">“{partText}”</p>}
      <form onSubmit={submit} noValidate>
        <fieldset className="field reason-group">
          <legend className="field-label">Neden?</legend>
          {REPORT_REASONS.map((r, i) => (
            <label key={r.id} className="reason-option">
              <input
                ref={i === 0 ? first : undefined}
                type="radio"
                name={`${uid}-reason`}
                value={r.id}
                checked={reason === r.id}
                onChange={() => {
                  setReason(r.id)
                  setError('')
                }}
              />
              <span className="reason-tile">
                <span className="reason-dot" aria-hidden="true" />
                {r.label}
              </span>
            </label>
          ))}
        </fieldset>
        <p className="form-error is-shown" role="alert">
          {error}
        </p>
        <div className="dialog-actions">
          <Button variant="ghost" onClick={onClose}>
            Vazgeç
          </Button>
          <Button type="submit" variant="danger" busy={busy}>
            Gönder
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

export default ReportDialog
