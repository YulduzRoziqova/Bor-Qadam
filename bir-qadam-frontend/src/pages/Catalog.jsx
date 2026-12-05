import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { Avatar, Empty, LangSwitch, ProgramCard } from '../components/ui.jsx'
import { PROGRAMS } from '../data/programs.js'
import { useI18n } from '../i18n/index.js'
import { evaluate, factsFor } from '../lib/score.js'
import { useStore, useUser } from '../store.jsx'

const TYPES = ['', 'exchange', 'bachelor', 'masters', 'internship', 'summer_school', 'scholarship', 'research']

// 2. Каталог: фильтры по типу, стране, уровню и финансированию
export default function Catalog() {
  const { t, L } = useI18n()
  const { state } = useStore()
  const u = useUser()
  const [params, setParams] = useSearchParams()
  const type = params.get('type') || ''
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [country, setCountry] = useState('')
  const [fundedOnly, setFundedOnly] = useState(false)
  const [sort, setSort] = useState('score')
  const canScore = Boolean(state.session && u?.profile?.completed)

  const scored = useMemo(() => PROGRAMS.map((p) => ({ p, score: canScore ? evaluate(p, u.profile, factsFor(u, p.id)).score : null })), [canScore, u])
  const countries = [...new Set(PROGRAMS.map((p) => L(p.country)))]
  const items = scored
    .filter(({ p }) => (!type || p.categories.includes(type) || p.type === type)
      && (!country || L(p.country) === country)
      && (!fundedOnly || (p.funding.verified && !/без оплаты|to'lovsiz/i.test(L(p.funding))))
      && (!q.trim() || [p.title, L(p.country), L(p.summary), L(p.provider)].join(' ').toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => (sort === 'deadline'
      ? (a.p.deadline.date || '9999') < (b.p.deadline.date || '9999') ? -1 : 1
      : (b.score ?? -1) - (a.score ?? -1)))

  const setType = (v) => {
    const n = new URLSearchParams(params)
    v ? n.set('type', v) : n.delete('type')
    setParams(n, { replace: true })
  }

  return (
    <div className="container screen">
      <div className="discover-head">
        <div>
          <p className="loc-row"><Icon name="pin" size={26} /><span className="loc-chip">{canScore ? t(`country.${u.profile.country}`) : t('catalog.region')}</span></p>
          <h1 className="discover-title">{t('catalog.title1')}<br />{t('catalog.title2')}</h1>
        </div>
        <div className="row gap-s head-actions">
          {state.session ? <Avatar /> : <Link to="/auth" className="btn btn-dark btn-sm">{t('welcome.login')}</Link>}
        </div>
      </div>

      <div className="search">
        <Icon name="search" size={24} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('catalog.search')} aria-label={t('catalog.search')} />
        <button className={`search-filter ${open || country || fundedOnly ? 'on' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-label={t('catalog.filters')}>
          <Icon name="sliders" size={24} />
        </button>
      </div>
      {open && (
        <div className="filter-panel">
          <label className="field"><span className="label">{t('catalog.country')}</span>
            <select value={country} onChange={(e) => setCountry(e.target.value)}>
              <option value="">{t('catalog.allCountries')}</option>
              {countries.map((c) => <option key={c}>{c}</option>)}
            </select></label>
          <label className="field"><span className="label">{t('catalog.sort')}</span>
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="score">{t('catalog.sortScore')}</option>
              <option value="deadline">{t('catalog.sortDeadline')}</option>
            </select></label>
          <label className="check"><input type="checkbox" checked={fundedOnly} onChange={(e) => setFundedOnly(e.target.checked)} />{t('catalog.funded')}</label>
          <button className="btn btn-light btn-sm" onClick={() => { setCountry(''); setFundedOnly(false); setSort('score') }}>{t('catalog.reset')}</button>
        </div>
      )}

      <div className="pills" role="group" aria-label={t('catalog.type')}>
        {TYPES.map((x) => (
          <button key={x || 'all'} className={`pill ${type === x ? 'active' : ''}`} aria-pressed={type === x} onClick={() => setType(x)}>
            {x ? t(`cat.${x}`) : t('cat.all')}
          </button>
        ))}
      </div>

      <h2 className="section-title">{type ? t(`cat.${type}`) : t('catalog.popular')} · {items.length}</h2>
      {!canScore && <p className="small muted hint-line"><Icon name="sparkle" size={16} />{t('catalog.loginForScore')}</p>}
      {items.length ? (
        <div className="pgrid">{items.map(({ p, score }) => <ProgramCard key={p.id} program={p} score={score} />)}</div>
      ) : (
        <Empty icon="search" text={t('catalog.empty')}>
          <button className="btn btn-light" onClick={() => { setQ(''); setCountry(''); setFundedOnly(false); setType('') }}>{t('catalog.reset')}</button>
        </Empty>
      )}
      {!state.session && <div className="catalog-lang"><LangSwitch /></div>}
    </div>
  )
}
