import { Fragment } from 'react'
import { Check } from 'lucide-react'
import { useLanguage } from '../../context/LanguageContext'
import { useData } from '../../context/DataContext'
import SampleDataLabel from './SampleDataLabel'

const STEPS = [
  { n: 1, key: 'SERVICE' },
  { n: 2, key: 'STAFF' },
  { n: 3, key: 'TIME' },
  { n: 4, key: 'CONFIRM' },
]

// `step` is the step's own number above (3 = TIME), whether or not the staff step is shown: with no
// staff to choose, that step is left out and the rest are numbered 1-3.
export default function StepIndicator({ step }) {
  const { t } = useLanguage()
  const { staffList } = useData()
  const steps = STEPS.filter((s) => s.key !== 'STAFF' || staffList.length > 0).map((s, i) => ({ ...s, shown: i + 1 }))

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between max-w-md mx-auto w-full px-4 mb-2">
        {steps.map((s, i) => (
          <Fragment key={s.key}>
            <div className="flex flex-col items-center gap-1">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center font-sans text-body-sm shadow-sm transition-colors ${
                  s.n < step
                    ? 'bg-primary text-on-primary'
                    : s.n === step
                      ? 'bg-primary text-on-primary ring-4 ring-primary-container/20'
                      : 'bg-surface-container text-on-surface-variant'
                }`}
              >
                {s.n < step ? <Check size={16} /> : s.shown}
              </div>
              <span
                className={`font-mono text-label-caps ${
                  s.n <= step ? 'text-primary' : 'text-on-surface-variant'
                } ${s.n === step ? 'font-bold' : ''}`}
              >
                {t(s.key)}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div className={`h-px flex-1 mx-2 ${s.n < step ? 'bg-primary' : 'bg-outline-variant'}`} />
            )}
          </Fragment>
        ))}
      </div>
      <SampleDataLabel />
    </div>
  )
}
