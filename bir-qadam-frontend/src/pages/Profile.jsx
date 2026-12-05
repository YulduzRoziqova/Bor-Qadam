import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { Avatar, LangSwitch, Modal } from '../components/ui.jsx'
import { useI18n } from '../i18n/index.js'
import { useStore, useToast, useUser } from '../store.jsx'
import { ProfileForm, validateProfile } from './Onboarding.jsx'

export default function Profile() {
  const { t, fmtDate } = useI18n()
  const { state, dispatch } = useStore()
  const u = useUser()
  const toast = useToast()
  const nav = useNavigate()
  const [profile, setProfile] = useState(u.profile)
  const [errors, setErrors] = useState({})
  const [reset, setReset] = useState(false)
  const changed = JSON.stringify(profile) !== JSON.stringify(u.profile)

  const save = () => {
    const e = validateProfile(profile, t)
    setErrors(e)
    if (Object.keys(e).length) { toast(t('pf.fixErrors'), 'error'); return }
    dispatch({ type: 'profile/save', profile: { ...profile, gpa: String(profile.gpa).replace(',', '.'), completed: true } })
    toast(t('pf.saved'))
  }
  const sub = u.credits.subscription

  return (
    <div className="container screen">
      <div className="profile-head">
        <Avatar size={72} />
        <div className="grow">
          <h1 className="h2">{u.profile.fullName}</h1>
          <p className="muted small"><Icon name={state.session.method === 'phone' ? 'phone' : 'mail'} size={14} /> {state.session.contact}</p>
        </div>
        <Link to="/pricing" className={`plan-pill plan-${u.plan}`}>{t(`plan.${u.plan}`)}</Link>
      </div>

      <div className="profile-grid">
        <section className="card">
          <h2 className="h3">{t('profile.edit')}</h2>
          <p className="small muted">{t('profile.editNote')}</p>
          <ProfileForm profile={profile} setProfile={setProfile} errors={errors} />
          <div className="row gap-s wrap">
            <button className="btn btn-dark" onClick={save} disabled={!changed}>{t('common.save')}</button>
            {changed && <button className="btn btn-light" onClick={() => { setProfile(u.profile); setErrors({}) }}>{t('common.cancel')}</button>}
          </div>
        </section>

        <aside className="stack">
          <section className="card">
            <h2 className="h3">{t('profile.language')}</h2>
            <p className="small muted">{t('profile.languageNote')}</p>
            <LangSwitch />
          </section>
          <section className="card">
            <h2 className="h3">{t('credits.title')}</h2>
            <ul className="credit-lines">
              <li><span>{t('credits.subscription')}</span><b>{sub === Infinity ? t('credits.unlimited') : sub}</b></li>
              <li><span>{t('credits.purchased')}</span><b>{u.credits.purchased}</b></li>
            </ul>
            <p className="tiny muted">{t('credits.until', { date: fmtDate(u.credits.periodEnd) })}</p>
            <Link to="/pricing" className="btn btn-light btn-block">{t('credits.getMore')}</Link>
          </section>
          <section className="card">
            <button className="btn btn-light btn-block" onClick={() => { dispatch({ type: 'auth/logout' }); nav('/') }}><Icon name="logout" size={18} />{t('profile.logout')}</button>
            <button className="btn btn-ghost-plain btn-block danger-text" onClick={() => setReset(true)}>{t('profile.reset')}</button>
          </section>
        </aside>
      </div>

      <Modal open={reset} title={t('profile.resetTitle')} onClose={() => setReset(false)}
        actions={<>
          <button className="btn btn-light" onClick={() => setReset(false)}>{t('common.cancel')}</button>
          <button className="btn btn-dark" onClick={() => { dispatch({ type: 'reset' }); setReset(false); nav('/') }}>{t('profile.resetConfirm')}</button>
        </>}>
        <p>{t('profile.resetText')}</p>
      </Modal>
    </div>
  )
}
