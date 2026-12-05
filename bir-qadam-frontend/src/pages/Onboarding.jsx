import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Icon, { LogoMark } from '../components/Icon.jsx'
import { LangSwitch, Progress } from '../components/ui.jsx'
import { YEARS } from '../data/programs.js'
import { useI18n } from '../i18n/index.js'
import { useStore, useToast, useUser } from '../store.jsx'

export const COUNTRIES = ['UZ', 'KZ', 'KG', 'TJ', 'TM', 'OTHER']
export const CERT_TYPES = ['IELTS', 'TOEFL', 'Duolingo', 'CEFR', 'TOPIK', 'JLPT', 'TestDaF', 'Goethe', 'Other']
const SCALES = [4, 5, 10, 100]

const EMPTY = { fullName: '', country: 'UZ', gpa: '', scale: 4, year: '', field: '', noCert: false, certs: [] }

export function validateProfile(p, t) {
  const e = {}
  if (!p.fullName.trim() || p.fullName.trim().split(/\s+/).length < 2) e.fullName = t('pf.err.name')
  if (!p.country) e.country = t('pf.err.required')
  const g = Number(String(p.gpa).replace(',', '.'))
  if (p.gpa === '' || !Number.isFinite(g)) e.gpa = t('pf.err.gpa')
  else if (g <= 0 || g > Number(p.scale)) e.gpa = t('pf.err.gpaRange', { max: p.scale })
  if (!p.year) e.year = t('pf.err.required')
  if (!p.field.trim()) e.field = t('pf.err.required')
  p.certs.forEach((c, i) => {
    if (!c.type || !String(c.score).trim()) e[`cert${i}`] = t('pf.err.cert')
    if (c.date && new Date(c.date) > new Date()) e[`cert${i}`] = t('pf.err.certDate')
  })
  return e
}

