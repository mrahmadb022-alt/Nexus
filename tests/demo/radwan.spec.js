import { test, expect } from '@playwright/test'
import salon from '../../src/tenants/radwan/radwan-salon.json' with { type: 'json' }

// /radwan in the public demo build (see playwright.demo.config.js): the same demo rules as the
// main demo (per-tab storage, no outbound links, no foreign requests, same headers), and the
// Client/Owner switch and Reset stay inside /radwan.

const LABEL_AR = 'عرض تجريبي، بيانات نموذجية'

test.use({ isMobile: true, hasTouch: true })

test('/radwan sends the demo headers', async ({ request }) => {
  for (const path of ['/radwan', '/radwan/services', '/radwan/manager']) {
    const res = await request.get(path)
    expect(res.status()).toBe(200)
    expect(res.headers()['content-security-policy']).toContain("connect-src 'none'")
    expect(res.headers()['x-frame-options']).toBeUndefined()
  }
})

test('books in Arabic with demo rules, and stays inside /radwan', async ({ page, context, baseURL }) => {
  await page.clock.setFixedTime(new Date('2026-12-07T08:00:00+02:00'))
  const own = new URL(baseURL).origin
  const foreign = []
  page.on('request', (r) => {
    const u = r.url()
    if (!u.startsWith('data:') && !u.startsWith('blob:') && new URL(u).origin !== own) foreign.push(u)
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))

  await page.goto('/radwan')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.getByText(LABEL_AR)).toBeVisible()
  await expect(page.getByRole('heading', { level: 1, name: salon.businessName.ar })).toBeVisible()

  await page.getByRole('button', { name: 'احجز الآن' }).click()
  await page.getByRole('heading', { name: salon.services[0].name.ar, exact: true }).click()
  await page.getByRole('button', { name: 'المتابعة لاختيار الوقت' }).click()
  await page.getByRole('button', { name: /^\d{2}:\d{2}$/ }).first().click()
  await page.getByRole('button', { name: 'متابعة', exact: true }).click()
  await page.getByRole('button', { name: /تأكيد الموعد/ }).click()
  await expect(page.getByRole('heading', { name: 'تم تأكيد الحجز' })).toBeVisible()
  await page.getByRole('button', { name: 'مواعيدي' }).click()
  await expect(page).toHaveURL(/\/radwan\/profile/)

  // WhatsApp and Call are switched off like every outbound link in the demo.
  const whatsapp = page.getByRole('link', { name: 'WhatsApp' }).first()
  await expect(whatsapp).toHaveAttribute('href', '#')
  await expect(whatsapp).toHaveAttribute('data-demo-outbound', /.+/)

  // Per-tab storage under Radwan's own key; nothing in localStorage, no cookies.
  const storage = await page.evaluate(() => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage) }))
  expect(storage.local).toEqual([])
  expect(storage.session.some((k) => k.startsWith('nexus-booking:data:radwan:'))).toBe(true)
  expect((await context.cookies()).length).toBe(0)

  // The demo bar's Owner / Client / Reset keep the visitor in /radwan.
  await page.getByRole('button', { name: 'صاحب العمل', exact: true }).click()
  await expect(page).toHaveURL(/\/radwan\/manager$/)
  await page.getByRole('button', { name: 'إعادة ضبط العرض' }).click()
  await expect(page).toHaveURL(/\/radwan\/manager$/)
  await page.getByRole('button', { name: 'العميل', exact: true }).click()
  await expect(page).toHaveURL(/\/radwan$/)
  await expect(page.getByRole('heading', { level: 1, name: salon.businessName.ar })).toBeVisible()

  expect(foreign, 'requests to other origins').toEqual([])
  expect(errors).toEqual([])
})
