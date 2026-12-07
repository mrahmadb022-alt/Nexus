import { Info } from 'lucide-react'
import { useLanguage } from '../../context/LanguageContext'
import { useData } from '../../context/DataContext'
import { IS_DEMO } from '../../lib/demo'

// "Sample preview" on a business demo whose file marks services or hours as sample data
// (isSampleData in src/tenants/<slug>/*.json). Not shown in the public demo build, whose demo bar
// already says the data is sample data.
export default function SampleDataLabel({ className = '' }) {
  const { t } = useLanguage()
  const { tenant } = useData()
  if (IS_DEMO || !tenant?.sampleFields?.length) return null

  return (
    <p className={`flex justify-center ${className}`}>
      <span
        title={t('tenant.sampleHint')}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-primary/50 text-primary font-sans text-[12px] font-semibold"
      >
        <Info size={14} className="shrink-0" aria-hidden="true" />
        <span>{t('tenant.sampleLabel')}</span>
        <span className="sr-only">: {t('tenant.sampleHint')}</span>
      </span>
    </p>
  )
}
