import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { BackButton, Dropzone, Modal, Progress, ScoreRing } from '../components/ui.jsx'
import { programById } from '../data/programs.js'
import { useI18n } from '../i18n/index.js'
import { analyzeDocument, applySuggestion } from '../lib/analyze.js'
import { DRAFT_LANGS, QUESTIONS, generateDraft } from '../lib/drafts.js'
import { downloadDoc, download, extractText, validateFile } from '../lib/files.js'
import { useStore, useToast, useUser } from '../store.jsx'
import { AI_TYPES } from './Coach.jsx'
import { Categories, Findings } from './CvCheck.jsx'
import { docLabel } from './ProgramDetails.jsx'
import NotFound from './NotFound.jsx'

export const DOC_LANGS = ['en', 'ru', 'uz', 'de', 'fr', 'ko', 'ja', 'tr', 'hu']
const wordCount = (s) => (s.match(/[\p{L}\d]+/gu) || []).length

// Язык документа: рекомендация по официальным требованиям + причина; выбор хранится для каждого документа отдельно
function LangPicker({ program, value, onChange }) {
  const { t, L } = useI18n()
  const rec = program.docLanguage?.langs || []
  return (
    <div className="lang-pick">
      <label className="label" htmlFor="doc-lang">{t('dl.title')}</label>
      <select id="doc-lang" className="input" value={value || ''} onChange={(e) => onChange(e.target.value)}>
        <option value="" disabled>{t('dl.choose')}</option>
        {DOC_LANGS.map((l) => <option key={l} value={l}>{t(`dl.${l}`)}{rec.includes(l) ? ` · ${t('dl.recommendedShort')}` : ''}</option>)}
      </select>
      {program.docLanguage ? (
        <p className="tip"><Icon name="sparkle" size={16} /><span>{t('dl.recommended', { list: rec.map((l) => t(`dl.${l}`)).join(' / ') })} {L(program.docLanguage.note)}</span></p>
      ) : (
        <p className="tip tip-warn"><Icon name="help" size={16} /><span>{t('dl.notVerified')}</span></p>
      )}
      {value && rec.length > 0 && !rec.includes(value) && <p className="small warn-text">{t('dl.differs')}</p>}
    </div>
  )
}

