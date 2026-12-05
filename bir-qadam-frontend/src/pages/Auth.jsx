import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Icon, { LogoMark } from '../components/Icon.jsx'
import { LangSwitch } from '../components/ui.jsx'
import { useI18n } from '../i18n/index.js'
import { useStore, useToast } from '../store.jsx'

const PHONE_RE = /^\+(998|7|996|992|993)\d{9,10}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const RESEND = 30

const normPhone = (v) => '+' + v.replace(/\D/g, '')

// 3. Регистрация / вход / восстановление доступа по коду (SMS или e-mail).
// В демо код не отправляется — он показывается в уведомлении. Подключите SMS/e-mail-провайдера в sendCode().
export default function Auth() {
  const { t } = useI18n()
  const { state, dispatch } = useStore()
  const toast = useToast()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next')
  const [mode, setMode] = useState(params.get('mode') || 'register') // register | login | recover
  const [method, setMethod] = useState('phone')
  const [contact, setContact] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now())
  const otp = state.otp?.mode === mode ? state.otp : null
  const step = otp ? 'code' : 'contact'

  useEffect(() => {
    if (!otp) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [otp])

  const left = otp ? Math.max(0, RESEND - Math.floor((now - otp.sentAt) / 1000)) : 0

  const sendCode = (e) => {
    e?.preventDefault()
    setError('')
    const value = method === 'phone' ? normPhone(contact) : contact.trim().toLowerCase()
    if (method === 'phone' && !PHONE_RE.test(value)) return setError(t('auth.err.phone'))
    if (method === 'email' && !EMAIL_RE.test(value)) return setError(t('auth.err.email'))
    const exists = Boolean(state.accounts[value])
    if (mode === 'register' && exists) return setError(t('auth.err.exists'))
    if (mode !== 'register' && !exists) return setError(t('auth.err.notFound'))
    const c = String(Math.floor(100000 + Math.random() * 900000))
    dispatch({ type: 'otp/send', mode, method, contact: value, code: c })
    setCode('')
    toast(t('auth.demoCode', { code: c }), 'info')
  }

  const verify = (e) => {
    e.preventDefault()
    setError('')
    if (!/^\d{6}$/.test(code)) return setError(t('auth.err.codeFormat'))
    if (Date.now() - otp.sentAt > 10 * 60 * 1000) return setError(t('auth.err.expired'))
    if (otp.attempts >= 4) return setError(t('auth.err.attempts'))
    if (code !== otp.code) {
      dispatch({ type: 'otp/fail' })
      return setError(t('auth.err.code'))
    }
    if (otp.mode === 'register') dispatch({ type: 'auth/register', method: otp.method, contact: otp.contact })
    else dispatch({ type: 'auth/login', contact: otp.contact })
    toast(otp.mode === 'recover' ? t('auth.recovered') : t('auth.welcome'))
    const target = next ? decodeURIComponent(next) : '/dashboard'
    nav(otp.mode === 'register' ? `/onboarding?next=${encodeURIComponent(target)}` : target, { replace: true })
  }

  const resend = () => {
    if (left > 0) return
    const c = String(Math.floor(100000 + Math.random() * 900000))
    dispatch({ type: 'otp/send', mode: otp.mode, method: otp.method, contact: otp.contact, code: c })
    setError('')
    toast(t('auth.demoCode', { code: c }), 'info')
  }

  const switchMode = (m) => { setMode(m); setError(''); dispatch({ type: 'otp/clear' }) }

  return (
    <div className="auth">
      <div className="auth-top">
        <Link to="/" className="logo"><LogoMark /><span>Bir Qadam</span></Link>
        <LangSwitch />
      </div>
      <div className="auth-card">
        {step === 'contact' ? (
          <form onSubmit={sendCode} noValidate>
            <h1>{t(`auth.title.${mode}`)}</h1>
            <p className="muted">{t(`auth.sub.${mode}`)}</p>
            <div className="segmented wide" role="tablist" aria-label={t('auth.method')}>
              <button type="button" role="tab" aria-selected={method === 'phone'} className={method === 'phone' ? 'active' : ''}
                onClick={() => { setMethod('phone'); setContact(''); setError('') }}><Icon name="phone" size={18} />{t('auth.phone')}</button>
              <button type="button" role="tab" aria-selected={method === 'email'} className={method === 'email' ? 'active' : ''}
                onClick={() => { setMethod('email'); setContact(''); setError('') }}><Icon name="mail" size={18} />E-mail</button>
            </div>
            <label className="field">
              <span className="label">{method === 'phone' ? t('auth.phone') : 'E-mail'}</span>
              <input value={contact} onChange={(e) => setContact(e.target.value)} inputMode={method === 'phone' ? 'tel' : 'email'}
                autoComplete={method === 'phone' ? 'tel' : 'email'} placeholder={method === 'phone' ? '+998 90 123 45 67' : 'name@mail.com'}
                aria-invalid={Boolean(error)} aria-describedby="auth-err" />
              <span className="hint">{method === 'phone' ? t('auth.phoneHint') : t('auth.emailHint')}</span>
            </label>
            {error && <p className="field-error" id="auth-err" role="alert">{error}</p>}
            <button className="btn btn-dark btn-xl btn-block" type="submit">{t('auth.getCode')}</button>
            <div className="auth-links">
              {mode !== 'register' && <button type="button" className="link" onClick={() => switchMode('register')}>{t('auth.toRegister')}</button>}
              {mode !== 'login' && <button type="button" className="link" onClick={() => switchMode('login')}>{t('auth.toLogin')}</button>}
              {mode !== 'recover' && <button type="button" className="link" onClick={() => switchMode('recover')}>{t('auth.toRecover')}</button>}
            </div>
          </form>
        ) : (
          <form onSubmit={verify} noValidate>
            <h1>{t('auth.codeTitle')}</h1>
            <p className="muted">{t(otp.method === 'phone' ? 'auth.codeSentSms' : 'auth.codeSentEmail', { contact: otp.contact })}</p>
            <label className="field">
              <span className="label">{t('auth.code')}</span>
              <input className="code-input" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" aria-invalid={Boolean(error)} aria-describedby="code-err" autoFocus />
            </label>
            {error && <p className="field-error" id="code-err" role="alert">{error}</p>}
            <button className="btn btn-dark btn-xl btn-block" type="submit">{t('auth.confirm')}</button>
            <div className="auth-links">
              <button type="button" className="link" onClick={resend} disabled={left > 0}>
                {left > 0 ? t('auth.resendIn', { s: left }) : t('auth.resend')}
              </button>
              <button type="button" className="link" onClick={() => { dispatch({ type: 'otp/clear' }); setError('') }}>{t('auth.changeContact')}</button>
            </div>
            {otp.method === 'email' && <p className="small muted">{t('auth.emailLink')}</p>}
          </form>
        )}
      </div>
      <p className="small muted center-text">{t('auth.demoNote')}</p>
    </div>
  )
}
