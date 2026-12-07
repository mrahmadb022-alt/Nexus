import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, AlertCircle, CheckCircle2 } from 'lucide-react'
import { useLanguage } from '../../context/LanguageContext'
import { useData, MOCK_CLIENT_ID } from '../../context/DataContext'
import { formatDateLong, formatMonthYear, formatTime, toISODate } from '../../utils/date'
import { useAvailability } from '../../hooks/useAvailability'
import { hoursForDate } from '../../lib/availability'
import StepIndicator from '../../components/client/StepIndicator'
import { useSubmitGuard } from '../../hooks/useSubmitGuard'
import { addDaysIso, todayIso as todayInTz } from '../../lib/time'

const WEEKDAY_LETTERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
// How far ahead to look for the first day with a free slot before falling back to today.
const FIRST_DATE_SEARCH_DAYS = 60

export default function DateTimeSelection() {
  const { t, lang, isRtl } = useLanguage()
  const navigate = useNavigate()
  const { draft, setDraftDateTime, perDayHours, waitlist, joinWaitlist, businessSettings, getStaffById, staffList } = useData()
  const hasStaff = staffList.length > 0
  const availableSlots = useAvailability()
  const chosenStaff = draft.staffId ? getStaffById(draft.staffId) : null
  const [joiningWaitlist, guardJoinWaitlist] = useSubmitGuard()

  useEffect(() => {
    if (!draft.serviceId) navigate('/services', { replace: true })
  }, [draft.serviceId])

  // Local-midnight Date of *Jerusalem's* today, so the calendar grid's past/today split
  // follows the business clock even on a device set to another timezone.
  const today = useMemo(() => new Date(todayInTz() + 'T00:00:00'), [])

  // Per-staff, duration-aware availability: the chosen professional's own calendar, or the
  // union over everyone for "any available" (see lib/availability.js).
  const slotsFor = (isoDate) => availableSlots({ date: isoDate, serviceId: draft.serviceId, staffId: draft.staffId ?? null })

  // Start on the first day with a free slot. Today may be a closed day or already past its last
  // slot, and starting there showed "Fully booked" for a day that is simply closed.
  const firstBookableDate = () => {
    const start = todayInTz()
    for (let i = 0; i < FIRST_DATE_SEARCH_DAYS; i++) {
      const iso = addDaysIso(start, i)
      if (slotsFor(iso).length > 0) return iso
    }
    return start
  }
  const [selectedDate, setSelectedDate] = useState(() => draft.date || firstBookableDate())
  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date(selectedDate + 'T00:00:00')
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [selectedTime, setSelectedTime] = useState(draft.time || null)
  const availableSlotsToday = slotsFor(selectedDate)

  const daysInMonth = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0).getDate()
  const firstWeekday = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1).getDay()

  const dayCells = []
  for (let i = 0; i < firstWeekday; i++) dayCells.push(null)
  for (let d = 1; d <= daysInMonth; d++) dayCells.push(d)

  const cellStatus = (day) => {
    const cellDate = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), day)
    cellDate.setHours(0, 0, 0, 0)
    const iso = toISODate(cellDate)
    if (cellDate < today) return 'past'
    if (!hoursForDate(perDayHours, iso)) return 'closed'
    if (slotsFor(iso).length === 0) return 'full'
    return 'available'
  }

  const handleSelectDay = (day) => {
    const cellDate = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), day)
    const iso = toISODate(cellDate)
    setSelectedDate(iso)
    setSelectedTime(null)
  }

  const canContinue = Boolean(selectedDate && selectedTime)

  const handleContinue = () => {
    setDraftDateTime(selectedDate, selectedTime)
    navigate('/confirm')
  }

  const alreadyOnWaitlist = waitlist.some((w) => w.clientId === MOCK_CLIENT_ID && w.date === selectedDate)

  const handleJoinWaitlist = guardJoinWaitlist(() => {
    if (alreadyOnWaitlist) return
    joinWaitlist(selectedDate)
  })

  const PrevIcon = isRtl ? ChevronRight : ChevronLeft
  const NextIcon = isRtl ? ChevronLeft : ChevronRight

  return (
    <div className="bg-background text-on-background min-h-screen flex flex-col">
      <header className="bg-surface flex justify-between items-center px-margin-mobile h-16 w-full max-w-container-max mx-auto sticky top-0 z-30">
        <button
          onClick={() => navigate(hasStaff ? '/professional' : '/services')}
          aria-label={t('Back')}
          className="text-primary hover:bg-surface-container transition-colors p-2 -ms-2 rounded-full active:scale-95"
        >
          <ArrowLeft size={22} className={isRtl ? 'rtl-mirror' : ''} />
        </button>
        <h1
          className="font-sans text-display-lg-mobile font-bold text-primary flex-1 min-w-0 truncate text-center"
          title={businessSettings.name || t('Nexus Booking')}
        >
          {businessSettings.name || t('Nexus Booking')}
        </h1>
        <div className="w-10 shrink-0" />
      </header>

      <main className="flex-grow w-full max-w-container-max mx-auto px-margin-mobile py-8 space-y-10 pb-40">
        <StepIndicator step={3} />

        <section className="max-w-2xl mx-auto w-full">
          <h2 className="font-sans md:font-sans text-display-lg-mobile md:text-display-lg text-primary mb-2">
            {t('Select Date & Time')}
          </h2>
          <p className="font-sans text-body-lg text-on-surface-variant mb-8">
            {t("Choose when you'd like your appointment.")}{' '}
            {hasStaff && (
              <span className="block text-body-sm mt-1">
                {chosenStaff ? t('staff.availabilityFor').replace('{name}', chosenStaff.name) : t('staff.availabilityAny')}
              </span>
            )}
          </p>

          <div className="bg-surface shadow-card-client rounded-2xl p-6 mb-8 border border-surface-variant">
            <div className="flex items-center justify-between mb-6">
              <button
                aria-label={t('Previous Week')}
                onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))}
                className="p-2 hover:bg-surface-container rounded-full transition-colors text-primary"
              >
                <PrevIcon size={20} />
              </button>
              <h3 className="font-sans text-headline-md text-primary">{formatMonthYear(viewMonth, lang)}</h3>
              <button
                aria-label={t('Next Week')}
                onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))}
                className="p-2 hover:bg-surface-container rounded-full transition-colors text-primary"
              >
                <NextIcon size={20} />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-2 mb-4">
              {WEEKDAY_LETTERS.map((w) => (
                <div key={w} className="text-center font-mono text-label-caps text-on-surface-variant">
                  {t(w)}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-y-4 gap-x-2">
              {dayCells.map((day, i) => {
                if (!day) return <div key={`empty-${i}`} className="h-10" />
                const cellDate = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), day)
                const iso = toISODate(cellDate)
                const status = cellStatus(day)
                const isSelected = iso === selectedDate
                if (status === 'past' || status === 'closed') {
                  return (
                    <button
                      key={day}
                      disabled
                      className="h-10 flex items-center justify-center font-sans text-body-lg text-on-surface-variant opacity-30 cursor-not-allowed"
                    >
                      {day}
                    </button>
                  )
                }
                return (
                  <button
                    key={day}
                    onClick={() => handleSelectDay(day)}
                    className={`h-10 flex items-center justify-center font-sans text-body-lg rounded transition-colors relative group ${
                      isSelected
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'text-on-background hover:bg-surface-container'
                    }`}
                  >
                    {day}
                    {!isSelected && (
                      <span
                        className={`absolute bottom-1 w-1 h-1 rounded-full ${
                          status === 'full' ? 'bg-error' : 'bg-primary opacity-50 group-hover:opacity-100'
                        }`}
                      />
                    )}
                  </button>
                )
              })}
            </div>

            <div className="mt-6 flex items-center justify-center gap-6 border-t border-surface-variant pt-4">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-primary rounded-full" />
                <span className="font-mono text-label-caps text-on-surface-variant">{t('Available')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-error rounded-full" />
                <span className="font-mono text-label-caps text-on-surface-variant">{t('Waitlist')}</span>
              </div>
            </div>
          </div>

          {availableSlotsToday.length > 0 ? (
            <div className="mb-8">
              <h3 className="font-sans text-headline-md text-primary mb-4">
                {t('Available on')} {formatDateLong(selectedDate, lang)}
              </h3>
              <div className="flex overflow-x-auto gap-3 pb-4 hide-scrollbar snap-x">
                {availableSlotsToday.map((slot) => {
                  const active = slot === selectedTime
                  return (
                    <button
                      key={slot}
                      onClick={() => setSelectedTime(slot)}
                      className={`snap-start shrink-0 px-6 py-3 rounded-lg border transition-all font-mono text-data-tabular bg-surface ${
                        active
                          ? 'border-2 border-primary bg-primary/5 text-primary shadow-sm font-semibold'
                          : 'border-outline-variant text-on-surface-variant hover:border-primary hover:text-primary'
                      }`}
                    >
                      {formatTime(slot, lang)}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : alreadyOnWaitlist ? (
            <div className="mb-8 p-6 bg-success-container/40 rounded-2xl border border-success-container flex items-start gap-4">
              <CheckCircle2 className="text-on-success-container shrink-0" size={22} />
              <div>
                <h4 className="font-sans text-headline-md text-on-background mb-1">{t('waitlist.joinedTitle')}</h4>
                <p className="font-sans text-body-sm text-on-surface-variant">
                  {t('waitlist.joinedBody').replace('{date}', formatDateLong(selectedDate, lang))}
                </p>
              </div>
            </div>
          ) : (
            <div className="mb-8 p-6 bg-error-container/30 rounded-2xl border border-error-container">
              <div className="flex items-start gap-4">
                <AlertCircle className="text-error shrink-0" size={22} />
                <div>
                  <h4 className="font-sans text-headline-md text-on-background mb-1">{t('Fully Booked')}</h4>
                  <p className="font-sans text-body-sm text-on-surface-variant mb-4">{t('dt.fullyBookedBody')}</p>
                  <button
                    onClick={handleJoinWaitlist}
                    disabled={joiningWaitlist}
                    className="bg-surface text-error border border-error px-4 py-2 rounded-full font-mono text-label-caps hover:bg-error-container transition-colors disabled:opacity-60 disabled:pointer-events-none"
                  >
                    {t('Join Waitlist')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      {canContinue && (
        <div className="fixed bottom-20 md:bottom-0 start-0 w-full bg-surface-container-lowest border-t border-surface-variant px-margin-mobile py-4 z-30 shadow-[0px_-4px_20px_rgba(0,0,0,0.04)]">
          <div className="max-w-2xl mx-auto flex gap-4">
            <button
              onClick={handleContinue}
              className="flex-1 py-4 bg-primary text-on-primary rounded-full font-sans text-headline-md hover:bg-primary-container transition-colors shadow-sm active:scale-[0.98] flex items-center justify-center gap-2"
            >
              {t('Continue')}
              <ArrowRight size={18} className={isRtl ? 'rtl-mirror' : ''} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
