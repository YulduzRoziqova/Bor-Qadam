import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { BackButton, Modal, Photo, Progress, ReqList, ScoreRing } from '../components/ui.jsx'
import { programById } from '../data/programs.js'
import { useI18n } from '../i18n/index.js'
import { reply } from '../lib/assistant.js'
import { validateFile } from '../lib/files.js'
import { evaluate, factsFor } from '../lib/score.js'
import { useStore, useToast, useUser } from '../store.jsx'
import { docsReadiness } from './Dashboard.jsx'
import { docLabel } from './ProgramDetails.jsx'
import NotFound from './NotFound.jsx'

export const STAGES = ['requirements', 'profile', 'checklist', 'documents', 'review', 'completion']
export const AI_TYPES = ['cv', 'motivation', 'sop', 'essay']
const DONE = ['ready', 'uploaded', 'received']

function stageDone(stage, app, program, ev) {
  const r = docsReadiness(app, program)
  switch (stage) {
    case 'requirements': return Boolean(app.seen?.requirements)
    case 'profile': return Boolean(app.seen?.profile)
    case 'checklist': return r.done === r.total
    case 'documents': return program.documents.filter((d) => AI_TYPES.includes(d.type)).every((d) => app.docs[d.key]?.status === 'ready')
    case 'review': return ['ready', 'submitted'].includes(app.status)
    case 'completion': return app.status === 'submitted'
    default: return false
  }
}

function Assistant({ app, program, stage }) {
  const { t, L, lang } = useI18n()
  const { dispatch } = useStore()
  const u = useUser()
  const [text, setText] = useState('')
  const box = useRef(null)
  const msgs = [{ role: 'ai', text: t('ai.hello', { title: program.title }) }, ...app.chat]
  useEffect(() => { box.current?.scrollTo(0, box.current.scrollHeight) }, [app.chat.length])
  const nextLabel = t(`ai.nextFor.${stage}`)
  const send = (m) => {
    const q = (m ?? text).trim()
    if (!q) return
    const answer = reply(q, {
      lang, program, user: u, app, t, L,
      docLabel: (d) => docLabel(t, d), langLabel: (l) => t(`dl.${l}`), nextStepLabel: nextLabel,
    })
    dispatch({ type: 'chat/add', appId: app.id, messages: [{ role: 'me', text: q }, { role: 'ai', text: answer }] })
    setText('')
  }
  const chips = ['ai.q.requirements', 'ai.q.documents', 'ai.q.language', 'ai.q.score', 'ai.q.deadline', 'ai.q.next']
  return (
    <div className="assistant">
      <div className="assistant-head"><span className="ai-badge"><Icon name="sparkle" size={18} /></span><div><b>AI Assistant</b><small>{t('ai.context', { stage: t(`stage.${stage}`) })}</small></div></div>
      <div className="chat" ref={box} aria-live="polite">
        {msgs.map((m, i) => <p key={i} className={`msg msg-${m.role}`}>{m.text}</p>)}
      </div>
      <div className="chips-row">{chips.map((c) => <button key={c} className="pill small-pill" onClick={() => send(t(c))}>{t(c)}</button>)}</div>
      <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send() }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('ai.placeholder')} aria-label={t('ai.placeholder')} />
        <button className="round-btn dark" aria-label={t('ai.send')}><Icon name="send" size={20} /></button>
      </form>
      <p className="tiny muted">{t('ai.disclaimer')}</p>
    </div>
  )
}

