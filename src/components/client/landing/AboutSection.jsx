import { useLanguage } from '../../../context/LanguageContext'
import { useData } from '../../../context/DataContext'

export default function AboutSection() {
  const { t } = useLanguage()
  const { businessSettings, tenant } = useData()
  // A business demo gets neutral booking text instead of the sample salon's description, so
  // nothing is claimed about the real business. The owner's own About text wins either way.
  const fallback = tenant ? t('tenant.about').replace('{name}', businessSettings.name) : t('about.defaultText')
  const text = businessSettings.about || fallback

  return (
    <section className="max-w-2xl mx-auto text-center px-margin-mobile">
      <h2 className="font-sans text-display-lg-mobile text-on-background mb-3">{t('About Us')}</h2>
      <p className="font-sans text-body-lg text-on-surface-variant leading-relaxed whitespace-pre-line">{text}</p>
    </section>
  )
}
