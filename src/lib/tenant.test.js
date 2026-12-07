import { describe, expect, it } from 'vitest'
import { fingerprint, normalizeTenant, perDayHoursFromWorkingHours, tenantForPath } from './tenant'
import radwan from '../tenants/radwan/radwan-salon.json'

const clone = (v) => structuredClone(v)
const load = (raw, logo = '/assets/logo.png') => normalizeTenant('radwan', raw, logo)

describe('normalizeTenant with the Radwan Salon file', () => {
  const tenant = load(radwan)

  it('takes the name in all three languages and Arabic as the start language', () => {
    expect(tenant.names).toEqual({ ar: 'صالون رضوان', he: 'מספרת רדואן', en: 'Radwan Salon' })
    expect(tenant.defaultLang).toBe('ar')
    expect(tenant.basePath).toBe('/radwan')
  })

  it('keeps the phone and WhatsApp numbers and the logo URL it was given', () => {
    expect(tenant.phone).toBe('+972543488076')
    expect(tenant.whatsapp).toBe('972543488076')
    expect(tenant.logoUrl).toBe('/assets/logo.png')
  })

  it('turns services into agorot prices, minutes and translated names', () => {
    expect(tenant.services.map((s) => [s.id, s.priceAgorot, s.duration])).toEqual([
      ['svc-haircut', 5000, 30],
      ['svc-beard', 3000, 20],
      ['svc-combo', 7000, 45],
    ])
    const key = tenant.services[2].nameKey
    expect(tenant.strings.ar[key]).toBe('شعر ولحية')
    expect(tenant.strings.he[key]).toBe('תספורת וזקן')
    expect(tenant.strings.en[key]).toBe('Haircut and beard')
  })

  it('opens 10:00-20:00 every day but Monday (index 1)', () => {
    for (const day of [0, 2, 3, 4, 5, 6]) {
      expect(tenant.perDayHours[day]).toEqual({ working: true, start: '10:00', end: '20:00', locked: false })
    }
    expect(tenant.perDayHours[1].working).toBe(false)
  })

  it('lists the parts of the file marked as sample data', () => {
    expect(tenant.sampleFields).toEqual(['services', 'workingHours'])
    const confirmed = clone(radwan)
    confirmed.isSampleData = { services: false, workingHours: false }
    expect(load(confirmed).sampleFields).toEqual([])
    delete confirmed.isSampleData
    expect(load(confirmed).sampleFields).toEqual([])
    expect(() => load({ ...clone(radwan), isSampleData: true })).toThrow(/isSampleData/)
  })

  it('passes the theme colors through as given', () => {
    expect(tenant.brand).toEqual({ background: '#0B0B0B', primary: '#D8B572', text: '#F5EBD7' })
  })

  it('keys saved data by the file contents, so an edited file starts fresh', () => {
    const edited = clone(radwan)
    edited.services[0].price = 55
    expect(load(edited).dataKeySuffix).not.toBe(tenant.dataKeySuffix)
    expect(load(clone(radwan)).dataKeySuffix).toBe(tenant.dataKeySuffix)
    expect(tenant.langKeySuffix).toBe(':radwan')
  })
})

describe('normalizeTenant rejects broken files with the field name', () => {
  const broken = (mutate) => {
    const raw = clone(radwan)
    mutate(raw)
    return () => load(raw)
  }

  it.each([
    ['a missing Hebrew name', (r) => delete r.businessName.he, /businessName\.he/],
    ['an unsupported language', (r) => (r.defaultLanguage = 'fr'), /defaultLanguage/],
    ['another currency', (r) => (r.currency = 'USD'), /currency/],
    ['a bad color', (r) => (r.theme.primary = 'gold'), /theme\.primary/],
    ['no services', (r) => (r.services = []), /services/],
    ['a duplicate service id', (r) => (r.services[1].id = 'haircut'), /used twice/],
    ['a negative price', (r) => (r.services[0].price = -5), /price/],
    ['a fractional duration', (r) => (r.services[0].durationMinutes = 12.5), /durationMinutes/],
    ['a bad time', (r) => (r.workingHours.sunday.open = '9am'), /workingHours\.sunday/],
    ['closing before opening', (r) => (r.workingHours.sunday.close = '09:00'), /closes before it opens/],
    ['a misspelled day', (r) => (r.workingHours.sundy = null), /unknown day/],
  ])('%s', (_, mutate, message) => {
    expect(broken(mutate)).toThrow(message)
  })

  it('a logo file that is not there', () => {
    expect(() => normalizeTenant('radwan', clone(radwan), null)).toThrow(radwan.logo)
  })
})

describe('perDayHoursFromWorkingHours', () => {
  it('treats a day left out like null: closed', () => {
    const hours = perDayHoursFromWorkingHours('x', { sunday: { open: '09:00', close: '17:00' } })
    expect(hours[0].working).toBe(true)
    expect([1, 2, 3, 4, 5, 6].every((d) => hours[d].working === false)).toBe(true)
  })
})

describe('tenantForPath', () => {
  const tenants = [{ slug: 'radwan' }]
  it.each([
    ['/radwan', 'radwan'],
    ['/radwan/', 'radwan'],
    ['/radwan/services', 'radwan'],
    ['/Radwan/manager', 'radwan'],
  ])('%s is the tenant', (path, slug) => {
    expect(tenantForPath(path, tenants)?.slug).toBe(slug)
  })
  it.each(['/', '', '/services', '/manager', '/radwanx', '/x/radwan', '/%E0%A4%A'])('%s is the regular app', (path) => {
    expect(tenantForPath(path, tenants)).toBeNull()
  })
})

describe('fingerprint', () => {
  it('is stable and changes with the content', () => {
    expect(fingerprint({ a: 1 })).toBe(fingerprint({ a: 1 }))
    expect(fingerprint({ a: 1 })).not.toBe(fingerprint({ a: 2 }))
  })
})
