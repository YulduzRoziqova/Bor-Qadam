// Локализация. Словари: ru.js, uz.js. Чтобы добавить английский — создайте en.js с теми же ключами
// и добавьте его в DICTS и LANGS. Язык интерфейса не влияет на язык создаваемых документов.
import { useCallback } from 'react'
import { formatDate } from '../lib/date.js'
import { useStore } from '../store.jsx'
import ru from './ru.js'
import uz from './uz.js'

const DICTS = { ru, uz }
export const LANGS = [['ru', 'RU'], ['uz', 'UZ']]

export function translate(lang, key, vars = {}) {
  const raw = DICTS[lang]?.[key] ?? ru[key] ?? key
  if (typeof raw === 'function') return raw(vars)
  return raw.replace(/\{(\w+)\}/g, (_, n) => (vars[n] ?? ''))
}

export function useI18n() {
  const { state, dispatch } = useStore()
  const lang = state.lang
  const t = useCallback((key, vars) => translate(lang, key, vars), [lang])
  const L = useCallback((obj) => (obj ? obj[lang] ?? obj.ru ?? '' : ''), [lang])
  const fmtDate = useCallback((iso, withTime = false) => formatDate(lang, iso, withTime), [lang])
  const setLang = (l) => dispatch({ type: 'lang', lang: l })
  return { t, L, lang, setLang, fmtDate }
}
