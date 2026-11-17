import { createServer } from 'node:http'
import { test, expect } from '@playwright/test'

// Checks for the public demo build (see playwright.demo.config.js).
const LIVE = Boolean(process.env.DEMO_BASE_URL)
// Parent origins for the framing checks. Locally: one allowed (in DEMO_ALLOWED_PARENTS) and one not.
// Live: DEMO_ALLOWED_PARENT must be one of the deployment's allowed origins.
const ALLOWED_PARENT = process.env.DEMO_ALLOWED_PARENT || 'http://localhost:4400'
const RANDOM_PARENT = 'https://random-site.example'

const LABEL = { en: 'Demo, sample data', he: 'הדגמה, נתונים לדוגמה', ar: 'عرض تجريبي، بيانات نموذجية' }
const OWNER = { en: 'Owner', he: 'בעל העסק', ar: 'صاحب العمل' }
const CLIENT = { en: 'Client', he: 'לקוח', ar: 'العميل' }
const RESET = { en: 'Reset demo', he: 'איפוס ההדגמה', ar: 'إعادة ضبط العرض' }

async function noOverflow(page, where) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, `horizontal overflow at 360px on ${where}`).toBeLessThanOrEqual(0)
}

/** Collects every request that leaves the demo's own origin. */
function watchRequests(page, baseURL) {
  const own = new URL(baseURL).origin
  const foreign = []
  page.on('request', (r) => {
    const u = r.url()
    if (u.startsWith('data:') || u.startsWith('blob:')) return
    if (new URL(u).origin !== own) foreign.push(u)
  })
  return foreign
}

test('headers: strict CSP, framing only by listed origins, no X-Frame-Options, no cookies', async ({ request }) => {
  for (const path of ['/', '/manager', '/services?lang=ar']) {
    const res = await request.get(path)
    expect(res.status()).toBe(200)
    const h = res.headers()
    expect(h['x-frame-options']).toBeUndefined()
    expect(h['set-cookie']).toBeUndefined()
    const csp = h['content-security-policy']
    expect(csp).toContain("connect-src 'none'")
    expect(csp).toContain("script-src 'self';")
    expect(csp).toMatch(/frame-ancestors (https?:\/\/[^\s;*]+ ?)+(;|$)/)
    expect(csp).not.toContain('*')
    expect(h['referrer-policy']).toBe('no-referrer')
  }
})

for (const lang of ['ar', 'he', 'en']) {
  test(`starts in ${lang} from ?lang=, fits 360px, client and owner views`, async ({ page, baseURL }) => {
    const foreign = watchRequests(page, baseURL)
    await page.goto(`/?lang=${lang}`)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    await expect(page.locator('html')).toHaveAttribute('dir', lang === 'en' ? 'ltr' : 'rtl')
    await expect(page.getByText(LABEL[lang])).toBeVisible()
    await noOverflow(page, `/ (${lang})`)

    await page.getByRole('button', { name: OWNER[lang], exact: true }).click()
    await expect(page).toHaveURL(/\/manager$/)
    await expect(page.getByRole('button', { name: OWNER[lang], exact: true })).toHaveAttribute('aria-pressed', 'true')
    for (const path of ['/manager', '/manager/calendar', '/manager/finance', '/manager/messages', '/manager/staff', '/manager/public-page', '/manager/settings']) {
      await page.goto(path)
      await expect(page.getByText(LABEL[lang])).toBeVisible()
      await expect(page.locator('html')).toHaveAttribute('lang', lang)
      await noOverflow(page, `${path} (${lang})`)
    }
    for (const path of ['/services', '/profile']) {
      await page.goto(path)
      await noOverflow(page, `${path} (${lang})`)
    }
    await page.getByRole('button', { name: CLIENT[lang], exact: true }).click()
    await expect(page).toHaveURL(/\/$/)
    expect(foreign, 'requests to other origins').toEqual([])
  })
}

