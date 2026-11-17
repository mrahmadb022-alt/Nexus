import { createContext, useContext, useState, useEffect } from 'react'
import { translations } from '../translations'
import { appStorage, langFromSearch, LANGS } from '../lib/demo'

const LanguageContext = createContext(null)

const RTL_LANGS = ['he', 'ar']
const LANG_KEY = 'nexus_lang'

// Start language: a valid ?lang=ar|he|en (the iDesign showcase passes it), then the saved choice,
// then English. Storage is per-tab in demo mode (see lib/demo.js).
function initialLang() {
  const fromUrl = typeof window !== 'undefined' ? langFromSearch(window.location.search) : null
  if (fromUrl) return fromUrl
  try {
    const saved = appStorage()?.getItem(LANG_KEY)
    if (LANGS.includes(saved)) return saved
  } catch {
    // Storage blocked: fall back to English.
  }
  return 'en'
}

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(initialLang)

  const dir = RTL_LANGS.includes(lang) ? 'rtl' : 'ltr'

  useEffect(() => {
    try {
      appStorage()?.setItem(LANG_KEY, lang)
    } catch {
      // Storage blocked or full: the choice just won't survive a reload.
    }
    document.documentElement.dir = dir
    document.documentElement.lang = lang
  }, [lang, dir])

  const t = (key) => translations[lang]?.[key] ?? translations.en[key] ?? key

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, dir, isRtl: dir === 'rtl' }}>
      {children}
    </LanguageContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useLanguage = () => useContext(LanguageContext)
