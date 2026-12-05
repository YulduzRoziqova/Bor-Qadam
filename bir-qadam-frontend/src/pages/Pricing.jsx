import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { useStartPreparation } from '../components/StartPrep.jsx'
import { BackButton, Modal } from '../components/ui.jsx'
import { programById } from '../data/programs.js'
import { useI18n } from '../i18n/index.js'
import { appIdFor, totalCredits, useStore, useToast, useUser } from '../store.jsx'

const PLANS = [
  { id: 'free', credits: '1', features: [1, 2, 3, 4] },
  { id: 'premium', credits: '10', features: [1, 2, 3, 4, 5] },
  { id: 'pro', credits: '∞*', features: [1, 2, 3, 4, 5, 6, 7] },
]
const PACKS = [1, 5, 10]

// Тарифы Free / Premium / Pro и пакеты Application Credits. Оплата в демо не подключена.
export default function Pricing() {
  const { t, fmtDate } = useI18n()
  const { state, dispatch } = useStore()
  const u = useUser()
  const toast = useToast()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const { start, modal } = useStartPreparation()
  const [confirm, setConfirm] = useState(null) // {kind:'plan'|'pack', value}
  const from = params.get('from')
  const program = programById(params.get('program') || '')

  const ask = (kind, value) => {
    if (!state.session) { nav(`/auth?next=${encodeURIComponent('/pricing')}`); return }
    setConfirm({ kind, value })
  }
  const apply = () => {
    if (confirm.kind === 'plan') {
      dispatch({ type: 'plan/set', plan: confirm.value })
      toast(t('pricing.planOn', { plan: t(`plan.${confirm.value}`) }))
    } else {
      dispatch({ type: 'credits/buy', n: confirm.value })
      toast(t('pricing.packOn', { n: confirm.value }))
    }
    setConfirm(null)
  }
  const sub = u?.credits.subscription

  return (
    <div className="container screen">
      <div className="page-head">
        <div className="row gap-s">
          <BackButton />
          <div><h1 className="h1">{t('pricing.title')}</h1><p className="muted">{t('pricing.subtitle')}</p></div>
        </div>
      </div>

      {from === 'improve' && (
        <section className="banner">
          <Icon name="sparkle" size={22} />
          <div className="grow">
            <b>{t('pricing.improveTitle')}</b>
            <p className="small">{t('pricing.improveText')}</p>
          </div>
          {program && u && totalCredits(u) > 0 && (
            <button className="btn btn-dark btn-sm" onClick={() => start(program.id)}>
              {u.apps[appIdFor(program.id)] ? t('prep.open') : t('pricing.useCredit', { title: program.title })}
            </button>
          )}
        </section>
      )}
      {from === 'tracker' && (
        <section className="banner"><Icon name="crown" size={22} /><div className="grow"><b>{t('post.proTitle')}</b><p className="small">{t('pricing.trackerText')}</p></div></section>
      )}

      {u && (
        <section className="card credits-now">
          <h2 className="h3">{t('credits.title')}</h2>
          <ul className="credit-lines">
            <li><span>{t('credits.subscription')} · {t(`plan.${u.plan}`)}</span><b>{sub === Infinity ? t('credits.unlimited') : sub}</b></li>
            <li><span>{t('credits.purchased')}</span><b>{u.credits.purchased}</b></li>
          </ul>
          <p className="tiny muted">{t('credits.until', { date: fmtDate(u.credits.periodEnd) })} {t('credits.purchasedKeep')}</p>
        </section>
      )}

      <div className="plans">
        {PLANS.map((pl) => {
          const current = u?.plan === pl.id
          return (
            <article key={pl.id} className={`plan plan-card-${pl.id} ${current ? 'current' : ''}`}>
              <div className="row between">
                <h2 className="h3">{t(`plan.${pl.id}`)}</h2>
                {pl.id === 'pro' && <Icon name="crown" size={22} />}
              </div>
              <p className="plan-credits"><b>{pl.credits}</b> <span>{t('pricing.perPeriod')}</span></p>
              <p className="small muted">{t('pricing.priceTbd')}</p>
              <ul className="check-ul">
                {pl.features.map((f) => <li key={f}><Icon name="check" size={16} />{t(`pricing.f.${f}`)}</li>)}
              </ul>
              {current ? <span className="btn btn-light btn-block is-static">{t('pricing.current')}</span>
                : <button className={`btn btn-block ${pl.id === 'pro' ? 'btn-dark' : 'btn-light'}`} onClick={() => ask('plan', pl.id)}>{t('pricing.choose', { plan: t(`plan.${pl.id}`) })}</button>}
            </article>
          )
        })}
      </div>
      <p className="tiny muted">{t('pricing.fairUse')}</p>

      <section className="card">
        <h2 className="h3">{t('pricing.packsTitle')}</h2>
        <p className="small muted">{t('pricing.packsText')}</p>
        <div className="packs">
          {PACKS.map((n) => (
            <button key={n} className="pack" onClick={() => ask('pack', n)}>
              <b>+{n}</b><span>{t('pricing.packLabel', { n })}</span><small className="muted">{t('pricing.priceTbd')}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h2 className="h3">{t('pricing.rulesTitle')}</h2>
        <ul className="plain-ul">{[1, 2, 3, 4, 5].map((n) => <li key={n}>{t(`pricing.rule.${n}`)}</li>)}</ul>
        {!u && <Link to="/auth" className="btn btn-dark">{t('auth.login')}</Link>}
      </section>

      <Modal open={Boolean(confirm)} title={confirm?.kind === 'plan' ? t('pricing.confirmPlan', { plan: t(`plan.${confirm?.value}`) }) : t('pricing.confirmPack', { n: confirm?.value })}
        onClose={() => setConfirm(null)}
        actions={<>
          <button className="btn btn-light" onClick={() => setConfirm(null)}>{t('common.cancel')}</button>
          <button className="btn btn-dark" onClick={apply}>{t('pricing.demoConfirm')}</button>
        </>}>
        <p className="alert alert-info">{t('pricing.demoNote')}</p>
        {confirm?.kind === 'plan' && <p className="small muted">{t('pricing.planNote')}</p>}
      </Modal>
      {modal}
    </div>
  )
}