function DocRow({ app, program, d }) {
  const { t } = useI18n()
  const { dispatch } = useStore()
  const toast = useToast()
  const [refOpen, setRefOpen] = useState(false)
  const input = useRef(null)
  const doc = app.docs[d.key]
  const status = doc?.status || 'todo'
  const upload = (file) => {
    const err = validateFile(file)
    if (err) { toast(t(err), 'error'); return }
    dispatch({ type: 'doc/patch', appId: app.id, docKey: d.key, patch: { status: 'uploaded', fileName: file.name, uploadedAt: new Date().toISOString() } })
    toast(t('docs.uploaded', { name: file.name }))
  }
  return (
    <li className={`doc-row st-${status}`}>
      <span className="doc-ico"><Icon name={DONE.includes(status) ? 'check' : 'file'} size={18} /></span>
      <span className="grow">
        <b>{docLabel(t, d)}</b>
        <small>{t(`docStatus.${status}`)}{doc?.fileName ? ` · ${doc.fileName}` : ''}{doc?.language ? ` · ${t(`dl.${doc.language}`)}` : ''}</small>
      </span>
      {AI_TYPES.includes(d.type) ? (
        <Link to={`/applications/${app.id}/doc/${d.key}`} className="btn btn-dark btn-sm">{status === 'todo' ? t('docs.prepare') : t('docs.open')}</Link>
      ) : d.type === 'reference' ? (
        <>
          <button className="btn btn-light btn-sm" onClick={() => setRefOpen(true)}>{status === 'received' ? t('docs.received') : t('docs.howToRequest')}</button>
          <Modal open={refOpen} title={t('docs.refTitle')} onClose={() => setRefOpen(false)}
            actions={<>
              <button className="btn btn-light" onClick={() => setRefOpen(false)}>{t('common.close')}</button>
              <button className="btn btn-dark" onClick={() => {
                dispatch({ type: 'doc/patch', appId: app.id, docKey: d.key, patch: { status: status === 'received' ? 'todo' : 'received' } })
                setRefOpen(false)
              }}>{status === 'received' ? t('docs.markNotReceived') : t('docs.markReceived')}</button>
            </>}>
            <p>{t('docs.refText')}</p>
            <ol className="plain-ol"><li>{t('docs.ref1')}</li><li>{t('docs.ref2')}</li><li>{t('docs.ref3')}</li></ol>
          </Modal>
        </>
      ) : (
        <>
          <input ref={input} type="file" accept=".pdf,.docx" className="sr-only" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} aria-label={docLabel(t, d)} />
          <button className="btn btn-light btn-sm" onClick={() => input.current?.click()}>{status === 'uploaded' ? t('docs.replace') : t('docs.upload')}</button>
        </>
      )}
    </li>
  )
}

