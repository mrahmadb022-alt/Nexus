import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect } from '@playwright/test'
import salon from '../../src/tenants/radwan/radwan-salon.json' with { type: 'json' }

// The Radwan Salon demo at /radwan, on a phone-sized touch screen. Everything checked against the
// page comes from the JSON file, so the test follows the file when it changes.
// SHOTS_DIR=<folder> also saves a screenshot of each step there.

test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })

// Monday 7 Dec 2026, 08:00 in Jerusalem: Radwan is closed on Mondays, so the first open day is Tuesday.
const MONDAY_MORNING = new Date('2026-12-07T08:00:00+02:00')

const shots = process.env.SHOTS_DIR
async function shot(page, name) {
  if (!shots) return
  mkdirSync(shots, { recursive: true })
  // Some pages smooth-scroll to an anchor on arrival; capture once the scroll has settled.
  await page.waitForFunction(
    () =>
      new Promise((resolve) => {
        const y = window.scrollY
        setTimeout(() => resolve(window.scrollY === y), 300)
      }),
  )
  await page.screenshot({ path: join(shots, `${name}.png`), fullPage: false })
}

async function assertMobileLayout(page, where) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `horizontal overflow at 375px on ${where}`).toBeLessThanOrEqual(0)
  const nested = await page.evaluate(() => document.querySelectorAll('button button, button a, a button, a a, label button').length)
  expect(nested, `nested interactive elements on ${where}`).toBe(0)
}

function watchErrors(page) {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  return errors
}

const shekels = (n) => `₪${n}`
const hex = (h) => `rgb(${[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(', ')})`

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(MONDAY_MORNING)
})

test('books a haircut in Arabic, RTL, on a phone', async ({ page }) => {
  const errors = watchErrors(page)
  const haircut = salon.services.find((s) => s.id === 'haircut')

  // Landing: Arabic by default, name, logo, colors and tab icon from the file.
  await page.goto('/radwan')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('heading', { level: 1, name: salon.businessName.ar })).toBeVisible()
  await expect(page).toHaveTitle(salon.businessName.ar)
  const logo = page.getByRole('img', { name: salon.businessName.ar })
  await expect(logo).toHaveAttribute('src', /radwan-logo/)
  // The web logo: small enough for phones (< 150 KB) and still has its transparent corners.
  const logoRes = await page.request.get(await logo.getAttribute('src'))
  expect((await logoRes.body()).length).toBeLessThan(150 * 1024)
  expect(logoRes.headers()['content-type']).toMatch(/image\/webp/)
  await expect(page.locator("link[rel='icon']")).toHaveAttribute('href', /radwan-logo/)
  await expect(page.locator('body > #root > div')).toHaveCSS('background-color', hex(salon.theme.background))
  const book = page.getByRole('button', { name: 'احجز الآن' })
  await expect(book).toHaveCSS('background-color', hex(salon.theme.primary))
  // Neutral text for the business (no sample-salon copy, no "Welcome back, You") and the sample label.
  await expect(page.getByRole('heading', { level: 2, name: `أهلاً بكم في ${salon.businessName.ar}` })).toBeVisible()
  await expect(page.getByText(`احجزوا موعدكم في ${salon.businessName.ar}`)).toBeVisible()
  await expect(page.getByText(/مرحبًا بعودتك|You/)).toHaveCount(0)
  await expect(page.getByText('نموذج تجريبي', { exact: true })).toBeVisible()
  await assertMobileLayout(page, 'landing')
  await shot(page, '01-landing-ar')

  // Services: exactly the file's services, names, prices and durations; 3 steps (no staff step).
  await book.click()
  await expect(page).toHaveURL(/\/radwan\/services$/)
  await expect(page.getByRole('heading', { name: 'اختر خدمة' })).toBeVisible()
  const cards = page.locator('main button:has(h3)')
  await expect(cards).toHaveCount(salon.services.length)
  for (const svc of salon.services) {
    const card = cards.filter({ has: page.getByRole('heading', { name: svc.name.ar, exact: true }) })
    await expect(card).toContainText(shekels(svc.price))
    await expect(card).toContainText(String(svc.durationMinutes))
  }
  await expect(page.getByText('STAFF')).toHaveCount(0)
  await expect(page.getByText('نموذج تجريبي', { exact: true })).toBeVisible()
  await assertMobileLayout(page, 'services')
  await shot(page, '02-services-ar')

  await cards.filter({ has: page.getByRole('heading', { name: haircut.name.ar, exact: true }) }).click()
  await page.getByRole('button', { name: 'المتابعة لاختيار الوقت' }).click()

  // Date & time: straight here (no staff to choose). Monday is closed; Tuesday opens with slots
  // from opening time to the last one that fits before closing.
  await expect(page).toHaveURL(/\/radwan\/datetime$/)
  const calendar = page.locator('.grid-cols-7.gap-y-4')
  await expect(calendar.getByRole('button', { name: '7', exact: true })).toBeDisabled()
  const slots = page.getByRole('button', { name: /^\d{2}:\d{2}$/ })
  await expect(slots.first()).toHaveText(salon.workingHours.tuesday.open)
  await expect(slots.last()).toHaveText('19:30')
  await expect(page.getByText(/موظف/)).toHaveCount(0)
  await assertMobileLayout(page, 'date & time')
  await shot(page, '03-datetime-ar')

  await slots.first().click()
  await page.getByRole('button', { name: 'متابعة', exact: true }).click()

  // Confirm: the service, its price and the business; no "we'll assign staff" line.
  await expect(page).toHaveURL(/\/radwan\/confirm$/)
  // App.jsx wraps each page in a <main>; the page's own <main> is inside it.
  const main = page.locator('main main')
  await expect(main.getByRole('heading', { name: haircut.name.ar })).toBeVisible()
  await expect(main).toContainText(shekels(haircut.price))
  await expect(main).toContainText(salon.businessName.ar)
  await expect(page.getByText(/سنعيّن/)).toHaveCount(0)
  await assertMobileLayout(page, 'confirm')
  await shot(page, '04-confirm-ar')

  await page.getByRole('button', { name: /تأكيد الموعد/ }).click()
  await expect(page.getByRole('heading', { name: 'تم تأكيد الحجز' })).toBeVisible()
  await assertMobileLayout(page, 'confirmed')
  await shot(page, '05-confirmed-ar')

  // Profile: the booking, with Call and WhatsApp going to the salon's own numbers.
  await page.getByRole('button', { name: 'مواعيدي' }).click()
  await expect(page).toHaveURL(/\/radwan\/profile/)
  await expect(page.getByText(haircut.name.ar).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'WhatsApp' }).first()).toHaveAttribute('href', new RegExp(`^https://wa\\.me/${salon.whatsapp}\\?text=`))
  await expect(page.getByRole('link', { name: 'اتصال' }).first()).toHaveAttribute('href', `tel:${salon.phone}`)
  await assertMobileLayout(page, 'profile')
  await shot(page, '06-profile-ar')

  // Saved in this browser: still there after a reload.
  await page.reload()
  await expect(page.getByText(haircut.name.ar).first()).toBeVisible()

  // Owner views open without errors and show the business's data.
  for (const path of ['/radwan/manager', '/radwan/manager/calendar', '/radwan/manager/staff', '/radwan/manager/finance', '/radwan/manager/messages', '/radwan/manager/settings']) {
    await page.goto(path)
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await assertMobileLayout(page, path)
  }
  await expect(page.locator(`input[value="${salon.businessName.ar}"]`)).toBeVisible()
  await page.goto('/radwan/manager')
  await shot(page, '07-owner-ar')

  expect(errors, 'console / page errors').toEqual([])
})

