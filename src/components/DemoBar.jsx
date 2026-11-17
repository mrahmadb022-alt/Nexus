import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { FlaskConical, RotateCcw } from 'lucide-react'
import { useLanguage } from '../context/LanguageContext'
import { useData } from '../context/DataContext'
import { NOTICE_EVENT, demoNotice, isFramed } from '../lib/demo'

// Messages to the embedding page carry only these fixed words, never any data.
const post = (type) => {
  try {
    window.parent.postMessage({ source: 'nexus-demo', type }, '*')
  } catch {
    // Not framed or blocked: nothing to tell.
  }
}

// An app modal is open when something other than #root is rendered straight into <body>
// (modals use createPortal(…, document.body)). Escape then belongs to that modal.
const appModalOpen = () =>
  Array.from(document.body.children).some((el) => el.id !== 'root' && el.tagName !== 'SCRIPT' && el.tagName !== 'NOSCRIPT')

/**
 * Public demo only (rendered when IS_DEMO): "Demo, sample data" label, Client/Owner switch,
 * "Reset demo", and short notices for things the demo deliberately doesn't do.
 */
export default function DemoBar() {
  const { t } = useLanguage()
  const { resetDemoData } = useData()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [notice, setNotice] = useState(null)
  const timer = useRef(null)
  const owner = pathname.startsWith('/manager')

  const show = (key) => {
    setNotice(key)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setNotice(null), 5000)
  }

  useEffect(() => {
    const onNotice = (e) => show(`demoMode.${e.detail}`)
    // Links that would leave the page (WhatsApp, calls, Google Calendar) point to "#" in demo mode.
    const onClick = (e) => {
      const link = e.target instanceof Element ? e.target.closest('[data-demo-outbound]') : null
      if (!link) return
      e.preventDefault()
      demoNotice(link.getAttribute('data-demo-outbound') || 'outbound')
    }
    // Escape with no app modal open closes the host's demo window.
    const onKey = (e) => {
      if (e.key === 'Escape' && !appModalOpen()) post('escape')
    }
    window.addEventListener(NOTICE_EVENT, onNotice)
    document.addEventListener('click', onClick, true)
    document.addEventListener('auxclick', onClick, true)
    const framed = isFramed()
    if (framed) {
      window.addEventListener('keydown', onKey, true)
      post('ready')
    }
    return () => {
      window.removeEventListener(NOTICE_EVENT, onNotice)
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('auxclick', onClick, true)
      if (framed) window.removeEventListener('keydown', onKey, true)
      clearTimeout(timer.current)
    }
  }, [])

  const reset = () => {
    resetDemoData()
    navigate(owner ? '/manager' : '/')
    show('demoMode.resetDone')
  }

  const seg = (active) =>
    `min-h-9 px-3 rounded-full font-sans text-[13px] font-semibold transition-colors ${
      active ? 'bg-primary text-on-primary' : 'text-on-surface hover:bg-surface-container-high'
    }`

  return (
    <>
      <div
        role="region"
        aria-label={t('demoMode.bar')}
        className="relative z-[60] flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-3 py-1.5 bg-surface-container-highest text-on-surface border-b border-outline-variant"
      >
        <span className="flex items-center gap-1.5 font-sans text-[12px] font-semibold min-w-0">
          <FlaskConical size={14} className="shrink-0" aria-hidden="true" />
          <span className="truncate">{t('demoMode.label')}</span>
        </span>
        <div className="flex items-center gap-1">
          <div role="group" aria-label={t('demoMode.views')} className="flex items-center gap-0.5 rounded-full border border-outline-variant p-0.5">
            <button type="button" aria-pressed={!owner} onClick={() => navigate('/')} className={seg(!owner)}>
              {t('demoMode.client')}
            </button>
            <button type="button" aria-pressed={owner} onClick={() => navigate('/manager')} className={seg(owner)}>
              {t('demoMode.owner')}
            </button>
          </div>
          <button
            type="button"
            onClick={reset}
            aria-label={t('demoMode.reset')}
            title={t('demoMode.reset')}
            className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface hover:bg-surface-container-high transition-colors"
          >
            <RotateCcw size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div
        role="status"
        aria-live="polite"
        className="fixed inset-x-3 bottom-24 z-[70] flex justify-center pointer-events-none md:bottom-6"
      >
        {notice && (
          <p className="max-w-md rounded-xl bg-inverse-surface text-inverse-on-surface px-4 py-3 font-sans text-body-sm shadow-card-client-lg">
            {t(notice)}
          </p>
        )}
      </div>
    </>
  )
}
