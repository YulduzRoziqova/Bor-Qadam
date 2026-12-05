import { Link } from 'react-router-dom'
import Icon, { ShieldCheck } from '../components/Icon.jsx'
import { useStartPreparation } from '../components/StartPrep.jsx'
import { Avatar, Empty, Photo, Progress, ScoreRing } from '../components/ui.jsx'
import { PROGRAMS, programById } from '../data/programs.js'
import { useI18n } from '../i18n/index.js'
import { evaluate, factsFor, recommend } from '../lib/score.js'
import { useUser } from '../store.jsx'

export function docsReadiness(app, program) {
  const done = program.documents.filter((d) => ['ready', 'uploaded', 'received'].includes(app.docs?.[d.key]?.status)).length
  return { done, total: program.documents.length, percent: Math.round((done / program.documents.length) * 100) }
}

export function RecCard({ program: p, ev, onStart }) {
  const { t, L, fmtDate } = useI18n()
  const missing = [...ev.fails, ...ev.unknown]
  return (
    <article className="rec-card">
      <Link to={`/programs/${p.id}`} className="rec-photo" tabIndex={-1} aria-hidden="true">
        <Photo program={p} width={700} />
        <span className="pcard-shade" />
        <span className="pcard-verified"><ShieldCheck size={24} /></span>
        {p.funding.verified && <span className="pcard-price">{L(p.funding)}</span>}
      </Link>
      <div className="rec-body">
        <div className="row between gap-s top">
          <div className="grow">
            <h3><Link to={`/programs/${p.id}`}>{p.title}</Link></h3>
            <p className="muted small">{t(`type.${p.type}`)} · {L(p.country)} · {L(p.duration)}</p>
          </div>
          <ScoreRing score={ev.score} size={64} />
        </div>
        <p className="why"><Icon name="sparkle" size={16} />{ev.score == null ? t('score.na') : t('rec.why', { n: ev.meets.length, total: ev.items.length })}</p>
        {missing.length > 0 && (
          <p className="small missing">{t('rec.missing')}: {missing.map((i) => t(`req.${i.kind}.short`)).join(', ')}</p>
        )}
        <p className="small muted">
          <Icon name="calendar" size={14} /> {p.deadline.date ? `${fmtDate(p.deadline.date)}${p.deadline.approx ? ` (${t('deadline.approx')})` : ''}` : t('deadline.none')}
        </p>
        <p className="tiny muted">{t('source.checked', { date: fmtDate(p.verifiedAt) })} · <a href={p.url} target="_blank" rel="noreferrer">{t('source.official')}</a></p>
        <div className="row gap-s wrap">
          <Link to={`/programs/${p.id}`} className="btn btn-light btn-sm">{t('common.details')}</Link>
          <button className="btn btn-dark btn-sm" onClick={() => onStart(p.id)}>{t('prep.start')}</button>
        </div>
      </div>
    </article>
  )
}

function nextSteps(u, t) {
  const steps = []
  const apps = Object.values(u.apps)
  const anyCheck = Object.keys(u.checks).length > 0
  if (!u.profile.certs?.length && !u.profile.noCert) steps.push({ text: t('next.addCert'), to: '/profile', icon: 'user' })
  if (!anyCheck) steps.push({ text: t('next.checkCv'), to: '/programs', icon: 'upload' })
  if (!apps.length) steps.push({ text: t('next.startPrep'), to: '/programs', icon: 'sparkle' })
  for (const a of apps.filter((x) => x.status === 'preparing').slice(0, 2)) {
    const p = programById(a.programId)
    const r = docsReadiness(a, p)
    steps.push({ text: t('next.finishDocs', { title: p.title, done: r.done, total: r.total }), to: `/applications/${a.id}?stage=checklist`, icon: 'doc' })
  }
  for (const a of apps.filter((x) => x.status === 'ready').slice(0, 1)) {
    steps.push({ text: t('next.submit', { title: programById(a.programId).title }), to: `/applications/${a.id}?stage=completion`, icon: 'external' })
  }
  return steps.slice(0, 4)
}

