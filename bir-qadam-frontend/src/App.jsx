import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Nav } from './components/ui.jsx'
import { useI18n } from './i18n/index.js'
import { useStore, useUser } from './store.jsx'
import Welcome from './pages/Welcome.jsx'
import Auth from './pages/Auth.jsx'
import Onboarding from './pages/Onboarding.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Catalog from './pages/Catalog.jsx'
import ProgramDetails from './pages/ProgramDetails.jsx'
import CvCheck from './pages/CvCheck.jsx'
import Applications from './pages/Applications.jsx'
import Coach from './pages/Coach.jsx'
import DocWorkspace from './pages/DocWorkspace.jsx'
import AfterSubmit from './pages/AfterSubmit.jsx'
import Pricing from './pages/Pricing.jsx'
import Profile from './pages/Profile.jsx'
import NotFound from './pages/NotFound.jsx'

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

// Доступ: вход по коду → обязательный профиль → Dashboard и подготовка заявок
function Guard({ children, profile = true }) {
  const { state } = useStore()
  const u = useUser()
  const loc = useLocation()
  const next = encodeURIComponent(loc.pathname + loc.search)
  if (!state.session) return <Navigate to={`/auth?next=${next}`} replace />
  if (profile && !u?.profile?.completed) return <Navigate to={`/onboarding?next=${next}`} replace />
  return children
}

const FULLSCREEN = ['/', '/auth', '/onboarding']

export default function App() {
  const { pathname } = useLocation()
  const { t } = useI18n()
  const bare = FULLSCREEN.includes(pathname)
  return (
    <div className={`app ${bare ? 'is-bare' : 'has-nav'}`}>
      <ScrollTop />
      {/* HashRouter: обычная ссылка #main сменила бы маршрут, поэтому переводим фокус вручную */}
      <button className="skip" onClick={() => document.getElementById('main')?.focus()}>{t('common.skip')}</button>
      {!bare && <Nav />}
      <main id="main" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<Welcome />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/onboarding" element={<Guard profile={false}><Onboarding /></Guard>} />
          <Route path="/dashboard" element={<Guard><Dashboard /></Guard>} />
          <Route path="/programs" element={<Catalog />} />
          <Route path="/programs/:id" element={<ProgramDetails />} />
          <Route path="/check/:programId" element={<Guard><CvCheck /></Guard>} />
          <Route path="/applications" element={<Guard><Applications /></Guard>} />
          <Route path="/applications/:appId" element={<Guard><Coach /></Guard>} />
          <Route path="/applications/:appId/doc/:docKey" element={<Guard><DocWorkspace /></Guard>} />
          <Route path="/applications/:appId/after" element={<Guard><AfterSubmit /></Guard>} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/profile" element={<Guard><Profile /></Guard>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </div>
  )
}