test('an invalid ?lang is ignored', async ({ page }) => {
  await page.goto('/?lang=fr')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await page.goto('/?lang=%3Cscript%3E')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

test('visitor changes stay in the tab (sessionStorage), no cookies, Reset restores the sample data', async ({ page, context, baseURL }) => {
  const foreign = watchRequests(page, baseURL)
  await page.goto('/profile?lang=en')
  const name = page.getByRole('textbox').first()
  await name.fill('Visitor Typed Name')
  await name.blur()
  await page.waitForTimeout(300)
  const storage = await page.evaluate(() => ({
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
  }))
  expect(storage.local).toEqual([])
  expect(storage.session).toContain('nexus-booking:data')
  expect((await context.cookies()).length).toBe(0)

  await page.getByRole('button', { name: RESET.en }).click()
  await expect(page.getByText('Demo reset to the sample data.')).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
  expect(await page.evaluate(() => JSON.stringify(sessionStorage).includes('Visitor Typed Name'))).toBe(false)
  expect(foreign).toEqual([])
})

test('links that would leave the demo are switched off and explained', async ({ page, context }) => {
  await page.goto('/manager/messages?lang=en')
  const link = page.locator('[data-demo-outbound]').first()
  await expect(link).toBeVisible()
  await expect(link).toHaveAttribute('href', '#')
  const pages = context.pages().length
  await link.click()
  await expect(page.getByText('Turned off in this demo')).toBeVisible()
  expect(context.pages().length).toBe(pages)
  const external = await page.evaluate(() =>
    Array.from(document.querySelectorAll('a[href]'))
      .map((a) => a.getAttribute('href'))
      .filter((h) => /^(https?:|tel:|mailto:)/.test(h)),
  )
  expect(external).toEqual([])
})

const parentHtml = (demoUrl) => `<!doctype html><title>parent</title><script>
  window.ready = false;
  addEventListener('message', (e) => { if (e.data && e.data.source === 'nexus-demo' && e.data.type === 'ready') window.ready = true });
</script><iframe title="demo" src="${demoUrl}" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" style="width:360px;height:700px"></iframe>`

// Locally the parents must be real local servers: Chrome's local-network protection blocks a
// "public" (route-fulfilled) page from framing localhost, which would hide what CSP does.
const servers = []
test.beforeAll(async () => {
  if (LIVE) return
  for (const port of [4400, 4401]) {
    const server = createServer((req, res) => {
      const demo = new URL(req.url, 'http://x').searchParams.get('demo') ?? ''
      res.setHeader('Content-Type', 'text/html')
      res.end(parentHtml(demo))
    })
    await new Promise((r) => server.listen(port, r))
    servers.push(server)
  }
})
test.afterAll(() => servers.forEach((s) => s.close()))

/** Opens a page on `parentOrigin` that frames the demo; true when the demo ran and said "ready". */
async function frameFrom(page, parentOrigin, demoUrl) {
  const parent = `${parentOrigin}/__parent?demo=${encodeURIComponent(demoUrl)}`
  if (LIVE) await page.route(parent, (route) => route.fulfill({ contentType: 'text/html', body: parentHtml(demoUrl) }))
  await page.goto(parent)
  await page.waitForTimeout(4000)
  return page.evaluate(() => window.ready)
}

test('can be framed by an allowed origin, not by a random one', async ({ page, baseURL }) => {
  test.skip(LIVE && !process.env.DEMO_ALLOWED_PARENT, 'set DEMO_ALLOWED_PARENT for the live framing check')
  expect(await frameFrom(page, ALLOWED_PARENT, `${baseURL}/?lang=he`)).toBe(true)
  // Locally: same machine, but not in DEMO_ALLOWED_PARENTS. Live: an unrelated site.
  expect(await frameFrom(page, LIVE ? RANDOM_PARENT : 'http://127.0.0.1:4401', `${baseURL}/?lang=he`)).toBe(false)
})
