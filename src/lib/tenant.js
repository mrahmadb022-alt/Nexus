// Business demos served under their own path (e.g. /radwan), each built from one JSON file in
// src/tenants/<slug>/. Pure functions only: src/tenants/index.js finds the files, this module
// checks them and turns them into what the app already uses (services, per-day hours,
// business settings, extra translation strings). A file with a mistake fails loudly here instead of
// rendering a half-right page.

import { LANGS } from './demo'

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
const HEX = /^#[0-9a-f]{6}$/i
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/
const SLUG = /^[a-z0-9-]+$/
// The app formats every price as shekels (lib/money.js), so that is the only currency it can show.
const SUPPORTED_CURRENCY = 'ILS'

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

function fail(slug, message) {
  throw new Error(`Tenant "${slug}": ${message}`)
}

/** { ar, he, en } with a non-empty string for every supported language. */
function localized(slug, value, field) {
  if (!isPlainObject(value)) fail(slug, `${field} must be an object with ${LANGS.join('/')} text`)
  for (const lang of LANGS) {
    if (typeof value[lang] !== 'string' || !value[lang].trim()) fail(slug, `${field}.${lang} is missing`)
  }
  return Object.fromEntries(LANGS.map((lang) => [lang, value[lang].trim()]))
}

/** Short, stable fingerprint of the JSON (FNV-1a over its text) for the storage key. */
export function fingerprint(value) {
  const text = JSON.stringify(value)
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** JSON working hours (weekday name → { open, close } or null) → the app's perDayHours (0 = Sunday). */
export function perDayHoursFromWorkingHours(slug, workingHours) {
  if (!isPlainObject(workingHours)) fail(slug, 'workingHours must be an object')
  for (const key of Object.keys(workingHours)) {
    if (!WEEKDAYS.includes(key)) fail(slug, `workingHours has an unknown day "${key}"`)
  }
  const perDayHours = {}
  WEEKDAYS.forEach((day, index) => {
    const hours = workingHours[day]
    // A day left out or set to null is a closed day.
    if (hours == null) {
      perDayHours[index] = { working: false, start: '00:00', end: '00:00', locked: false }
      return
    }
    if (!HHMM.test(hours.open ?? '') || !HHMM.test(hours.close ?? '')) {
      fail(slug, `workingHours.${day} needs open and close as HH:MM`)
    }
    if (toMinutes(hours.open) >= toMinutes(hours.close)) fail(slug, `workingHours.${day} closes before it opens`)
    perDayHours[index] = { working: true, start: hours.open, end: hours.close, locked: false }
  })
  return perDayHours
}

/**
 * Checks a tenant JSON and returns the tenant the app runs with. Throws an Error naming the field
 * when something is missing or malformed.
 * @param {string} slug       URL segment, from the folder name (src/tenants/<slug>/)
 * @param {object} raw        the parsed JSON
 * @param {string|null} logoUrl  served URL of the file named by raw.logo, or null if not found
 */
export function normalizeTenant(slug, raw, logoUrl) {
  if (!SLUG.test(slug)) fail(slug, 'folder name must be lowercase letters, digits and dashes')
  if (!isPlainObject(raw)) fail(slug, 'the JSON must be an object')

  const names = localized(slug, raw.businessName, 'businessName')

  const defaultLang = raw.defaultLanguage ?? 'en'
  if (!LANGS.includes(defaultLang)) fail(slug, `defaultLanguage must be one of ${LANGS.join(', ')}`)

  if (raw.currency !== SUPPORTED_CURRENCY) fail(slug, `currency must be "${SUPPORTED_CURRENCY}" (prices are shown in shekels)`)

  const theme = raw.theme
  if (!isPlainObject(theme)) fail(slug, 'theme must be an object')
  for (const key of ['background', 'primary', 'text']) {
    if (!HEX.test(theme[key] ?? '')) fail(slug, `theme.${key} must be a #RRGGBB color`)
  }

  // { services: true, workingHours: true }: parts of the file that are placeholders, not the
  // business's confirmed data. Any true flag shows a "sample" label on the demo.
  if (raw.isSampleData != null && !isPlainObject(raw.isSampleData)) fail(slug, 'isSampleData must be an object of true/false flags')
  const sampleFields = Object.entries(raw.isSampleData ?? {})
    .filter(([, flag]) => flag === true)
    .map(([field]) => field)

  if (raw.logo != null && !logoUrl) fail(slug, `logo file "${raw.logo}" was not found next to the JSON`)

  if (!Array.isArray(raw.services) || raw.services.length === 0) fail(slug, 'services must be a non-empty list')
  const seenIds = new Set()
  const strings = Object.fromEntries(LANGS.map((lang) => [lang, {}]))
  const services = raw.services.map((svc, i) => {
    const where = `services[${i}]`
    if (!isPlainObject(svc)) fail(slug, `${where} must be an object`)
    if (typeof svc.id !== 'string' || !SLUG.test(svc.id)) fail(slug, `${where}.id must be lowercase letters, digits and dashes`)
    if (seenIds.has(svc.id)) fail(slug, `${where}.id "${svc.id}" is used twice`)
    seenIds.add(svc.id)
    const svcNames = localized(slug, svc.name, `${where}.name`)
    if (!Number.isInteger(svc.durationMinutes) || svc.durationMinutes <= 0) fail(slug, `${where}.durationMinutes must be a whole number above 0`)
    if (typeof svc.price !== 'number' || !Number.isFinite(svc.price) || svc.price < 0) fail(slug, `${where}.price must be a number, 0 or more`)

    // Service names go through the normal translation lookup, so every page that shows a
    // service (booking, profile, manager, messages) shows it in the current language unchanged.
    const nameKey = `tenant.${slug}.svc.${svc.id}.name`
    for (const lang of LANGS) strings[lang][nameKey] = svcNames[lang]
    return {
      id: `svc-${svc.id}`,
      nameKey,
      descKey: null,
      // Integer agorot, like every other amount in the app (lib/money.js).
      priceAgorot: Math.round(svc.price * 100),
      duration: svc.durationMinutes,
      image: null,
    }
  })

  return {
    slug,
    basePath: `/${slug}`,
    names,
    defaultLang,
    phone: typeof raw.phone === 'string' ? raw.phone : '',
    // WhatsApp falls back to the phone number when the file gives only one.
    whatsapp: typeof raw.whatsapp === 'string' && raw.whatsapp ? raw.whatsapp : typeof raw.phone === 'string' ? raw.phone : '',
    logoUrl: logoUrl ?? null,
    brand: { background: theme.background, primary: theme.primary, text: theme.text },
    services,
    perDayHours: perDayHoursFromWorkingHours(slug, raw.workingHours),
    strings,
    sampleFields,
    // Saved data is keyed by the file's fingerprint: after the JSON is edited (prices, hours),
    // visitors start from the new data instead of an old copy kept in their browser.
    dataKeySuffix: `:${slug}:${fingerprint(raw)}`,
    langKeySuffix: `:${slug}`,
  }
}

/** The tenant whose slug is the first segment of `pathname` ("/radwan", "/radwan/services"), else null. */
export function tenantForPath(pathname, tenants) {
  const first = String(pathname ?? '').split('/')[1] ?? ''
  if (!first) return null
  let segment
  try {
    segment = decodeURIComponent(first).toLowerCase()
  } catch {
    return null
  }
  return tenants.find((t) => t.slug === segment) ?? null
}
