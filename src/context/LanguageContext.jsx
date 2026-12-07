import { createContext, useContext, useState, useEffect } from 'react'
import { translations } from '../translations'
import { appStorage, langFromSearch, LANGS } from '../lib/demo'

const LanguageContext = createContext(null)

const RTL_LANGS = ['he', 'ar']
const LANG_KEY = 'nexus_lang'

// Start language: a valid ?lang=ar|he|en (the iDesign showcase passes it), then the saved choice,
// then `fallback` (English, or a business demo's own default). Storage is per-tab in demo mode (see
// lib/demo.js).
function initialLang(storageKey, fallback) {
  const fromUrl = typeof window !== 'undefined' ? langFromSearch(window.location.search) : null
  if (fromUrl) return fromUrl
  try {
    const saved = appStorage()?.getItem(storageKey)
    if (LANGS.includes(saved)) return saved
  } catch {
    // Storage blocked: fall back to the default.
  }
  return LANGS.includes(fallback) ? fallback : 'en'
}

// A business demo (src/tenants) passes its default language, its own storage key (so it doesn't
// share the saved choice with the main app on the same site) and its own strings, such as its
// service names in every language. Without these props nothing changes.
export function LanguageProvider({ children, defaultLang = 'en', storageKey = LANG_KEY, strings = null }) {
  const [lang, setLang] = useState(() => initialLang(storageKey, defaultLang))

  const dir = RTL_LANGS.includes(lang) ? 'rtl' : 'ltr'

  useEffect(() => {
    try {
      appStorage()?.setItem(storageKey, lang)
    } catch {
      // Storage blocked or full: the choice just won't survive a reload.
    }
    document.documentElement.dir = dir
    document.documentElement.lang = lang
  }, [lang, dir, storageKey])

  const t = (key) => strings?.[lang]?.[key] ?? translations[lang]?.[key] ?? strings?.en?.[key] ?? translations.en[key] ?? key

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, dir, isRtl: dir === 'rtl' }}>
      {children}
    </LanguageContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useLanguage = () => useContext(LanguageContext)
