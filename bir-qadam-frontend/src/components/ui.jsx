import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { LANGS, useI18n } from '../i18n/index.js'
import { scoreTone } from '../lib/score.js'
import { useUser } from '../store.jsx'
import Icon, { LogoMark, ShieldCheck, Star } from './Icon.jsx'

// ---------- фото программы: Unsplash → локальная копия (npm run fetch-images) → цветная заглушка
export function Photo({ program, src, local, width = 800, alt = '', className = '' }) {
  const remote = src || (program?.image ? `${program.image}?w=${width}&q=72&auto=format&fit=crop` : null)
  const sources = [remote, local ?? (program ? `img/${program.id}.jpg` : null)].filter(Boolean)
  const [i, setI] = useState(0)
  if (i >= sources.length) {
    return <div className={`photo photo-fallback fb-${program?.code || 'XX'} ${className}`} role="img" aria-label={alt}><span>{program?.code || ''}</span></div>
  }
  return <img className={`photo ${className}`} src={sources[i]} alt={alt} loading="lazy" decoding="async" onError={() => setI(i + 1)} />
}

// ---------- карточка программы как в макете
export function ProgramCard({ program: p, score }) {
  const { t, L } = useI18n()
  return (
    <Link to={`/programs/${p.id}`} className="pcard" aria-label={`${p.title}, ${L(p.country)}`}>
      <Photo program={p} width={700} />
      <span className="pcard-shade" aria-hidden="true" />
      <span className="pcard-verified" title={t('card.official')}><ShieldCheck size={26} /></span>
      {p.funding.verified && <span className="pcard-price">{L(p.funding)}</span>}
      <span className="pcard-bottom">
        {score != null ? <span className="pcard-chip"><Star size={11} /> {score}%</span> : <span className="pcard-chip">{t(`type.${p.type}`)}</span>}
        <span className="pcard-title">{p.title}</span>
        <span className="pcard-loc"><Icon name="pin" size={13} strokeWidth={2} />{L(p.country)}</span>
      </span>
    </Link>
  )
}

// ---------- кольцо оценки
export function ScoreRing({ score, size = 120, label }) {
  const { t } = useI18n()
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (score == null) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) { setShown(score); return }
    let f
    const start = performance.now()
    const tick = (now) => {
      const k = Math.min(1, (now - start) / 900)
      setShown(Math.round(score * (1 - (1 - k) ** 3)))
      if (k < 1) f = requestAnimationFrame(tick)
    }
    f = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(f)
  }, [score])
  const ticks = 40
  const on = score == null ? 0 : Math.round((shown / 100) * ticks)
  const c = size / 2
  return (
    <div className={`ring ring-${scoreTone(score)}`} style={{ width: size, height: size }} role="img"
      aria-label={score == null ? t('score.na') : `${label || t('score.label')}: ${score}%`}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
        {Array.from({ length: ticks }, (_, i) => {
          const a = (i / ticks) * Math.PI * 2 - Math.PI / 2
          const r1 = c - 4
          const r2 = c - (i % 5 === 0 ? size * 0.12 : size * 0.09)
          return <line key={i} x1={c + r1 * Math.cos(a)} y1={c + r1 * Math.sin(a)} x2={c + r2 * Math.cos(a)} y2={c + r2 * Math.sin(a)}
            className={i < on ? 'tick on' : 'tick'} strokeWidth={size > 100 ? 3.2 : 2.4} strokeLinecap="round" />
        })}
      </svg>
      <div className="ring-center">
        {score == null ? <span className="ring-na">—</span> : <span className="ring-num" style={{ fontSize: size * 0.26 }}>{shown}<small>%</small></span>}
        {label && size > 100 && <span className="ring-label">{label}</span>}
      </div>
    </div>
  )
}

