import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrast, paletteFromBrand } from './brandPalette'
import radwan from '../tenants/radwan/radwan-salon.json'

const toRgb = (value) => value.split(' ').map(Number)
const ratio = (vars, a, b) => contrast(toRgb(vars[a]), toRgb(vars[b]))

// Every token the preset themes define in index.css's :root block.
const rootBlock = readFileSync(new URL('../index.css', import.meta.url), 'utf8').match(/:root\s*{([^}]*)}/)[1]
const themeTokens = [...rootBlock.matchAll(/(--(?:color|viz)-[\w-]+):/g)].map((m) => m[1])

const BRANDS = {
  'Radwan (dark, gold)': radwan.theme,
  'light, deep blue': { background: '#FFFFFF', primary: '#1E3A8A', text: '#111111' },
  'light, pale primary': { background: '#FAF7F2', primary: '#E8C468', text: '#2B2B2B' },
}

describe.each(Object.entries(BRANDS))('paletteFromBrand: %s', (_, brand) => {
  const { vars } = paletteFromBrand(brand)

  it('defines every token the preset themes define', () => {
    expect(themeTokens.length).toBeGreaterThan(40)
    expect(Object.keys(vars).sort()).toEqual([...themeTokens].sort())
    for (const value of Object.values(vars)) expect(value).toMatch(/^\d{1,3} \d{1,3} \d{1,3}$/)
  })

  it('keeps the brand colors themselves', () => {
    const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(' ')
    expect(vars['--color-background']).toBe(hex(brand.background))
    expect(vars['--color-primary']).toBe(hex(brand.primary))
  })

  it('has readable text (WCAG AA 4.5:1) on page, containers, buttons and chips', () => {
    expect(ratio(vars, '--color-on-surface', '--color-surface')).toBeGreaterThanOrEqual(7)
    expect(ratio(vars, '--color-on-surface-variant', '--color-surface')).toBeGreaterThanOrEqual(4.5)
    expect(ratio(vars, '--color-on-surface', '--color-surface-container-highest')).toBeGreaterThanOrEqual(4.5)
    expect(ratio(vars, '--color-on-primary', '--color-primary')).toBeGreaterThanOrEqual(4.5)
    expect(ratio(vars, '--color-on-primary-container', '--color-primary-container')).toBeGreaterThanOrEqual(4.5)
    // Primary buttons turn primary-container on hover (and stay so after a tap on phones).
    expect(ratio(vars, '--color-on-primary', '--color-primary-container')).toBeGreaterThanOrEqual(4.5)
    expect(ratio(vars, '--color-on-secondary-container', '--color-secondary-container')).toBeGreaterThanOrEqual(4.5)
    expect(ratio(vars, '--color-inverse-on-surface', '--color-inverse-surface')).toBeGreaterThanOrEqual(4.5)
  })
})

it('puts dark text on Radwan gold buttons', () => {
  const { isDark, vars } = paletteFromBrand(radwan.theme)
  expect(isDark).toBe(true)
  expect(ratio(vars, '--color-on-primary', '--color-primary')).toBeGreaterThanOrEqual(7)
  // Gold headings on the black page.
  expect(ratio(vars, '--color-primary', '--color-background')).toBeGreaterThanOrEqual(4.5)
})