export default function Dashboard() {
  const { t, L, fmtDate } = useI18n()
  const u = useUser()
  const { start, modal } = useStartPreparation()
  const recs = recommend(u, PROGRAMS, 5)
  const apps = Object.values(u.apps).sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
  const first = u.profile.fullName.split(/\s+/)[0]
  const deadlines = [...new Set([...apps.map((a) => a.programId), ...u.saved, ...recs.slice(0, 3).map((r) => r.program.id)])]
    .map(programById).filter((p) => p.deadline.date && new Date(p.deadline.date) > new Date())
    .sort((a, b) => (a.deadline.date < b.deadline.date ? -1 : 1)).slice(0, 4)
  const steps = nextSteps(u, t)
  const sub = u.credits.subscription

  return (
    <div className="container screen">
      <div className="discover-head">
        <div>
          <p className="loc-row"><Icon name="pin" size={26} /><span className="loc-chip">{t(`country.${u.profile.country}`)}</span></p>
          <h1 className="discover-title">{t('dash.hello', { name: first })}</h1>
        </div>
        <div className="row gap-s head-actions">
          <Link to="/pricing" className="round-btn" aria-label={t('nav.pricing')}><Icon name="crown" size={22} /></Link>
          <Avatar />
        </div>
      </div>

      <section className="status-card">
        <div className="grow">
          <p className="small muted">{t('dash.profileStatus')}</p>
          <p><b>{t('dash.profileDone')}</b> · {t(`year.${u.profile.year}`)}, {u.profile.field}</p>
          {!u.profile.certs?.length && <p className="small">{u.profile.noCert ? t('dash.noCert') : t('dash.addCert')}</p>}
        </div>
        <Link to="/profile" className="btn btn-light btn-sm">{t('common.edit')}</Link>
      </section>

      <div className="row between wrap gap-s section-head">
        <h2 className="section-title">{t('dash.recs')}</h2>
        <Link to="/programs" className="link-strong">{t('dash.allPrograms')}</Link>
      </div>
      <p className="small muted">{t('dash.scoreNote')}</p>
      <div className="rec-list">
        {recs.length ? recs.map((r) => <RecCard key={r.program.id} program={r.program} ev={r.ev} onStart={start} />)
          : <Empty text={t('dash.noRecs')}><Link to="/programs" className="btn btn-dark">{t('dash.allPrograms')}</Link></Empty>}
      </div>

      <div className="dash-grid">
        <section className="card">
          <div className="row between"><h2 className="h3">{t('dash.myApps')}</h2><Link to="/applications" className="small link-strong">{t('common.all')}</Link></div>
          {apps.length ? (
            <ul className="mini-list">
              {apps.slice(0, 3).map((a) => {
                const p = programById(a.programId)
                const r = docsReadiness(a, p)
                const ev = evaluate(p, u.profile, factsFor(u, p.id))
                return (
                  <li key={a.id}>
                    <Link to={`/applications/${a.id}`} className="mini-row">
                      <Photo program={p} width={160} className="thumb" />
                      <span className="grow"><b>{p.title}</b><span className="small muted">{t(`appStatus.${a.status}`)} · {t('docs.ready', { done: r.done, total: r.total })}</span>
                        <Progress value={r.percent} label={t('docs.readiness')} /></span>
                      <b className="mini-score">{ev.score == null ? '—' : `${ev.score}%`}</b>
                    </Link>
                  </li>
                )
              })}
            </ul>
          ) : <p className="muted small">{t('dash.noApps')}</p>}
        </section>

        <section className="card">
          <div className="row between"><h2 className="h3">{t('dash.credits')}</h2><span className={`plan-pill plan-${u.plan}`}>{t(`plan.${u.plan}`)}</span></div>
          <ul className="credit-lines">
            <li><span>{t('credits.subscription')}<small>{sub === Infinity ? t('credits.fairUse') : t('credits.until', { date: fmtDate(u.credits.periodEnd) })}</small></span><b>{sub === Infinity ? '∞' : sub}</b></li>
            <li><span>{t('credits.purchased')}<small>{t('credits.carry')}</small></span><b>{u.credits.purchased}</b></li>
          </ul>
          <Link to="/pricing" className="btn btn-light btn-block btn-sm">{t('credits.getMore')}</Link>
        </section>

        <section className="card">
          <h2 className="h3">{t('dash.deadlines')}</h2>
          {deadlines.length ? (
            <ul className="deadline-list">
              {deadlines.map((p) => {
                const days = Math.ceil((new Date(p.deadline.date) - new Date()) / 864e5)
                return (
                  <li key={p.id}><Link to={`/programs/${p.id}`}><span className="dl-days"><b>{days}</b><small>{t('common.days')}</small></span>
                    <span className="grow"><b>{p.title}</b><span className="small muted">{fmtDate(p.deadline.date)}{p.deadline.approx ? ` · ${t('deadline.approx')}` : ''}</span></span></Link></li>
                )
              })}
            </ul>
          ) : <p className="muted small">{t('dash.noDeadlines')}</p>}
        </section>

        <section className="card">
          <h2 className="h3">{t('dash.next')}</h2>
          {steps.length ? (
            <ol className="steps-list">
              {steps.map((s, i) => <li key={i}><Link to={s.to}><span className="step-icon"><Icon name={s.icon} size={18} /></span><span className="grow">{s.text}</span><Icon name="next" size={18} /></Link></li>)}
            </ol>
          ) : <p className="muted small">{t('dash.allDone')}</p>}
        </section>
      </div>
      {modal}
    </div>
  )
}
