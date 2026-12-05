import { Link } from 'react-router-dom'
import { LogoMark } from '../components/Icon.jsx'
import { LangSwitch, Photo } from '../components/ui.jsx'
import { useI18n } from '../i18n/index.js'
import { useStore, useUser } from '../store.jsx'

const HERO = 'https://images.unsplash.com/photo-1664720301018-5a6154b25e84?w=1200&q=72&auto=format&fit=crop'

// 1. Главная: «Проверь, подходишь ли ты»
export default function Welcome() {
  const { t } = useI18n()
  const { state } = useStore()
  const u = useUser()
  const ready = state.session && u?.profile?.completed
  return (
    <div className="welcome">
      <div className="welcome-photo">
        <Photo src={HERO} local="img/hero.jpg" alt="" className="welcome-img" />
        <span className="welcome-shade" aria-hidden="true" />
        <div className="welcome-top"><LangSwitch light /></div>
        <div className="welcome-brand">
          <span className="badge-circle"><LogoMark size={46} /><small>BIR QADAM</small></span>
          <p className="welcome-name">Bir Qadam</p>
          <p className="welcome-sub">Your First Step to Global Education</p>
        </div>
      </div>
      <div className="welcome-panel">
        <h1 className="welcome-title">{t('welcome.title')}</h1>
        <p className="welcome-text">{t('welcome.text1')}<br />{t('welcome.text2')}</p>
        <div className="welcome-actions">
          {state.session ? (
            <Link to={ready ? "/dashboard" : "/onboarding"} className="btn btn-dark btn-xl">{t('welcome.dashboard')}</Link>
          ) : (
            <Link to="/auth?mode=register" className="btn btn-dark btn-xl">{t('welcome.register')}</Link>
          )}
          {state.session ? (
            <Link to="/programs" className="btn btn-light btn-xl">{t('welcome.catalog')}</Link>
          ) : (
            <Link to="/auth?mode=login" className="btn btn-light btn-xl">{t('welcome.login')}</Link>
          )}
        </div>
        <p className="welcome-note">{t('welcome.note')}</p>
      </div>
    </div>
  )
}
