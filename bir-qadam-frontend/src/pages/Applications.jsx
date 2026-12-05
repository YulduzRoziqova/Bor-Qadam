import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { Empty, Photo, Progress, ScoreRing } from '../components/ui.jsx'
import { programById } from '../data/programs.js'
import { useI18n } from '../i18n/index.js'
import { evaluate, factsFor } from '../lib/score.js'
import { totalCredits, useUser } from '../store.jsx'
import { docsReadiness } from './Dashboard.jsx'

const ORDER = { preparing: 0, ready: 1, submitted: 2 }

// Application Tracker: все заявки студента — программа, статус подготовки, дедлайн, Score, готовность документов
export default function Applications() {
  const { t, fmtDate } = useI18n()
  const u = useUser()
  const apps = Object.values(u.apps).sort((a, b) => (ORDER[a.status] ?? 3) - (ORDER[b.status] ?? 3) || (a.createdAt < b.createdAt ? 1 : -1))
  const credits = totalCredits(u)

  return (
    <div className="container screen">
      <div className="page-head">
        <div>
          <h1 className="h1">{t('apps.title')}</h1>
          <p className="muted">{t('apps.subtitle')}</p>
        </div>
        <Link to="/pricing" className="credit-badge"><Icon name="credit" size={18} />{credits === Infinity ? t('credits.unlimited') : t('credits.left', { n: credits })}</Link>
      </div>

      {apps.length === 0 ? (
        <Empty icon="doc" text={t('apps.empty')}>
          <Link to="/programs" className="btn btn-dark">{t('apps.findProgram')}</Link>
        </Empty>
      ) : (
        <ul className="app-list">
          {apps.map((a) => {
            const p = programById(a.programId)
            const ev = evaluate(p, u.profile, factsFor(u, p.id))
            const r = docsReadiness(a, p)
            const days = p.deadline.date ? Math.ceil((new Date(p.deadline.date) - new Date()) / 864e5) : null
            const to = a.status === 'submitted' ? `/applications/${a.id}/after` : `/applications/${a.id}`
            return (
              <li key={a.id}>
                <Link to={to} className="app-row">
                  <Photo program={p} width={240} className="app-thumb" />
                  <span className="app-info">
                    <span className="row gap-s wrap">
                      <span className={`status-pill st-${a.status}`}>{t(`appStatus.${a.status}`)}</span>
                      {a.status === 'submitted' && a.post?.step && <span className="status-pill st-post">{t(`post.step.${a.post.step}`)}</span>}
                    </span>
                    <b className="app-title">{p.title}</b>
                    <span className="small muted">
                      <Icon name="calendar" size={14} /> {p.deadline.date ? `${fmtDate(p.deadline.date)}${days != null && days >= 0 ? ` · ${t('apps.daysLeft', { n: days })}` : ''}` : t('deadline.none')}
                    </span>
                    <span className="app-docs">
                      <small>{t('docs.ready', { done: r.done, total: r.total })}</small>
                      <Progress value={r.percent} label={t('docs.readiness')} />
                    </span>
                  </span>
                  <ScoreRing score={ev.score} size={64} />
                  <Icon name="next" size={20} className="app-arrow" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      <p className="small muted center-text">{t('apps.note')}</p>
    </div>
  )
}
