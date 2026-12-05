import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { programById } from '../data/programs.js'
import { useI18n } from '../i18n/index.js'
import { appIdFor, newRequestId, totalCredits, useStore, useToast, useUser } from '../store.jsx'
import { Modal } from './ui.jsx'

// «Начать подготовку»: подтверждение списания 1 Application Credit.
// Повторное открытие заявки той же программы не списывает кредит; двойной клик не списывает дважды.
export function useStartPreparation() {
  const { t } = useI18n()
  const { state, dispatch } = useStore()
  const u = useUser()
  const toast = useToast()
  const nav = useNavigate()
  const [programId, setProgramId] = useState(null)
  const [busy, setBusy] = useState(false)
  const requestId = useRef(null)

  const start = (id) => {
    if (!state.session) { nav(`/auth?next=${encodeURIComponent(`/programs/${id}`)}`); return }
    if (!u?.profile?.completed) { nav(`/onboarding?next=${encodeURIComponent(`/programs/${id}`)}`); return }
    if (u.apps[appIdFor(id)]) { nav(`/applications/${appIdFor(id)}`); return }
    requestId.current = newRequestId()
    setProgramId(id)
  }

  const confirm = () => {
    if (busy) return
    setBusy(true)
    dispatch({ type: 'app/start', programId, requestId: requestId.current })
    toast(t('credits.spent'))
    const id = programId
    setProgramId(null)
    setBusy(false)
    nav(`/applications/${appIdFor(id)}`)
  }

  const total = totalCredits(u)
  const p = programId && programById(programId)
  const sub = u?.credits.subscription
  const modal = (
    <Modal open={Boolean(programId)} title={t('credits.confirmTitle')} onClose={() => setProgramId(null)}
      actions={total > 0 ? (
        <>
          <button className="btn btn-light" onClick={() => setProgramId(null)}>{t('common.cancel')}</button>
          <button className="btn btn-dark" onClick={confirm} disabled={busy}>{t('credits.confirm')}</button>
        </>
      ) : (
        <>
          <button className="btn btn-light" onClick={() => setProgramId(null)}>{t('common.cancel')}</button>
          <button className="btn btn-dark" onClick={() => { setProgramId(null); nav('/pricing') }}>{t('credits.getMore')}</button>
        </>
      )}>
      {p && <p>{t('credits.confirmText', { title: p.title })}</p>}
      <ul className="credit-lines">
        <li><span>{t('credits.subscription')}</span><b>{sub === Infinity ? t('credits.unlimited') : sub}</b></li>
        <li><span>{t('credits.purchased')}</span><b>{u?.credits.purchased ?? 0}</b></li>
      </ul>
      {total > 0
        ? <p className="small muted">{t('credits.rules')}</p>
        : <p className="alert alert-error">{t('credits.none')}</p>}
    </Modal>
  )
  return { start, modal }
}