// ---------- требования: выполнено / не выполнено / не проверено
export function ReqList({ ev, compact = false }) {
  const { t } = useI18n()
  const groups = [['meets', ev.meets], ['fails', ev.fails], ['unknown', ev.unknown]].filter(([, l]) => l.length)
  return (
    <div className={`req ${compact ? 'req-compact' : ''}`}>
      {groups.map(([status, list]) => (
        <div key={status} className={`req-group req-${status}`}>
          <p className="req-head"><span className="req-dot" />{t(`status.${status}`)} · {list.length}</p>
          <ul>
            {list.map((i, k) => (
              <li key={k}>
                <b>{t(`req.${i.kind}`, { ...i.vars, allowed: (i.vars.allowed || []).map((y) => t(`year.${y}`)).join(', ') })}</b>
                {!compact && <span>{t(`reason.${i.reason}`, i.vars)}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

// ---------- модальное окно
export function Modal({ open, title, children, onClose, actions }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement
    ref.current?.querySelector('button, a, input, select, textarea')?.focus()
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.() }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" ref={ref}>
        <h2 id="modal-title">{title}</h2>
        {children}
        {actions && <div className="modal-actions">{actions}</div>}
      </div>
    </div>
  )
}

export function LangSwitch({ light = false }) {
  const { lang, setLang, t } = useI18n()
  return (
    <div className={`lang ${light ? 'lang-light' : ''}`} role="group" aria-label={t('lang.label')}>
      {LANGS.map(([id, label]) => (
        <button key={id} className={lang === id ? 'active' : ''} aria-pressed={lang === id} onClick={() => setLang(id)}>{label}</button>
      ))}
    </div>
  )
}

export function Avatar({ size = 52, to = '/profile' }) {
  const u = useUser()
  const name = u?.profile?.fullName || ''
  const ini = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('')
  return <Link to={to} className="avatar" style={{ width: size, height: size }} aria-label="Profile">{ini || <Icon name="user" size={size * 0.42} />}</Link>
}

const TABS = [
  { to: '/dashboard', key: 'nav.home', icon: 'home' },
  { to: '/programs', key: 'nav.programs', icon: 'compass' },
  { to: '/applications', key: 'nav.applications', icon: 'doc' },
  { to: '/profile', key: 'nav.profile', icon: 'user' },
]

export function Nav() {
  const { t } = useI18n()
  const u = useUser()
  return (
    <>
      <header className="topbar">
        <div className="container topbar-row">
          <Link to="/dashboard" className="logo"><LogoMark /><span>Bir Qadam</span></Link>
          <nav className="topbar-nav" aria-label={t('nav.main')}>
            {TABS.slice(0, 3).map((x) => <NavLink key={x.to} to={x.to}>{t(x.key)}</NavLink>)}
            <NavLink to="/pricing">{t('nav.pricing')}</NavLink>
          </nav>
          <div className="row gap-s">
            <LangSwitch />
            {u && <Link to="/pricing" className={`plan-pill plan-${u.plan}`}>{t(`plan.${u.plan}`)}</Link>}
            <Avatar size={44} />
          </div>
        </div>
      </header>
      <nav className="tabbar" aria-label={t('nav.bottom')}>
        {TABS.map((x) => (
          <NavLink key={x.to} to={x.to} className="tab"><Icon name={x.icon} size={24} /><span>{t(x.key)}</span></NavLink>
        ))}
      </nav>
    </>
  )
}

export function BackButton({ onPhoto = false, to }) {
  const nav = useNavigate()
  const { t } = useI18n()
  return (
    <button className={`round-btn ${onPhoto ? 'on-photo back-btn' : ''}`} onClick={() => (to ? nav(to) : nav(-1))} aria-label={t('common.back')}>
      <Icon name="back" size={22} />
    </button>
  )
}

export function Dropzone({ id, label, hint, onFile, busy }) {
  const { t } = useI18n()
  const input = useRef(null)
  const [drag, setDrag] = useState(false)
  return (
    <div className="field">
      {label && <label className="label" htmlFor={id}>{label}</label>}
      <div className={`dropzone ${drag ? 'drag' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files?.[0]) }}>
        <input ref={input} id={id} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
        <button type="button" className="dropzone-btn" onClick={() => input.current?.click()} disabled={busy}>
          <span className="dz-icon"><Icon name="upload" size={26} /></span>
          <span className="dz-main">{busy ? t('file.reading') : t('file.choose')}</span>
          <span className="muted small">{hint || t('file.hint')}</span>
        </button>
      </div>
    </div>
  )
}

export function Progress({ value, label }) {
  return (
    <div className="progress" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <span style={{ width: `${value}%` }} />
    </div>
  )
}

export function Empty({ icon = 'compass', text, children }) {
  return (
    <div className="empty">
      <span className="empty-icon"><Icon name={icon} size={28} /></span>
      <p>{text}</p>
      {children}
    </div>
  )
}