test('Hebrew and English switch the name and the services', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('/radwan/services')
  const switchTo = async (label) => {
    await page.getByRole('button', { name: 'Change language' }).click()
    await page.getByRole('button', { name: label, exact: true }).click()
  }
  // The language switcher is on the landing page header.
  await page.goto('/radwan')
  await switchTo('עברית')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('heading', { level: 1, name: salon.businessName.he })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: `ברוכים הבאים ל${salon.businessName.he}` })).toBeVisible()
  await expect(page.getByText('גרסה לדוגמה', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'הזמינו עכשיו' }).click()
  for (const svc of salon.services) await expect(page.getByRole('heading', { name: svc.name.he, exact: true })).toBeVisible()
  await assertMobileLayout(page, 'services (he)')
  await shot(page, '08-services-he')

  await page.goto('/radwan')
  await switchTo('English')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  await expect(page.getByRole('heading', { level: 1, name: salon.businessName.en })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: `Welcome to ${salon.businessName.en}` })).toBeVisible()
  await expect(page.getByText(`Book your appointment at ${salon.businessName.en}`)).toBeVisible()
  await expect(page.getByText('Sample preview', { exact: true })).toBeVisible()
  await expect(page).toHaveTitle(salon.businessName.en)
  await page.getByRole('button', { name: 'Book Now' }).click()
  for (const svc of salon.services) await expect(page.getByRole('heading', { name: svc.name.en, exact: true })).toBeVisible()
  await assertMobileLayout(page, 'services (en)')
  await shot(page, '09-services-en')

  // The choice is remembered for /radwan only.
  await page.goto('/radwan')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  expect(errors).toEqual([])
})

test('the existing demo at / is unchanged and keeps its own data', async ({ page }) => {
  // Use /radwan first (Arabic, a booking-free visit that saves data), then open the regular app.
  await page.goto('/radwan')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')

  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'classic')
  await expect(page.getByRole('heading', { level: 1, name: 'Nexus Salon - Main St' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Welcome back, You' })).toBeVisible()
  await expect(page.getByText('Sample preview')).toHaveCount(0)
  await expect(page.locator("link[rel='icon']")).toHaveAttribute('href', '/favicon.svg')
  expect(await page.evaluate(() => document.documentElement.getAttribute('style'))).toBeNull()

  await page.goto('/services')
  await expect(page.locator('main button:has(h3)')).toHaveCount(6)
  await expect(page.getByRole('heading', { name: salon.services[0].name.en, exact: true })).toHaveCount(0)

  const keys = await page.evaluate(() => Object.keys(localStorage).sort())
  expect(keys).toContain('nexus-booking:data')
  expect(keys).toContain('nexus_lang')
  expect(keys.some((k) => k.startsWith('nexus-booking:data:radwan:'))).toBe(true)
  expect(keys).toContain('nexus_lang:radwan')
})