// Список предложений AI: принять / отклонить / изменить
function SuggestionList({ list, setList }) {
  const { t } = useI18n()
  const [editing, setEditing] = useState(null)
  const set = (id, patch) => setList(list.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  if (!list.length) return <p className="muted small">{t('editor.noSuggestions')}</p>
  return (
    <ol className="sug-list">
      {list.map((s) => (
        <li key={s.id} className={`sug sug-${s.state}`}>
          <p className="sug-reason"><b>{t(s.reason)}</b> <span className="sug-state">{t(`sug.${s.state}`)}</span></p>
          {s.find && <p className="was">{s.find}</p>}
          {editing === s.id ? (
            <textarea className="input" rows={3} value={s.replace} onChange={(e) => set(s.id, { replace: e.target.value })} aria-label={t('sug.edit')} />
          ) : <p className="now">{s.replace}</p>}
          <div className="row gap-s wrap">
            <button className="btn btn-dark btn-sm" onClick={() => { set(s.id, { state: 'accepted' }); setEditing(null) }}><Icon name="check" size={16} />{t('sug.accept')}</button>
            <button className="btn btn-light btn-sm" onClick={() => { set(s.id, { state: 'rejected' }); setEditing(null) }}><Icon name="close" size={16} />{t('sug.reject')}</button>
            <button className="btn btn-ghost-plain btn-sm" onClick={() => setEditing(editing === s.id ? null : s.id)}><Icon name="edit" size={16} />{editing === s.id ? t('sug.doneEdit') : t('sug.edit')}</button>
          </div>
        </li>
      ))}
    </ol>
  )
}

// Ключ сбрасывает состояние при переходе к другому документу
export default function DocWorkspacePage() {
  const { appId, docKey } = useParams()
  return <DocWorkspace key={`${appId}/${docKey}`} />
}

function DocWorkspace() {
  const { appId, docKey } = useParams()
  const { t, fmtDate } = useI18n()
  const { state, dispatch } = useStore()
  const u = useUser()
  const nav = useNavigate()
  const toast = useToast()
  const app = u.apps[appId]
  const p = app && programById(app.programId)
  const d = p?.documents.find((x) => x.key === docKey)
  const doc = app?.docs[docKey] || { versions: [] }
  const current = doc.versions.find((v) => v.id === doc.current) || doc.versions[doc.versions.length - 1]

  const [mode, setMode] = useState(doc.versions.length ? 'editor' : 'start')
  const recLang = p?.docLanguage?.langs?.[0] || ''
  const lang = doc.language || ''
  const setLang = (l) => dispatch({ type: 'doc/patch', appId, docKey, patch: { language: l } })

  // ---- Upload & Improve
  const [up, setUp] = useState({ stage: 'drop', error: '', text: '', file: '', analysis: null })
  const [sugs, setSugs] = useState([])
  // ---- Create with AI
  const [cStage, setCStage] = useState('explain')
  const [qi, setQi] = useState(0)
  const [answers, setAnswers] = useState(doc.answers || {})
  const [qErr, setQErr] = useState('')
  // ---- Editor
  const [text, setText] = useState(current?.text || '')
  const [past, setPast] = useState([])
  const lastPush = useRef(0)
  const [aiOpen, setAiOpen] = useState(false)
  const [aiRun, setAiRun] = useState(null)
  const [aiSugs, setAiSugs] = useState([])
  const [verOpen, setVerOpen] = useState(false)
  const [leave, setLeave] = useState(false)

  useEffect(() => { if (current) setText(current.text) }, [current?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!lang && recLang && app) setLang(recLang)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const preview = useMemo(() => sugs.filter((s) => s.state === 'accepted').reduce((acc, s) => applySuggestion(acc, s), up.text), [sugs, up.text])

  if (!app || !d || !AI_TYPES.includes(d.type)) return <NotFound />
  const title = docLabel(t, d)
  const dirty = current ? text !== current.text : text.trim().length > 0
  const backTo = `/applications/${appId}?stage=documents`

  const saveVersion = (txt, note, status) => dispatch({ type: 'doc/version', appId, docKey, text: txt, note, status })

  // ---------- Upload & Improve
  const onFile = async (file) => {
    const err = validateFile(file)
    if (err) { setUp((s) => ({ ...s, error: err })); return }
    setUp({ stage: 'analyzing', error: '', text: '', file: file.name, analysis: null })
    try {
      const [txt] = await Promise.all([extractText(file), new Promise((r) => setTimeout(r, 1600))])
      const analysis = analyzeDocument(txt, d.type, p, u.profile)
      setSugs(analysis.suggestions.map((s) => ({ ...s })))
      setUp({ stage: 'review', error: '', text: txt, file: file.name, analysis })
    } catch (e) {
      setUp({ stage: 'drop', error: e.message?.startsWith('file.') ? e.message : 'file.read', text: '', file: '', analysis: null })
    }
  }
  const saveImproved = () => {
    saveVersion(up.text, 'original', 'draft')
    const accepted = sugs.filter((s) => s.state === 'accepted').length
    if (accepted) saveVersion(preview, 'improved', 'draft')
    dispatch({ type: 'doc/patch', appId, docKey, patch: { fileName: up.file, lastScore: up.analysis.score } })
    toast(accepted ? t('upload.savedImproved', { n: accepted }) : t('upload.savedOriginal'))
    setPast([])
    setMode('editor')
  }

  // ---------- Create with AI
  const qs = QUESTIONS[d.type] || []
  const q = qs[qi]
  const genLang = DRAFT_LANGS.includes(lang) ? lang : 'en'
  const nextQ = (skip = false) => {
    const val = (answers[q.id] || '').trim()
    if (!skip && q.required && !val) { setQErr(t('create.required')); return }
    setQErr('')
    dispatch({ type: 'doc/patch', appId, docKey, patch: { answers } })
    if (qi < qs.length - 1) setQi(qi + 1)
    else {
      setCStage('generating')
      setTimeout(() => {
        const draft = generateDraft(d.type, answers, u.profile, p, genLang, state.session?.contact)
        saveVersion(draft, 'aiDraft', 'draft')
        toast(t('create.done'))
        setPast([])
        setMode('editor')
        setCStage('explain')
        setQi(0)
      }, 1300)
    }
  }

  // ---------- Editor
  const edit = (val) => {
    const nowMs = Date.now()
    if (nowMs - lastPush.current > 1200) { setPast((h) => [...h.slice(-49), text]); lastPush.current = nowMs }
    setText(val)
  }
  const replaceText = (val) => { setPast((h) => [...h.slice(-49), text]); setText(val) }
  const undo = () => {
    if (!past.length) return
    setText(past[past.length - 1])
    setPast((h) => h.slice(0, -1))
  }
  const save = () => {
    if (!text.trim()) { toast(t('editor.empty'), 'error'); return }
    saveVersion(text, 'manual', doc.status === 'ready' ? 'ready' : 'draft')
    toast(t('editor.saved'))
  }
  const runAi = () => {
    const analysis = analyzeDocument(text, d.type, p, u.profile)
    setAiRun(analysis)
    setAiSugs(analysis.suggestions.map((s) => ({ ...s })))
    setAiOpen(true)
  }
  const applyAi = () => {
    const accepted = aiSugs.filter((s) => s.state === 'accepted')
    if (accepted.length) {
      replaceText(accepted.reduce((acc, s) => applySuggestion(acc, s), text))
      toast(t('editor.applied', { n: accepted.length }))
    }
    setAiOpen(false)
  }
  const markReady = () => {
    if (!text.trim()) { toast(t('editor.empty'), 'error'); return }
    if (dirty) saveVersion(text, 'manual', 'ready')
    dispatch({ type: 'doc/patch', appId, docKey, patch: { status: 'ready' } })
    toast(t('editor.readyToast', { doc: title }))
    nav(backTo)
  }
  const fileBase = `${title} - ${p.title}`.replace(/[^\p{L}\d .\-_]/gu, '').replace(/\s+/g, ' ').trim()

  return (
    <div className="container screen doc-ws">
      <div className="check-head">
        <BackButton to={backTo} />
        <div className="grow">
          <p className="small muted">{p.title}</p>
          <h1 className="h2">{title}</h1>
        </div>
        <span className={`status-pill st-${doc.status || 'todo'}`}>{t(`docStatus.${doc.status || 'todo'}`)}</span>
      </div>

      {mode === 'start' && (
        <div className="ws-start">
          <section className="card"><LangPicker program={p} value={lang} onChange={setLang} /></section>
          <div className="method-grid">
            <button className="method" disabled={!lang} onClick={() => setMode('upload')}>
              <span className="method-ico"><Icon name="upload" size={26} /></span>
              <b>{t('docs.uploadImprove')}</b>
              <span className="small muted">{t('ws.uploadText')}</span>
            </button>
            <button className="method method-dark" disabled={!lang} onClick={() => setMode('create')}>
              <span className="method-ico"><Icon name="sparkle" size={26} /></span>
              <b>{t('docs.createAi')}</b>
              <span className="small">{t('ws.createText')}</span>
            </button>
          </div>
          {!lang && <p className="small muted center-text">{t('dl.chooseFirst')}</p>}
        </div>
      )}

      {mode === 'upload' && (
        <section className="card">
          <div className="row between gap-s wrap">
            <h2 className="h3">{t('docs.uploadImprove')}</h2>
            <button className="btn btn-ghost-plain btn-sm" onClick={() => setMode(doc.versions.length ? 'editor' : 'start')}>{t('common.cancel')}</button>
          </div>
          {up.stage === 'drop' && (
            <>
              <p className="muted small">{t('upload.text', { doc: title })}</p>
              <Dropzone id="doc-file" onFile={onFile} />
              {up.error && (
                <div className="alert alert-error format-error" role="alert">
                  <Icon name="alert" size={20} /><div><b>{t('file.errorTitle')}</b><p>{t(up.error)}</p></div>
                </div>
              )}
            </>
          )}
          {up.stage === 'analyzing' && (
            <div className="analyzing-card" role="status"><span className="spinner" aria-hidden="true" /><p>{t('upload.analyzing', { file: up.file })}</p></div>
          )}
          {up.stage === 'review' && up.analysis && (
            <>
              <div className="result-hero">
                <ScoreRing score={up.analysis.score} size={120} label={t('upload.docScore')} />
                <div className="grow">
                  <p className="small muted">{up.file} · {t('editor.words', { n: wordCount(up.text) })}</p>
                  <p className="small">{t('upload.originalKept')}</p>
                </div>
              </div>
              <Categories list={up.analysis.categories} />
              <Findings analysis={up.analysis} />
              <div className="row between gap-s wrap">
                <h3>{t('upload.suggestions')}</h3>
                {sugs.length > 0 && <button className="btn btn-light btn-sm" onClick={() => setSugs(sugs.map((s) => ({ ...s, state: 'accepted' })))}>{t('sug.acceptAll')}</button>}
              </div>
              <SuggestionList list={sugs} setList={setSugs} />
              <details className="preview-box">
                <summary>{t('upload.preview')}</summary>
                <pre className="doc-preview">{preview}</pre>
              </details>
              <div className="row gap-s wrap">
                <button className="btn btn-light" onClick={() => setUp({ stage: 'drop', error: '', text: '', file: '', analysis: null })}>{t('upload.another')}</button>
                <button className="btn btn-dark" onClick={saveImproved}>{t('upload.save')}</button>
              </div>
            </>
          )}
        </section>
      )}

      {mode === 'create' && (
        <section className="card create-card">
          <div className="row between gap-s wrap">
            <h2 className="h3">{t('docs.createAi')}</h2>
            <button className="btn btn-ghost-plain btn-sm" onClick={() => setMode(doc.versions.length ? 'editor' : 'start')}>{t('common.cancel')}</button>
          </div>
          {cStage === 'explain' && (
            <>
              <p className="muted">{t('create.explainIntro', { doc: title, program: p.title })}</p>
              <ul className="check-ul">
                {[1, 2, 3, 4].map((n) => <li key={n}><Icon name="check" size={16} />{t(`create.need.${d.type}.${n}`)}</li>)}
              </ul>
              <p className="tip"><Icon name="lock" size={16} /><span>{t('create.noInvent')}</span></p>
              {!DRAFT_LANGS.includes(lang) && <p className="tip tip-warn"><Icon name="globe" size={16} /><span>{t('create.langNotice', { lang: t(`dl.${lang}`) })}</span></p>}
              <button className="btn btn-dark" onClick={() => setCStage('interview')}>{t('create.startInterview', { n: qs.length })}</button>
            </>
          )}
          {cStage === 'interview' && q && (
            <>
              <p className="small muted">{t('create.qOf', { n: qi + 1, total: qs.length })}</p>
              <Progress value={Math.round(((qi + 1) / qs.length) * 100)} label={t('create.progress')} />
              <label className="label q-label" htmlFor={`q-${q.id}`}>{t(`q.${d.type}.${q.id}`)}{q.required ? ' *' : ` (${t('create.optional')})`}</label>
              <p className="small muted">{t(`q.${d.type}.${q.id}.hint`)}</p>
              <textarea id={`q-${q.id}`} className="input" rows={6} value={answers[q.id] || ''} autoFocus
                onChange={(e) => { setAnswers({ ...answers, [q.id]: e.target.value }); setQErr('') }} />
              {qErr && <p className="field-error" role="alert">{qErr}</p>}
              <div className="row gap-s wrap">
                {qi > 0 && <button className="btn btn-light" onClick={() => { setQErr(''); setQi(qi - 1) }}><Icon name="back" size={16} />{t('common.back')}</button>}
                {!q.required && <button className="btn btn-ghost-plain" onClick={() => nextQ(true)}>{t('create.skip')}</button>}
                <button className="btn btn-dark" onClick={() => nextQ(false)}>{qi < qs.length - 1 ? t('common.next') : t('create.generate')}</button>
              </div>
            </>
          )}
          {cStage === 'generating' && (
            <div className="analyzing-card" role="status"><span className="spinner" aria-hidden="true" /><p>{t('create.generating')}</p></div>
          )}
        </section>
      )}

      {mode === 'editor' && (
        <div className="editor-grid">
          <section className="card editor-card">
            <div className="editor-bar" role="toolbar" aria-label={t('editor.toolbar')}>
              <button className="btn btn-light btn-sm" onClick={undo} disabled={!past.length}><Icon name="undo" size={16} />{t('editor.undo')}</button>
              <button className="btn btn-light btn-sm" onClick={runAi}><Icon name="sparkle" size={16} />{t('editor.ai')}</button>
              <button className="btn btn-light btn-sm" onClick={() => setVerOpen(true)}><Icon name="history" size={16} />{t('editor.versionsN', { n: doc.versions.length })}</button>
              <button className="btn btn-light btn-sm" onClick={() => download(`${fileBase}.txt`, text)}><Icon name="download" size={16} />.txt</button>
              <button className="btn btn-light btn-sm" onClick={() => downloadDoc(`${fileBase}.doc`, title, text)}><Icon name="download" size={16} />.doc</button>
            </div>
            <label className="sr-only" htmlFor="doc-text">{title}</label>
            <textarea id="doc-text" className="editor" value={text} onChange={(e) => edit(e.target.value)} spellCheck />
            <div className="row between gap-s wrap editor-foot">
              <small className="muted">{t('editor.words', { n: wordCount(text) })} · {dirty ? t('editor.unsaved') : t('editor.savedAt', { date: current ? fmtDate(current.at) : '' })}</small>
              <div className="row gap-s wrap">
                <button className="btn btn-light" onClick={save} disabled={!dirty}>{t('editor.save')}</button>
                {doc.status === 'ready'
                  ? <button className="btn btn-light" onClick={() => dispatch({ type: 'doc/patch', appId, docKey, patch: { status: 'draft' } })}>{t('editor.backToDraft')}</button>
                  : <button className="btn btn-dark" onClick={markReady}>{t('editor.markReady')}</button>}
              </div>
            </div>
          </section>
          <aside className="editor-side">
            <section className="card"><LangPicker program={p} value={lang} onChange={setLang} /></section>
            <section className="card">
              <h3>{t('ws.more')}</h3>
              <div className="stack-s">
                <button className="btn btn-light btn-block" onClick={() => (dirty ? setLeave('upload') : setMode('upload'))}><Icon name="upload" size={16} />{t('docs.uploadImprove')}</button>
                <button className="btn btn-light btn-block" onClick={() => (dirty ? setLeave('create') : setMode('create'))}><Icon name="sparkle" size={16} />{t('docs.createAi')}</button>
                <Link to={backTo} className="btn btn-ghost-plain btn-block">{t('ws.backToCoach')}</Link>
              </div>
              <p className="tiny muted">{t('ws.linked', { program: p.title })}</p>
            </section>
          </aside>
        </div>
      )}

      <Modal open={aiOpen} title={t('editor.aiTitle')} onClose={() => setAiOpen(false)}
        actions={<>
          <button className="btn btn-light" onClick={() => setAiOpen(false)}>{t('common.close')}</button>
          <button className="btn btn-dark" onClick={applyAi}>{t('editor.applyAccepted')}</button>
        </>}>
        {aiRun && (
          <>
            <div className="row gap-s"><ScoreRing score={aiRun.score} size={64} /><p className="small muted">{t('editor.aiNote')}</p></div>
            <SuggestionList list={aiSugs} setList={setAiSugs} />
            {aiRun.improvements.length > 0 && (
              <>
                <h4>{t('an.improvements')}</h4>
                <ul className="weak-list">{aiRun.improvements.map((s, i) => <li key={i}>{t(s.key, { ...s.vars, list: (s.vars?.list || []).map((x) => t(`an.sec.${x}`)).join(', ') })}</li>)}</ul>
              </>
            )}
          </>
        )}
      </Modal>

      <Modal open={verOpen} title={t('editor.history')} onClose={() => setVerOpen(false)}
        actions={<button className="btn btn-light" onClick={() => setVerOpen(false)}>{t('common.close')}</button>}>
        <ul className="versions">
          {[...doc.versions].reverse().map((v, i) => (
            <li key={v.id} className={v.id === current?.id ? 'current' : ''}>
              <span className="grow">
                <b>{t('editor.version', { n: doc.versions.length - i })} · {t(`ver.${v.note}`)}</b>
                <small>{fmtDate(v.at, true)} · {t('editor.words', { n: wordCount(v.text) })}</small>
              </span>
              {v.id === current?.id ? <span className="small muted">{t('editor.current')}</span> : (
                <button className="btn btn-light btn-sm" onClick={() => {
                  replaceText(v.text)
                  dispatch({ type: 'doc/patch', appId, docKey, patch: { current: v.id } })
                  setVerOpen(false)
                  toast(t('editor.restored', { n: doc.versions.length - i }))
                }}>{t('editor.restore')}</button>
              )}
            </li>
          ))}
        </ul>
      </Modal>

      <Modal open={Boolean(leave)} title={t('editor.unsavedTitle')} onClose={() => setLeave(false)}
        actions={<>
          <button className="btn btn-light" onClick={() => { setMode(leave); setLeave(false) }}>{t('editor.discard')}</button>
          <button className="btn btn-dark" onClick={() => { save(); setMode(leave); setLeave(false) }}>{t('editor.saveAndGo')}</button>
        </>}>
        <p>{t('editor.unsavedText')}</p>
      </Modal>
    </div>
  )
}
