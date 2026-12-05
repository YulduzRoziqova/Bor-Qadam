import { Link, useParams } from 'react-router-dom'
import Icon, { ShieldCheck } from '../components/Icon.jsx'
import { useStartPreparation } from '../components/StartPrep.jsx'
import { BackButton, Photo, ReqList, ScoreRing } from '../components/ui.jsx'
import { programById } from '../data/programs.js'
import { useI18n } from '../i18n/index.js'
import { evaluate, factsFor } from '../lib/score.js'
import { appIdFor, useStore, useToast, useUser } from '../store.jsx'
import NotFound from './NotFound.jsx'

export const docLabel = (t, d) => t(`doc.${d.key}`)

// 3. Карточка программы / Program Details
export default function ProgramDetails() {
  const { id } = useParams()
  const { t, L, fmtDate } = useI18n()
  const { state, dispatch } = useStore()
  const u = useUser()
  const toast = useToast()
  const { start, modal } = useStartPreparation()
  const p = programById(id)
  if (!p) return <NotFound />
  const canScore = Boolean(state.session && u?.profile?.completed)
  const ev = canScore ? evaluate(p, u.profile, factsFor(u, p.id)) : null
  const saved = u?.saved.includes(p.id)
  const hasApp = Boolean(u?.apps[appIdFor(p.id)])
  const checkTo = `/check/${p.id}`

  const toggleSave = () => {
    if (!state.session) return
    dispatch({ type: 'saved/toggle', programId: p.id })
    toast(saved ? t('program.unsaved') : t('program.saved'))
  }

  const facts = [
    ['cap', t('program.type'), t(`type.${p.type}`)],
    ['clock', t('program.duration'), L(p.duration)],
    ['wallet', t('program.funding'), p.funding.verified ? L(p.funding) : t('program.fundingUnverified')],
    ['calendar', t('program.deadline'), p.deadline.date ? `${fmtDate(p.deadline.date)}${p.deadline.approx ? ` (${t('deadline.approx')})` : ''}` : t('deadline.none')],
    ['globe', t('program.docLanguage'), p.docLanguage ? `${p.docLanguage.langs.map((l) => t(`dl.${l}`)).join(' / ')}` : t('program.docLangUnknown')],
    ['user', t('program.provider'), L(p.provider)],
  ]

  return (
    <div className="program">
      <div className="program-cover">
        <Photo program={p} width={1400} alt={L(p.country)} />
        <span className="pcard-shade" aria-hidden="true" />
        <BackButton onPhoto />
        {state.session && (
          <button className={`round-btn on-photo save-btn ${saved ? 'saved' : ''}`} onClick={toggleSave} aria-pressed={saved} aria-label={t('program.save')}>
            <Icon name="heart" size={22} />
          </button>
        )}
        <div className="cover-text container">
          <span className="verified-row"><ShieldCheck size={22} /> {t('card.official')}</span>
          <h1>{p.title}</h1>
          <p className="pcard-loc"><Icon name="pin" size={15} strokeWidth={2} />{L(p.country)}</p>
        </div>
      </div>

      <div className="container program-layout">
        <div className="program-main">
          <ul className="pills static">{p.categories.map((c) => <li key={c} className="pill">{t(`cat.${c}`)}</li>)}</ul>
          <p className="lead">{L(p.summary)}</p>
          <ul className="fact-list">
            {facts.map(([icon, label, value]) => (
              <li key={label}><span className="fact-icon"><Icon name={icon} size={20} /></span><span><small>{label}</small>{value}</span></li>
            ))}
          </ul>

          <section className="block">
            <div className="row between gap-s wrap"><h2>{t('program.score')}</h2>{ev && <ScoreRing score={ev.score} size={72} />}</div>
            {ev ? (
              <>
                <p className="small muted">{ev.score == null ? t('score.naLong') : t('score.explain')}</p>
                <ReqList ev={ev} />
                {ev.unknown.length > 0 && (
                  <p className="tip"><Icon name="upload" size={18} />{t('program.uploadToVerify')} <Link to={checkTo}>{t('program.checkCv')}</Link></p>
                )}
              </>
            ) : (
              <div className="card"><p>{t('program.loginForScore')}</p><Link to={`/auth?next=${encodeURIComponent(`/programs/${p.id}`)}`} className="btn btn-dark btn-sm">{t('welcome.login')}</Link></div>
            )}
          </section>

          <section className="block">
            <h2>{t('program.documents')}</h2>
            <ul className="doc-chips">{p.documents.map((d) => <li key={d.key}>{docLabel(t, d)}</li>)}</ul>
            {p.docLanguage && <p className="small muted">{L(p.docLanguage.note)}</p>}
          </section>

          <p className="small muted source-line">
            <Icon name="external" size={15} /> {t('source.official')}: <a href={p.url} target="_blank" rel="noreferrer">{new URL(p.url).hostname}</a> · {t('source.checked', { date: fmtDate(p.verifiedAt) })}
          </p>
        </div>

        <aside className="program-aside">
          <div className="card sticky">
            {p.funding.verified && <p className="aside-price">{L(p.funding)}</p>}
            <p className="muted small">{t('program.asideText')}</p>
            <Link to={checkTo} className="btn btn-light btn-block">{t('program.checkCv')}</Link>
            <button className="btn btn-dark btn-block btn-xl" onClick={() => start(p.id)}>{hasApp ? t('prep.open') : t('prep.start')}</button>
            <a href={p.url} target="_blank" rel="noreferrer" className="btn btn-ghost-plain btn-block">{t('source.officialSite')} <Icon name="external" size={16} /></a>
          </div>
        </aside>
      </div>

      <div className="action-bar">
        <Link to={checkTo} className="btn btn-light">{t('program.checkCvShort')}</Link>
        <button className="btn btn-dark grow" onClick={() => start(p.id)}>{hasApp ? t('prep.open') : t('prep.start')}</button>
      </div>
      {modal}
    </div>
  )
}
