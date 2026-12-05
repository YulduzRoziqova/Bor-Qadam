// Состояние приложения: работает полностью в браузере и сохраняется в localStorage.
// Когда появится backend, действия ниже заменяются вызовами API — интерфейс компонентов не меняется.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react'

const KEY = 'bq.front.v1'
export const PLAN_CREDITS = { free: 1, premium: 10, pro: Infinity }

const emptyUser = () => ({
  profile: null,
  plan: 'free',
  credits: { subscription: 1, purchased: 0, periodEnd: periodEnd() },
  saved: [],
  checks: {}, // programId -> [{id, date, fileName, text, analysis}]
  apps: {}, // appId -> application
  spent: [], // requestId[] — защита от повторного списания
})

function periodEnd() {
  const d = new Date()
  d.setMonth(d.getMonth() + 1)
  return d.toISOString().slice(0, 10)
}

const initial = { lang: 'ru', accounts: {}, users: {}, session: null, otp: null }

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return initial
    const s = JSON.parse(raw)
    for (const u of Object.values(s.users || {})) {
      if (u.plan === 'pro') u.credits.subscription = Infinity
    }
    return { ...initial, ...s, otp: null }
  } catch {
    return initial
  }
}

function persist(state) {
  try {
    const copy = { ...state, otp: null, users: {} }
    for (const [id, u] of Object.entries(state.users)) {
      copy.users[id] = { ...u, credits: { ...u.credits, subscription: u.credits.subscription === Infinity ? 0 : u.credits.subscription } }
    }
    localStorage.setItem(KEY, JSON.stringify(copy))
  } catch {
    /* приватный режим — работаем без сохранения */
  }
}

export const appIdFor = (programId) => `app-${programId}`
const now = () => new Date().toISOString()
const uid = () => Math.random().toString(36).slice(2, 10)

function updateUser(state, fn) {
  const id = state.session?.userId
  if (!id) return state
  return { ...state, users: { ...state.users, [id]: fn(state.users[id]) } }
}

function updateApp(state, appId, fn) {
  return updateUser(state, (u) => (u.apps[appId] ? { ...u, apps: { ...u.apps, [appId]: fn(u.apps[appId]) } } : u))
}

function reducer(state, a) {
  switch (a.type) {
    case 'lang':
      return { ...state, lang: a.lang }
    case 'otp/send':
      return { ...state, otp: { mode: a.mode, method: a.method, contact: a.contact, code: a.code, sentAt: Date.now(), attempts: 0 } }
    case 'otp/fail':
      return { ...state, otp: state.otp && { ...state.otp, attempts: state.otp.attempts + 1 } }
    case 'otp/clear':
      return { ...state, otp: null }
    case 'auth/register': {
      const userId = uid()
      return {
        ...state,
        otp: null,
        accounts: { ...state.accounts, [a.contact]: { userId, method: a.method, contact: a.contact, createdAt: now() } },
        users: { ...state.users, [userId]: emptyUser() },
        session: { userId, contact: a.contact, method: a.method },
      }
    }
    case 'auth/login': {
      const acc = state.accounts[a.contact]
      return acc ? { ...state, otp: null, session: { userId: acc.userId, contact: acc.contact, method: acc.method } } : state
    }
    case 'auth/logout':
      return { ...state, session: null, otp: null }
    case 'profile/save':
      return updateUser(state, (u) => ({ ...u, profile: a.profile }))
    case 'plan/set':
      return updateUser(state, (u) => ({
        ...u, plan: a.plan,
        credits: { ...u.credits, subscription: PLAN_CREDITS[a.plan], periodEnd: periodEnd() },
      }))
    case 'credits/buy':
      return updateUser(state, (u) => ({ ...u, credits: { ...u.credits, purchased: u.credits.purchased + a.n } }))
    case 'saved/toggle':
      return updateUser(state, (u) => ({
        ...u, saved: u.saved.includes(a.programId) ? u.saved.filter((x) => x !== a.programId) : [...u.saved, a.programId],
      }))
    case 'check/add':
      return updateUser(state, (u) => ({
        ...u, checks: { ...u.checks, [a.programId]: [a.check, ...(u.checks[a.programId] || [])].slice(0, 10) },
      }))
    case 'app/start':
      return updateUser(state, (u) => {
        const appId = appIdFor(a.programId)
        // Повторное открытие той же заявки и дубли запроса не списывают кредит
        if (u.apps[appId] || u.spent.includes(a.requestId)) return u
        const c = { ...u.credits }
        if (c.subscription !== Infinity) {
          if (c.subscription > 0) c.subscription -= 1
          else if (c.purchased > 0) c.purchased -= 1
          else return u
        }
        const app = {
          id: appId, programId: a.programId, createdAt: now(), stage: 'requirements', status: 'preparing',
          docs: {}, chat: [], post: { step: 'submitted' }, history: [{ at: now(), event: 'started' }],
        }
        return { ...u, credits: c, spent: [...u.spent, a.requestId], apps: { ...u.apps, [appId]: app } }
      })
    case 'app/patch':
      return updateApp(state, a.appId, (app) => ({ ...app, ...a.patch }))
    case 'app/event':
      return updateApp(state, a.appId, (app) => ({ ...app, history: [...app.history, { at: now(), event: a.event }] }))
    case 'doc/patch':
      return updateApp(state, a.appId, (app) => ({
        ...app, docs: { ...app.docs, [a.docKey]: { ...(app.docs[a.docKey] || { versions: [] }), ...a.patch } },
      }))
    case 'doc/version':
      return updateApp(state, a.appId, (app) => {
        const doc = app.docs[a.docKey] || { versions: [] }
        const v = { id: uid(), at: now(), text: a.text, note: a.note }
        return { ...app, docs: { ...app.docs, [a.docKey]: { ...doc, versions: [...doc.versions, v], current: v.id, status: a.status || doc.status || 'draft' } } }
      })
    case 'chat/add':
      return updateApp(state, a.appId, (app) => ({ ...app, chat: [...app.chat, ...a.messages] }))
    case 'post/patch':
      return updateApp(state, a.appId, (app) => ({ ...app, post: { ...app.post, ...a.patch } }))
    case 'reset':
      return { ...initial, lang: state.lang }
    default:
      return state
  }
}

const Ctx = createContext(null)
const ToastCtx = createContext(null)

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, load)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    persist(state)
  }, [state])
  useEffect(() => {
    document.documentElement.lang = state.lang === 'uz' ? 'uz' : 'ru'
  }, [state.lang])
  const value = useMemo(() => ({ state, dispatch }), [state])

  const [toasts, setToasts] = useState([])
  const toast = useCallback((text, tone = 'ok') => {
    const id = uid()
    setToasts((t) => [...t.slice(-1), { id, text, tone }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600)
  }, [])

  return (
    <Ctx.Provider value={value}>
      <ToastCtx.Provider value={toast}>
        {children}
        <div className="toasts" role="status" aria-live="polite">
          {toasts.map((t) => <div key={t.id} className={`toast toast-${t.tone}`}>{t.text}</div>)}
        </div>
      </ToastCtx.Provider>
    </Ctx.Provider>
  )
}

export const useStore = () => useContext(Ctx)
export const useToast = () => useContext(ToastCtx)

export function useUser() {
  const { state } = useStore()
  return state.session ? state.users[state.session.userId] : null
}

export function totalCredits(u) {
  if (!u) return 0
  return u.credits.subscription === Infinity ? Infinity : u.credits.subscription + u.credits.purchased
}

export const newRequestId = uid
