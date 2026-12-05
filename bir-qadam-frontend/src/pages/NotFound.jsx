import { Link } from 'react-router-dom'
import { Empty } from '../components/ui.jsx'
import { useI18n } from '../i18n/index.js'

export default function NotFound() {
  const { t } = useI18n()
  return (
    <div className="container screen">
      <Empty icon="compass" text={t('notFound.text')}>
        <Link to="/programs" className="btn btn-dark">{t('notFound.catalog')}</Link>
      </Empty>
    </div>
  )
}
