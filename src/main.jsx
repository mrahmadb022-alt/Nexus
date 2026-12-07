import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
// Fonts are bundled and served from this site (no Google Fonts request).
import '@fontsource/manrope/400.css'
import '@fontsource/manrope/500.css'
import '@fontsource/manrope/600.css'
import '@fontsource/manrope/700.css'
import '@fontsource/manrope/800.css'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import '@fontsource/jetbrains-mono/600.css'
import '@fontsource/noto-sans-hebrew/400.css'
import '@fontsource/noto-sans-hebrew/500.css'
import '@fontsource/noto-sans-hebrew/600.css'
import '@fontsource/noto-sans-hebrew/700.css'
import '@fontsource/noto-kufi-arabic/400.css'
import '@fontsource/noto-kufi-arabic/500.css'
import '@fontsource/noto-kufi-arabic/600.css'
import '@fontsource/noto-kufi-arabic/700.css'
import './index.css'
import App from './App.jsx'
import { LanguageProvider } from './context/LanguageContext'
import { DataProvider } from './context/DataContext'
import DemoBar from './components/DemoBar'
import { IS_DEMO } from './lib/demo'
import { tenantFromPathname } from './tenants'

// /<slug>/… serves that business's demo (src/tenants/<slug>/) with the same app under that base
// path. Every other URL is the regular app, exactly as before.
const tenant = tenantFromPathname(window.location.pathname)
if (tenant?.logoUrl) {
  const icon = document.querySelector("link[rel='icon']")
  if (icon) {
    icon.removeAttribute('type')
    icon.href = tenant.logoUrl
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename={tenant?.basePath}>
      <LanguageProvider
        defaultLang={tenant?.defaultLang}
        storageKey={tenant ? `nexus_lang${tenant.langKeySuffix}` : undefined}
        strings={tenant?.strings}
      >
        <DataProvider tenant={tenant}>
          {IS_DEMO && <DemoBar />}
          <App />
        </DataProvider>
      </LanguageProvider>
    </BrowserRouter>
  </StrictMode>,
)
