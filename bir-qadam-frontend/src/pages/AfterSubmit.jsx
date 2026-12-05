import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { BackButton, Photo, ProgramCard, ReqList, ScoreRing } from '../components/ui.jsx'
import { INTERVIEW_QUESTIONS, PROGRAMS, programById } from '../data/programs.js'
import { useI18n } from '../i18n/index.js'
import { interviewFeedback, responseLetter } from '../lib/drafts.js'
import { download } from '../lib/files.js'
import { evaluate, factsFor, recommend } from '../lib/score.js'
import { useStore, useToast, useUser } from '../store.jsx'
import NotFound from './NotFound.jsx'

// Путь после подачи (Pro): 10 трекер → интервью → доп. запрос → решение вуза → оффер → виза и переезд / отказ
export const POST_STEPS = ['submitted', 'interview_prep', 'interview', 'extra_q', 'extra', 'decision', 'offer', 'visa', 'enrolled', 'decline', 'rejected']
const VISA_ITEMS = [1, 2, 3, 4, 5, 6, 7, 8]
const FINAL = ['enrolled', 'decline', 'rejected']

function LetterBox({ value, onChange, fileName }) {
  const { t } = useI18n()
  const toast = useToast()
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); toast(t('common.copied')) } catch { toast(t('common.copyFail'), 'error') }
  }
  return (
    <>
      <textarea className="input letter-box" rows={12} value={value} onChange={(e) => onChange(e.target.value)} aria-label={t('post.letter')} />
      <p className="tiny muted">{t('post.letterNote')}</p>
      <div className="row gap-s wrap">
        <button className="btn btn-light btn-sm" onClick={copy}><Icon name="doc" size={16} />{t('common.copy')}</button>
        <button className="btn btn-light btn-sm" onClick={() => download(fileName, value)}><Icon name="download" size={16} />.txt</button>
      </div>
    </>
  )
}

function MockInterview({ program, post, patch }) {
  const { t, lang } = useI18n()
  const qs = INTERVIEW_QUESTIONS[lang] || INTERVIEW_QUESTIONS.ru
  const [i, setI] = useState(0)
  const answers = post.answers || {}
  const fb = post.feedback || {}
  const [draft, setDraft] = useState(answers[i] || '')
  const go = (n) => { setI(n); setDraft(answers[n] || '') }
  const check = () => {
    if (!draft.trim()) return
    patch({ answers: { ...answers, [i]: draft }, feedback: { ...fb, [i]: interviewFeedback(draft, program, lang) } })
  }
  const f = fb[i]
  return (
    <div className="mock">
      <div className="q-dots" role="tablist" aria-label={t('iv.questions')}>
        {qs.map((_, n) => (
          <button key={n} role="tab" aria-selected={n === i} className={`${n === i ? 'active' : ''} ${fb[n] ? 'done' : ''}`} onClick={() => go(n)}>{n + 1}</button>
        ))}
      </div>
      <p className="ai-q"><span className="ai-badge"><Icon name="sparkle" size={16} /></span>{qs[i]}</p>
      <textarea className="input" rows={6} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t('iv.placeholder')} aria-label={t('iv.answer')} />
      <div className="row gap-s wrap">
        <button className="btn btn-dark btn-sm" onClick={check} disabled={!draft.trim()}>{t('iv.check')}</button>
        {i < qs.length - 1 && <button className="btn btn-light btn-sm" onClick={() => go(i + 1)}>{t('iv.nextQ')}</button>}
      </div>
      {f && (
        <div className="iv-feedback card-plain">
          <div className="row gap-s"><ScoreRing score={f.score} size={60} /><p className="small"><b>{t('iv.feedback')}</b><br />{t('iv.words', { n: f.words })}</p></div>
          {f.notes.length ? <ul className="weak-list">{f.notes.map((n) => <li key={n}>{t(`iv.note.${n}`)}</li>)}</ul> : <p className="small good-text">{t('iv.great')}</p>}
        </div>
      )}
    </div>
  )
}

