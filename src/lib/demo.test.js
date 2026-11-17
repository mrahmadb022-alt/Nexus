import { describe, expect, it } from 'vitest'
import { appStorage, langFromSearch, outboundLink } from './demo'
import { parseAllowedParents, demoHeaders } from './demoHeaders'

describe('langFromSearch', () => {
  it.each([
    ['?lang=ar', 'ar'],
    ['?lang=he', 'he'],
    ['?lang=en', 'en'],
    ['?x=1&lang=he', 'he'],
  ])('%s → %s', (search, lang) => expect(langFromSearch(search)).toBe(lang))

  it.each(['', '?lang=fr', '?lang=AR', '?lang=', '?lang=en%00', '?lang=<script>', '?lang=xx&lang=ar'])(
    'rejects %s',
    (search) => expect(langFromSearch(search)).toBeNull(),
  )
})

describe('outboundLink', () => {
  it('keeps the real address outside demo mode', () => {
    expect(outboundLink('https://wa.me/972500000001', 'outbound', false)).toEqual({ href: 'https://wa.me/972500000001' })
  })
  it('never renders the address in demo mode', () => {
    const props = outboundLink('https://wa.me/972500000001?text=hi', 'outbound', true)
    expect(props.href).toBe('#')
    expect(JSON.stringify(props)).not.toContain('wa.me')
  })
})

describe('appStorage', () => {
  it('uses sessionStorage in demo mode and localStorage otherwise', () => {
    const local = { kind: 'local' }
    const session = { kind: 'session' }
    globalThis.localStorage = local
    globalThis.sessionStorage = session
    try {
      expect(appStorage(true)).toBe(session)
      expect(appStorage(false)).toBe(local)
    } finally {
      delete globalThis.localStorage
      delete globalThis.sessionStorage
    }
  })
})

describe('parseAllowedParents', () => {
  it('accepts exact https origins, trims and de-duplicates', () => {
    expect(parseAllowedParents(' https://a.example.com, https://b.example.com:8443 ,https://a.example.com')).toEqual([
      'https://a.example.com',
      'https://b.example.com:8443',
    ])
  })
  it('accepts http only for localhost', () => {
    expect(parseAllowedParents('http://localhost:3100,http://127.0.0.1:3200')).toEqual(['http://localhost:3100', 'http://127.0.0.1:3200'])
  })
  it('is empty when unset', () => {
    expect(parseAllowedParents(undefined)).toEqual([])
    expect(parseAllowedParents('  ')).toEqual([])
  })
  it.each([
    'https://*.example.com',
    '*',
    'http://example.com',
    'https://example.com/',
    'https://example.com/path',
    'https://user@example.com',
    'https://example.com?x=1',
    "'self'",
    'example.com',
    'https://example.com; script-src *',
  ])('rejects %s', (value) => expect(() => parseAllowedParents(value)).toThrow())
})

describe('demoHeaders', () => {
  const csp = (parents) => demoHeaders(parents)['Content-Security-Policy']

  it('only lets the listed origins frame the demo', () => {
    expect(csp(['https://a.example.com', 'https://b.example.com'])).toContain(
      "frame-ancestors https://a.example.com https://b.example.com",
    )
  })
  it("falls back to frame-ancestors 'none'", () => {
    expect(csp([])).toContain("frame-ancestors 'none'")
  })
  it('blocks every network request and third-party script', () => {
    const value = csp(['https://a.example.com'])
    expect(value).toContain("connect-src 'none'")
    expect(value).toContain("script-src 'self'")
    expect(value).not.toMatch(/script-src[^;]*unsafe/)
    expect(value).toContain("form-action 'none'")
    expect(value).toContain("default-src 'none'")
  })
  it('sends no X-Frame-Options and no referrer', () => {
    const h = demoHeaders(['https://a.example.com'])
    expect(Object.keys(h).map((k) => k.toLowerCase())).not.toContain('x-frame-options')
    expect(h['Referrer-Policy']).toBe('no-referrer')
  })
})
