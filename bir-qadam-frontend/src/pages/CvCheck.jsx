import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { useStartPreparation } from '../components/StartPrep.jsx'
import { BackButton, Dropzone, Photo, ReqList, ScoreRing } from '../components/ui.jsx'
import { programById } from '../data/programs.js'
import { useI18n } from '../i18n/index.js'
import { analyzeCv } from '../lib/analyze.js'
import { extractText, validateFile } from '../lib/files.js'
import { evaluate } from '../lib/score.js'
import { appIdFor, useStore, useUser } from '../store.jsx'
import { docLabel } from './ProgramDetails.jsx'
import NotFound from './NotFound.jsx'

const STAGES = ['an.progress.read', 'an.progress.structure', 'an.progress.requirements', 'an.progress.recs']

export function Categories({ list }) {
  const { t } = useI18n()
  return (
    <ul className="cats">
      {list.map((c) => (
        <li key={c.key} className={`cat cat-${c.score < 50 ? 'low' : c.score < 70 ? 'mid' : c.score < 85 ? 'good' : 'top'}`}>
          <div className="row between"><span>{t(`an.cat.${c.key}`)}</span><b>{c.score}</b></div>
          <div className="bar"><span style={{ width: `${c.score}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}

export function Findings({ analysis }) {
  const { t } = useI18n()
  return (
    <div className="two-col">
      <section className="card">
        <h3>{t('an.strengths')}</h3>
        {analysis.strengths.length ? <ul className="good-list">{analysis.strengths.map((s, i) => <li key={i}>{t(s.key, s.vars)}</li>)}</ul>
          : <p className="muted small">{t('an.noStrengths')}</p>}
      </section>
      <section className="card">
        <h3>{t('an.improvements')}</h3>
        {analysis.improvements.length ? <ul className="weak-list">{analysis.improvements.map((s, i) => <li key={i} className={`sev-${s.severity}`}>{t(s.key, { ...s.vars, list: (s.vars?.list || []).map((x) => t(`an.sec.${x}`)).join(', ') })}</li>)}</ul>
          : <p className="muted small">{t('an.noImprovements')}</p>}
      </section>
    </div>
  )
}

// 5–9. Загрузка CV → проверка файла → AI-анализ → результат → рекомендации → исправление и повторная проверка
export default function CvCheck() {
  const { programId } = useParams()
  const { t } = useI18n()
  const { dispatch } = useStore()
  const u = useUser()
  const nav = useNavigate()
  const { start, modal } = useStartPreparation()
  const p = programById(programId)
  const checks = u.checks[programId] || []
  const [view, setView] = useState(checks.length ? 'result' : 'upload')
  const [error, setError] = useState('')
  const [stage, setStage] = useState(0)

  useEffect(() => {
    if (view !== 'analyzing') return
    const id = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 650)
    return () => clearInterval(id)
  }, [view])

  if (!p) return <NotFound />
  const last = checks[0]
  const prev = checks[1]
  const ev = evaluate(p, u.profile, last?.analysis?.facts || {})
  const hasApp = Boolean(u.apps[appIdFor(p.id)])
  const missingDocs = p.documents.filter((d) => d.type !== 'cv')

  const onFile = async (file) => {
    setError('')
    const err = validateFile(file)
    if (err) { setError(err); return }
    setView('analyzing')
    setStage(0)
    try {
      const [text] = await Promise.all([extractText(file), new Promise((r) => setTimeout(r, 2200))])
      const analysis = analyzeCv(text, p, u.profile)
      dispatch({ type: 'check/add', programId: p.id, check: { id: Date.now().toString(36), date: new Date().toISOString(), fileName: file.name, text: text.slice(0, 20000), analysis } })
      setView('result')
    } catch (e) {
      setError(e.message?.startsWith('file.') ? e.message : 'file.read')
      setView('upload')
    }
  }

  const improveWithAi = () => {
    if (u.plan === 'free' && !hasApp) nav(`/pricing?from=improve&program=${p.id}`)
    else if (hasApp) nav(`/applications/${appIdFor(p.id)}/doc/cv`)
    else start(p.id)
  }

  return (
    <div className="container screen narrow-wide">
      <div className="check-head">
        <BackButton to={`/programs/${p.id}`} />
        <Photo program={p} width={200} className="thumb" />
        <div className="grow"><p className="small muted">{t('check.title')}</p><h1 className="h2">{p.title}</h1></div>
      </div>

      <ol className="flow-steps" aria-label={t('check.steps')}>
        {['check.s.upload', 'check.s.analysis', 'check.s.result', 'check.s.recs'].map((k, i) => {
          const active = { upload: 0, analyzing: 1, result: 3 }[view]
          return <li key={k} className={i <= active ? 'on' : ''}><span>{i + 1}</span>{t(k)}</li>
        })}
      </ol>

      {view === 'upload' && (
        <section className="card">
          <h2 className="h3">{t('check.uploadTitle')}</h2>
          <p className="muted small">{t('check.uploadText')}</p>
          <Dropzone id="cv-file" onFile={onFile} />
          {error && (
            <div className="alert alert-error format-error" role="alert">
              <Icon name="alert" size={20} />
              <div><b>{t('file.errorTitle')}</b><p>{t(error)}</p></div>
            </div>
          )}
          <p className="small muted">{t('check.privacy')}</p>
          {last && <button className="btn btn-light btn-sm" onClick={() => setView('result')}>{t('check.backToResult')}</button>}
        </section>
      )}

      {view === 'analyzing' && (
        <section className="card analyzing-card" role="status" aria-live="polite">
          <span className="spinner" aria-hidden="true" />
          <h2 className="h3">{t('check.analyzing')}</h2>
          <ul className="an-steps">{STAGES.map((k, i) => <li key={k} className={i < stage ? 'done' : i === stage ? 'now' : ''}><Icon name={i < stage ? 'check' : 'clock'} size={16} />{t(k)}</li>)}</ul>
        </section>
      )}

      {view === 'result' && last && (
        <>
          <section className="result-hero">
            <ScoreRing score={last.analysis.score} size={150} label={t('check.cvScore')} />
            <div className="grow">
              {prev && (
                <p className={`delta ${last.analysis.score >= prev.analysis.score ? 'up' : 'down'}`}>
                  {prev.analysis.score}% → {last.analysis.score}% <b>{last.analysis.score - prev.analysis.score >= 0 ? '+' : ''}{last.analysis.score - prev.analysis.score}</b>
                </p>
              )}
              <h2 className="h3">{t('check.resultTitle')}</h2>
              <p className="muted small">{t('check.resultNote', { file: last.fileName })}</p>
              <div className="row gap-s wrap">
                <button className="btn btn-dark" onClick={() => setView('upload')}><Icon name="upload" size={18} />{t('check.reupload')}</button>
                <button className="btn btn-light" onClick={improveWithAi}><Icon name="sparkle" size={18} />{t('check.improveAi')}</button>
              </div>
            </div>
          </section>

          <Categories list={last.analysis.categories} />
          <Findings analysis={last.analysis} />

          <section className="card">
            <div className="row between gap-s wrap"><h3>{t('check.reqTitle')}</h3><ScoreRing score={ev.score} size={64} /></div>
            <p className="small muted">{ev.score == null ? t('score.naLong') : t('score.explain')}</p>
            <ReqList ev={ev} />
          </section>

          <section className="card">
            <h3>{t('check.recsTitle')}</h3>
            <ol className="rec-steps">
              {last.analysis.suggestions.slice(0, 5).map((s) => (
                <li key={s.id}><b>{t(s.reason)}</b>{s.find && <span className="was">{s.find}</span>}<span className="now">{s.replace}</span></li>
              ))}
              {last.analysis.suggestions.length === 0 && <li><b>{t('check.noCvFixes')}</b></li>}
            </ol>
            <h4>{t('check.docsTitle')}</h4>
            <ul className="doc-chips">{missingDocs.map((d) => <li key={d.key}>{docLabel(t, d)}</li>)}</ul>
          </section>

          <section className="decision card">
            <h3>{t('check.readyQ')}</h3>
            <p className="small muted">{t('check.readyText')}</p>
            <div className="row gap-s wrap">
              <button className="btn btn-light" onClick={() => setView('upload')}>{t('check.notYet')}</button>
              <button className="btn btn-dark" onClick={() => start(p.id)}>{hasApp ? t('prep.open') : t('check.startPrep')}</button>
            </div>
          </section>
          <p className="small muted">{t('check.history', { n: checks.length })}</p>
        </>
      )}
      {view === 'result' && !last && <Link to="#" onClick={() => setView('upload')}>{t('check.uploadTitle')}</Link>}
      {modal}
    </div>
  )
}