export function ProfileForm({ profile, setProfile, errors, step }) {
  const { t } = useI18n()
  const up = (k) => (e) => setProfile({ ...profile, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const setCert = (i, k, v) => setProfile({ ...profile, certs: profile.certs.map((c, j) => (j === i ? { ...c, [k]: v } : c)) })
  const show = (n) => step === undefined || step === n
  return (
    <>
      {show(0) && (
        <fieldset className="form-grid">
          <legend>{t('pf.step.personal')}</legend>
          <label className="field span-4"><span className="label">{t('pf.fullName')} *</span>
            <input value={profile.fullName} onChange={up('fullName')} autoComplete="name" placeholder={t('pf.fullNamePh')} aria-invalid={Boolean(errors.fullName)} />
            {errors.fullName && <span className="field-error">{errors.fullName}</span>}</label>
          <label className="field span-4"><span className="label">{t('pf.country')} *</span>
            <select value={profile.country} onChange={up('country')}>
              {COUNTRIES.map((c) => <option key={c} value={c}>{t(`country.${c}`)}</option>)}
            </select></label>
        </fieldset>
      )}
      {show(1) && (
        <fieldset className="form-grid">
          <legend>{t('pf.step.academic')}</legend>
          <label className="field span-2"><span className="label">{t('pf.gpa')} *</span>
            <input value={profile.gpa} onChange={up('gpa')} inputMode="decimal" placeholder="3.6" aria-invalid={Boolean(errors.gpa)} />
            {errors.gpa && <span className="field-error">{errors.gpa}</span>}</label>
          <label className="field span-2"><span className="label">{t('pf.scale')} *</span>
            <select value={profile.scale} onChange={up('scale')}>{SCALES.map((s) => <option key={s} value={s}>{t('pf.scaleOf', { s })}</option>)}</select></label>
          <p className="tip span-4"><Icon name="help" size={18} />{t('pf.gpaHint')}</p>
          <label className="field span-2"><span className="label">{t('pf.year')} *</span>
            <select value={profile.year} onChange={up('year')} aria-invalid={Boolean(errors.year)}>
              <option value="">{t('pf.choose')}</option>
              {YEARS.map((y) => <option key={y} value={y}>{t(`year.${y}`)}</option>)}
            </select>
            {errors.year && <span className="field-error">{errors.year}</span>}</label>
          <label className="field span-2"><span className="label">{t('pf.field')} *</span>
            <input value={profile.field} onChange={up('field')} placeholder={t('pf.fieldPh')} aria-invalid={Boolean(errors.field)} />
            {errors.field && <span className="field-error">{errors.field}</span>}</label>
        </fieldset>
      )}
      {show(2) && (
        <fieldset>
          <legend>{t('pf.step.language')}</legend>
          <p className="muted small">{t('pf.certOptional')}</p>
          <label className="check"><input type="checkbox" checked={profile.noCert} onChange={(e) => setProfile({ ...profile, noCert: e.target.checked, certs: e.target.checked ? [] : profile.certs })} />{t('pf.noCert')}</label>
          {!profile.noCert && (
            <div className="certs">
              {profile.certs.map((c, i) => (
                <div key={i} className="cert-row">
                  <label className="field"><span className="label">{t('pf.certType')}</span>
                    <select value={c.type} onChange={(e) => setCert(i, 'type', e.target.value)}>{CERT_TYPES.map((x) => <option key={x}>{x}</option>)}</select></label>
                  <label className="field"><span className="label">{t('pf.certScore')}</span>
                    <input value={c.score} onChange={(e) => setCert(i, 'score', e.target.value)} placeholder={c.type === 'CEFR' ? 'B2' : '6.5'} /></label>
                  <label className="field"><span className="label">{t('pf.certDate')}</span>
                    <input type="date" value={c.date} onChange={(e) => setCert(i, 'date', e.target.value)} /></label>
                  <button type="button" className="round-btn small-btn" aria-label={t('common.remove')}
                    onClick={() => setProfile({ ...profile, certs: profile.certs.filter((_, j) => j !== i) })}><Icon name="close" size={18} /></button>
                  {errors[`cert${i}`] && <span className="field-error span-all">{errors[`cert${i}`]}</span>}
                </div>
              ))}
              <button type="button" className="btn btn-light" onClick={() => setProfile({ ...profile, certs: [...profile.certs, { type: 'IELTS', score: '', date: '' }] })}>
                <Icon name="plus" size={18} />{t('pf.addCert')}
              </button>
            </div>
          )}
        </fieldset>
      )}
    </>
  )
}

const STEP_FIELDS = [['fullName', 'country'], ['gpa', 'year', 'field'], []]

// 4. Профиль студента: обязателен до доступа к Dashboard
export default function Onboarding() {
  const { t } = useI18n()
  const { dispatch } = useStore()
  const toast = useToast()
  const u = useUser()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [profile, setProfile] = useState({ ...EMPTY, ...(u?.profile || {}) })
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState({})

  const filled = [profile.fullName.trim().split(/\s+/).length >= 2, profile.country, profile.gpa !== '', profile.year, profile.field.trim()].filter(Boolean).length
  const percent = Math.round((filled / 5) * 90 + (step === 2 ? 10 : 0))

  const goNext = () => {
    const e = validateProfile(profile, t)
    const stepErrors = Object.fromEntries(Object.entries(e).filter(([k]) => STEP_FIELDS[step].includes(k) || (step === 2 && k.startsWith('cert'))))
    setErrors(stepErrors)
    if (Object.keys(stepErrors).length) return
    if (step < 2) { setStep(step + 1); return }
    if (Object.keys(e).length) { setErrors(e); setStep(e.fullName || e.country ? 0 : 1); return }
    dispatch({ type: 'profile/save', profile: { ...profile, gpa: String(profile.gpa).replace(',', '.'), completed: true } })
    toast(t('pf.saved'))
    nav(params.get('next') ? decodeURIComponent(params.get('next')) : '/dashboard', { replace: true })
  }

  return (
    <div className="onboard">
      <div className="auth-top">
        <span className="logo"><LogoMark /><span>Bir Qadam</span></span>
        <LangSwitch />
      </div>
      <div className="onboard-card">
        <p className="muted small">{t('pf.stepOf', { n: step + 1, total: 3 })} · {percent}%</p>
        <Progress value={percent} label={t('pf.progress')} />
        <h1>{t('pf.title')}</h1>
        <p className="muted">{t('pf.sub')}</p>
        <ol className="dots" aria-hidden="true">{[0, 1, 2].map((i) => <li key={i} className={i <= step ? 'on' : ''} />)}</ol>
        <form onSubmit={(e) => { e.preventDefault(); goNext() }} noValidate className="form">
          <ProfileForm profile={profile} setProfile={setProfile} errors={errors} step={step} />
          <div className="row between gap-s">
            {step > 0 ? <button type="button" className="btn btn-light" onClick={() => setStep(step - 1)}>{t('common.back')}</button> : <span />}
            <button type="submit" className="btn btn-dark btn-xl">{step < 2 ? t('common.next') : t('pf.finish')}</button>
          </div>
        </form>
      </div>
    </div>
  )
}