export default function AfterSubmit() {
  const { appId } = useParams()
  const { t, L, fmtDate } = useI18n()
  const { dispatch } = useStore()
  const u = useUser()
  const toast = useToast()
  const app = u.apps[appId]
  if (!app) return <NotFound />
  const p = programById(app.programId)
  const post = app.post || { step: 'submitted' }
  const step = post.step
  const trail = post.trail || []
  const patch = (x) => dispatch({ type: 'post/patch', appId, patch: x })
  const to = (next, extra = {}) => {
    patch({ ...extra, step: next, trail: [...trail, step] })
    dispatch({ type: 'app/event', appId, event: `post.${next}` })
    window.scrollTo(0, 0)
  }
  const back = () => trail.length && patch({ step: trail[trail.length - 1], trail: trail.slice(0, -1) })

  if (app.status !== 'submitted') {
    return (
      <div className="container screen narrow">
        <div className="check-head"><BackButton to={`/applications/${appId}`} /><h1 className="h2 grow">{t('post.title')}</h1></div>
        <section className="card"><p>{t('post.notSubmitted')}</p><Link className="btn btn-dark" to={`/applications/${appId}?stage=completion`}>{t('stage.completion')}</Link></section>
      </div>
    )
  }

  if (u.plan !== 'pro') {
    return (
      <div className="container screen narrow">
        <div className="check-head"><BackButton to="/applications" /><Photo program={p} width={200} className="thumb" /><div className="grow"><p className="small muted">{t('post.title')}</p><h1 className="h2">{p.title}</h1></div></div>
        <section className="card pro-lock">
          <span className="lock-ico"><Icon name="crown" size={28} /></span>
          <h2 className="h3">{t('post.proTitle')}</h2>
          <p className="muted">{t('post.proText')}</p>
          <ul className="check-ul">{['post.pro.1', 'post.pro.2', 'post.pro.3', 'post.pro.4'].map((k) => <li key={k}><Icon name="check" size={16} />{t(k)}</li>)}</ul>
          <p className="small"><b>{t('complete.done', { date: fmtDate(app.submittedAt) })}</b></p>
          <Link to="/pricing?from=tracker" className="btn btn-dark">{t('post.getPro')}</Link>
        </section>
      </div>
    )
  }

  const ev = evaluate(p, u.profile, factsFor(u, p.id))
  const alternatives = recommend(u, PROGRAMS.filter((x) => x.id !== p.id && !u.apps[`app-${x.id}`]), 3)
  const visa = post.visa || {}
  const visaDone = VISA_ITEMS.filter((n) => visa[n]).length
  const name = (s) => `${s}-${p.id}.txt`

  const cards = {
    submitted: (
      <>
        <h2>{t('post.q.invited')}</h2>
        <p className="muted">{t('post.submittedText', { date: fmtDate(app.submittedAt) })}</p>
        <div className="answer-row">
          <button className="btn btn-dark" onClick={() => to('interview_prep', { invited: true })}>{t('common.yes')}</button>
          <button className="btn btn-light" onClick={() => to('extra_q', { invited: false })}>{t('post.noInterview')}</button>
        </div>
      </>
    ),
    interview_prep: (
      <>
        <h2>{t('post.mockTitle')}</h2>
        <p className="muted">{t('post.mockText')}</p>
        <MockInterview program={p} post={post} patch={patch} />
        <div className="answer-row"><button className="btn btn-dark" onClick={() => to('interview')}>{t('post.toRealInterview')}</button></div>
      </>
    ),
    interview: (
      <>
        <h2>{t('post.interviewTitle')}</h2>
        <label className="label" htmlFor="iv-date">{t('post.interviewDate')}</label>
        <input id="iv-date" type="date" className="input" value={post.interviewDate || ''} onChange={(e) => patch({ interviewDate: e.target.value })} />
        <ul className="check-ul">{[1, 2, 3].map((n) => <li key={n}><Icon name="check" size={16} />{t(`post.ivTip.${n}`)}</li>)}</ul>
        <div className="answer-row"><button className="btn btn-dark" onClick={() => to('extra_q')}>{t('post.interviewDone')}</button></div>
      </>
    ),
    extra_q: (
      <>
        <h2>{t('post.q.extra')}</h2>
        <p className="muted">{t('post.extraText')}</p>
        <div className="answer-row">
          <button className="btn btn-dark" onClick={() => to('extra')}>{t('common.yes')}</button>
          <button className="btn btn-light" onClick={() => to('decision')}>{t('common.no')}</button>
        </div>
      </>
    ),
    extra: (
      <>
        <h2>{t('post.extraTitle')}</h2>
        <label className="label" htmlFor="req-text">{t('post.extraPaste')}</label>
        <textarea id="req-text" className="input" rows={4} value={post.request || ''} onChange={(e) => patch({ request: e.target.value })} placeholder={t('post.extraPlaceholder')} />
        <button className="btn btn-light btn-sm" onClick={() => patch({ reply: responseLetter('extra', { program: p, profile: u.profile, request: post.request, lang: post.letterLang || 'en' }) })}>
          <Icon name="sparkle" size={16} />{post.reply ? t('post.regenerate') : t('post.helpReply')}
        </button>
        <div className="segmented small-seg" role="group" aria-label={t('dl.title')}>
          {['en', 'ru', 'uz'].map((l) => <button key={l} className={(post.letterLang || 'en') === l ? 'active' : ''} onClick={() => patch({ letterLang: l, reply: post.reply ? responseLetter('extra', { program: p, profile: u.profile, request: post.request, lang: l }) : post.reply })}>{l.toUpperCase()}</button>)}
        </div>
        {post.reply && <LetterBox value={post.reply} onChange={(v) => patch({ reply: v })} fileName={name('reply')} />}
        <div className="answer-row"><button className="btn btn-dark" onClick={() => to('decision')}>{t('post.replySent')}</button></div>
      </>
    ),
    decision: (
      <>
        <h2>{t('post.q.decision')}</h2>
        <p className="muted">{t('post.decisionText')}</p>
        <div className="answer-row">
          <button className="btn btn-dark" onClick={() => to('offer', { decision: 'accepted' })}><Icon name="trophy" size={18} />{t('post.accepted')}</button>
          <button className="btn btn-light" onClick={() => to('rejected', { decision: 'rejected' })}>{t('post.rejectedBtn')}</button>
        </div>
      </>
    ),
    offer: (
      <>
        <h2>{t('post.q.offer')}</h2>
        <p className="muted">{t('post.offerText')}</p>
        <div className="answer-row">
          <button className="btn btn-dark" onClick={() => to('visa', { acceptedOffer: true })}>{t('post.acceptOffer')}</button>
          <button className="btn btn-light" onClick={() => to('decline', { acceptedOffer: false, declineLetter: responseLetter('decline', { program: p, profile: u.profile, lang: 'en' }) })}>{t('post.declineOffer')}</button>
        </div>
      </>
    ),
    visa: (
      <>
        <h2>{t('post.visaTitle')}</h2>
        <p className="small muted">{t('post.visaNote', { country: L(p.country) })}</p>
        <p className="small"><b>{visaDone}/{VISA_ITEMS.length}</b></p>
        <ul className="visa-list">
          {VISA_ITEMS.map((n) => (
            <li key={n}>
              <label className="check-row">
                <input type="checkbox" checked={Boolean(visa[n])} onChange={(e) => patch({ visa: { ...visa, [n]: e.target.checked } })} />
                <span>{t(`visa.${n}`)}</span>
              </label>
            </li>
          ))}
        </ul>
        <div className="answer-row"><button className="btn btn-dark" disabled={visaDone < VISA_ITEMS.length} onClick={() => { to('enrolled'); toast(t('post.enrolledToast')) }}>{t('post.enrolledBtn')}</button></div>
        {visaDone < VISA_ITEMS.length && <p className="tiny muted">{t('post.visaLeft', { n: VISA_ITEMS.length - visaDone })}</p>}
      </>
    ),
    enrolled: (
      <div className="final final-good">
        <span className="final-ico"><Icon name="cap" size={34} /></span>
        <h2>{t('post.enrolledTitle')}</h2>
        <p className="muted">{t('post.enrolledText', { title: p.title })}</p>
        <Link to="/dashboard" className="btn btn-dark">{t('nav.home')}</Link>
      </div>
    ),
    decline: (
      <>
        <h2>{t('post.declineTitle')}</h2>
        <p className="muted">{t('post.declineText')}</p>
        <LetterBox value={post.declineLetter || ''} onChange={(v) => patch({ declineLetter: v })} fileName={name('decline')} />
        <h3>{t('post.whatNext')}</h3>
        <div className="answer-row">
          <Link to="/applications" className="btn btn-dark">{t('post.otherOffer')}</Link>
          <Link to="/programs" className="btn btn-light">{t('post.toCatalog')}</Link>
        </div>
      </>
    ),
    rejected: (
      <>
        <h2>{t('post.rejectTitle')}</h2>
        <p className="muted">{t('post.rejectText')}</p>
        <div className="card-plain">
          <div className="row between gap-s wrap"><h3>{t('post.rejectReq')}</h3><ScoreRing score={ev.score} size={60} /></div>
          <ReqList ev={ev} compact />
          <ul className="check-ul">{[1, 2, 3].map((n) => <li key={n}><Icon name="sparkle" size={16} />{t(`post.rejectTip.${n}`)}</li>)}</ul>
        </div>
        <h3>{t('post.alternatives')}</h3>
        {alternatives.length ? <div className="grid-cards">{alternatives.map((a) => <ProgramCard key={a.program.id} program={a.program} score={a.ev.score} />)}</div>
          : <p className="muted small">{t('post.noAlternatives')}</p>}
        <div className="answer-row"><Link to="/programs" className="btn btn-dark">{t('post.backToCatalog')}</Link></div>
      </>
    ),
  }

  return (
    <div className="container screen">
      <div className="check-head">
        <BackButton to="/applications" />
        <Photo program={p} width={200} className="thumb" />
        <div className="grow"><p className="small muted">{t('post.title')} · Pro</p><h1 className="h2">{p.title}</h1></div>
      </div>

      <div className="post-grid">
        <ol className="post-path" aria-label={t('post.path')}>
          {[...trail, step].map((s, i, all) => (
            <li key={`${s}-${i}`} className={i === all.length - 1 ? 'now' : 'done'}>
              <span className="pp-dot">{i === all.length - 1 ? i + 1 : <Icon name="check" size={13} strokeWidth={2.6} />}</span>
              <span>{t(`post.step.${s}`)}</span>
            </li>
          ))}
          {!FINAL.includes(step) && <li className="later"><span className="pp-dot">…</span><span>{t('post.step.final')}</span></li>}
        </ol>
        <section className="card post-card" aria-live="polite">
          {cards[step]}
          {trail.length > 0 && step !== 'enrolled' && (
            <button className="btn btn-ghost-plain btn-sm undo-step" onClick={back}><Icon name="undo" size={15} />{t('post.undo')}</button>
          )}
        </section>
      </div>
      <p className="small muted center-text">{t('post.disclaimer')}</p>
    </div>
  )
}