// AI Application Coach: этапы слева, содержание в центре, AI Assistant справа (на телефоне — вкладки)
export default function Coach() {
  const { appId } = useParams()
  const [params, setParams] = useSearchParams()
  const { t, L, fmtDate } = useI18n()
  const { dispatch } = useStore()
  const u = useUser()
  const nav = useNavigate()
  const toast = useToast()
  const app = u.apps[appId]
  const stage = STAGES.includes(params.get('stage')) ? params.get('stage') : app?.stage || 'requirements'
  const [pane, setPane] = useState('main')

  useEffect(() => {
    if (!app) return
    if (app.stage !== stage || !app.seen?.[stage]) {
      dispatch({ type: 'app/patch', appId, patch: { stage, seen: { ...(app.seen || {}), [stage]: true } } })
    }
  }, [stage, appId]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!app) return <NotFound />
  const p = programById(app.programId)
  const ev = evaluate(p, u.profile, factsFor(u, p.id))
  const r = docsReadiness(app, p)
  const go = (s) => { setParams({ stage: s }); setPane('main') }
  const idx = STAGES.indexOf(stage)
  const missing = p.documents.filter((d) => !DONE.includes(app.docs[d.key]?.status))
  const aiNotReady = p.documents.filter((d) => AI_TYPES.includes(d.type) && app.docs[d.key]?.status !== 'ready')

  const markReady = () => {
    dispatch({ type: 'app/patch', appId, patch: { status: 'ready' } })
    dispatch({ type: 'app/event', appId, event: 'ready' })
    toast(t('review.readyToast'))
    go('completion')
  }
  const submitted = () => {
    dispatch({ type: 'app/patch', appId, patch: { status: 'submitted', submittedAt: new Date().toISOString(), post: { step: 'submitted' } } })
    dispatch({ type: 'app/event', appId, event: 'submitted' })
    toast(t('complete.toast'))
    nav(`/applications/${appId}/after`)
  }

  const content = {
    requirements: (
      <>
        <h2>{t('stage.requirements')}</h2>
        <p className="muted">{L(p.summary)}</p>
        <ul className="req-plain">
          {p.requirements.map((rq, i) => (
            <li key={i}><Icon name={rq.verified ? 'check' : 'help'} size={18} />
              <span><b>{t(`req.${rq.kind}`, { ...rq, allowed: (rq.allowed || []).map((y) => t(`year.${y}`)).join(', '), max: rq.max != null ? rq.max + 1 : '' })}</b>
                <small>{rq.verified ? t('req.verified') : t(`reason.notVerified.${rq.note || 'generic'}`, { min: rq.min })}</small></span></li>
          ))}
        </ul>
        <p className="small"><Icon name="calendar" size={15} /> {t('program.deadline')}: {p.deadline.date ? `${fmtDate(p.deadline.date)}${p.deadline.approx ? ` (${t('deadline.approx')})` : ''}` : t('deadline.none')}</p>
        <p className="small muted">{t('source.official')}: <a href={p.url} target="_blank" rel="noreferrer">{new URL(p.url).hostname}</a> · {t('source.checked', { date: fmtDate(p.verifiedAt) })}</p>
        <button className="btn btn-dark" onClick={() => go('profile')}>{t('common.next')}: {t('stage.profile')}</button>
      </>
    ),
    profile: (
      <>
        <div className="row between gap-s wrap"><h2>{t('stage.profile')}</h2><ScoreRing score={ev.score} size={84} /></div>
        <p className="small muted">{ev.score == null ? t('score.naLong') : t('score.explain')}</p>
        <ReqList ev={ev} />
        <div className="row gap-s wrap">
          <Link to={`/check/${p.id}`} className="btn btn-light"><Icon name="upload" size={18} />{t('program.checkCv')}</Link>
          <Link to="/profile" className="btn btn-light">{t('profile.edit')}</Link>
          <button className="btn btn-dark" onClick={() => go('checklist')}>{t('common.next')}: {t('stage.checklist')}</button>
        </div>
      </>
    ),
    checklist: (
      <>
        <h2>{t('stage.checklist')}</h2>
        <p className="small muted">{t('docs.ready', { done: r.done, total: r.total })}</p>
        <Progress value={r.percent} label={t('docs.readiness')} />
        <ul className="doc-rows">{p.documents.map((d) => <DocRow key={d.key} app={app} program={p} d={d} />)}</ul>
        <button className="btn btn-dark" onClick={() => go('documents')}>{t('common.next')}: {t('stage.documents')}</button>
      </>
    ),
    documents: (
      <>
        <h2>{t('stage.documents')}</h2>
        <p className="muted small">{t('docs.prepIntro')}</p>
        <div className="doc-tiles">
          {p.documents.filter((d) => AI_TYPES.includes(d.type)).map((d) => {
            const doc = app.docs[d.key]
            return (
              <Link key={d.key} to={`/applications/${app.id}/doc/${d.key}`} className={`doc-tile st-${doc?.status || 'todo'}`}>
                <Icon name="file" size={26} />
                <b>{docLabel(t, d)}</b>
                <small>{t(`docStatus.${doc?.status || 'todo'}`)}{doc?.versions?.length ? ` · ${t('editor.versionsN', { n: doc.versions.length })}` : ''}</small>
                <span className="tile-actions"><span>{t('docs.uploadImprove')}</span><span>{t('docs.createAi')}</span></span>
              </Link>
            )
          })}
        </div>
        <button className="btn btn-dark" onClick={() => go('review')}>{t('common.next')}: {t('stage.review')}</button>
      </>
    ),
    review: (
      <>
        <h2>{t('stage.review')}</h2>
        <ul className="review-list">
          <li className={missing.length ? 'bad' : 'ok'}><Icon name={missing.length ? 'alert' : 'check'} size={18} />{missing.length ? t('review.missing', { list: missing.map((d) => docLabel(t, d)).join(', ') }) : t('review.docsOk')}</li>
          <li className={aiNotReady.length ? 'bad' : 'ok'}><Icon name={aiNotReady.length ? 'alert' : 'check'} size={18} />{aiNotReady.length ? t('review.notFinal', { list: aiNotReady.map((d) => docLabel(t, d)).join(', ') }) : t('review.textsOk')}</li>
          <li className={ev.fails.length ? 'bad' : 'ok'}><Icon name={ev.fails.length ? 'alert' : 'check'} size={18} />{ev.fails.length ? t('review.fails', { n: ev.fails.length }) : t('review.reqOk')}</li>
          {ev.unknown.length > 0 && <li className="warn"><Icon name="help" size={18} />{t('review.unknown', { n: ev.unknown.length })}</li>}
        </ul>
        <div className="decision card">
          <h3>{t('review.question')}</h3>
          {missing.length || aiNotReady.length ? (
            <>
              <p className="small muted">{t('review.notReady')}</p>
              <div className="row gap-s wrap">
                <button className="btn btn-dark" onClick={() => go(missing.some((d) => !AI_TYPES.includes(d.type)) ? 'checklist' : 'documents')}>{t('review.fix')}</button>
              </div>
            </>
          ) : (
            <>
              <p className="small muted">{t('review.allGood')}</p>
              <button className="btn btn-dark" onClick={markReady}>{t('review.confirm')}</button>
            </>
          )}
        </div>
      </>
    ),
    completion: (
      <>
        <h2>{t('stage.completion')}</h2>
        {app.status === 'submitted' ? (
          <div className="card">
            <p><b>{t('complete.done', { date: fmtDate(app.submittedAt) })}</b></p>
            <Link to={`/applications/${app.id}/after`} className="btn btn-dark">{t('complete.tracker')}</Link>
          </div>
        ) : app.status !== 'ready' ? (
          <div className="card"><p>{t('complete.notReady')}</p><button className="btn btn-dark" onClick={() => go('review')}>{t('stage.review')}</button></div>
        ) : (
          <>
            <p className="muted">{t('complete.text')}</p>
            <ol className="plain-ol">
              <li>{t('complete.s1')}</li><li>{t('complete.s2')}</li><li>{t('complete.s3')}</li>
            </ol>
            <div className="row gap-s wrap">
              <a href={p.url} target="_blank" rel="noreferrer" className="btn btn-light">{t('source.officialSite')} <Icon name="external" size={16} /></a>
              <button className="btn btn-dark" onClick={submitted}>{t('complete.iSubmitted')}</button>
            </div>
            <p className="small muted">{t('complete.disclaimer')}</p>
          </>
        )}
      </>
    ),
  }

  return (
    <div className="container screen coach">
      <div className="check-head">
        <BackButton to="/applications" />
        <Photo program={p} width={200} className="thumb" />
        <div className="grow"><p className="small muted">AI Application Coach</p><h1 className="h2">{p.title}</h1></div>
        <span className={`status-pill st-${app.status}`}>{t(`appStatus.${app.status}`)}</span>
      </div>

      <div className="segmented wide coach-tabs" role="tablist">
        {['stages', 'main', 'ai'].map((x) => (
          <button key={x} role="tab" aria-selected={pane === x} className={pane === x ? 'active' : ''} onClick={() => setPane(x)}>{t(`coach.pane.${x}`)}</button>
        ))}
      </div>

      <div className={`coach-grid pane-${pane}`}>
        <nav className="stages" aria-label={t('coach.stages')}>
          <ol>
            {STAGES.map((s, i) => (
              <li key={s}>
                <button className={`${s === stage ? 'current' : ''} ${stageDone(s, app, p, ev) ? 'done' : ''}`} onClick={() => go(s)} aria-current={s === stage ? 'step' : undefined}>
                  <span className="st-num">{stageDone(s, app, p, ev) ? <Icon name="check" size={14} strokeWidth={2.6} /> : i + 1}</span>
                  <span>{t(`stage.${s}`)}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="stage-progress"><small>{t('docs.ready', { done: r.done, total: r.total })}</small><Progress value={r.percent} label={t('docs.readiness')} /></div>
        </nav>
        <section className="coach-main card-plain" aria-live="polite">
          <p className="small muted">{t('coach.stageOf', { n: idx + 1, total: STAGES.length })}</p>
          {content[stage]}
        </section>
        <aside className="coach-ai"><Assistant app={app} program={p} stage={stage} /></aside>
      </div>
    </div>
  )
}
