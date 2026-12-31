// Serve both static outputs inside Chrome without contacting either production domain.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const web = new URL(process.env.VITE_WEB_URL || 'https://mandala.com').origin
const app = new URL(process.env.PUBLIC_APP_URL || 'https://app.mandala.com').origin
assert.notEqual(web, app)
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage()
  const errors = []
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/*', async (route) => {
    const { origin, pathname } = new URL(route.request().url())
    if (origin !== app && origin !== web) {
      errors.push(route.request().url())
      return route.abort()
    }
    const isApp = origin === app
    const dir = isApp ? 'app' : 'web'
    const file = route.request().isNavigationRequest()
      ? isApp
        ? '/index.html'
        : pathname.replace(/\/$/, '') + '/index.html'
      : pathname
    try {
      await route.fulfill({ path: 'apps/' + dir + '/dist' + file })
    } catch {
      errors.push(dir + file)
      await route.abort()
    }
  })
  const html = await readFile('apps/web/dist/index.html', 'utf8')
  assert.match(html, /Büyük hedefler/)
  assert.match(html, /Neden Mandala/)
  assert.ok(!html.includes('mandala-v2'))
  await page.goto(web)
  await page.getByRole('button', { name: 'Öğrenme', exact: true }).click()
  await page.locator('.sample-actions strong').filter({ hasText: 'Öğrenme' }).waitFor()
  await page.locator('.access .public-cta').click()
  await page.waitForURL(app + '/kurulum')
  await page.locator('.setup').waitFor()
  await page.goto(app + '/kayit')
  await page.locator('.wordmark').click()
  await page.waitForURL(web + '/')
  await page.locator('footer a').nth(1).click()
  await page.waitForURL(app + '/')
  await page.locator('.overview, .hero.welcome').waitFor()
  const guest = await page.locator('.hero.welcome').isVisible()
  await page.goto(web + '/app/pano/?source=old#board', { waitUntil: 'commit' })
  await page.waitForURL(app + '/pano?source=old#board')
  if (guest) {
    const start = page.getByRole('button', { name: 'Pano oluştur ve başla' })
    await start.waitFor()
    await page.reload()
    await start.click()
    await page.locator('.setup').waitFor()
    assert.equal(await page.locator('.matrix').count(), 0)
  } else {
    await page.locator('.matrix').waitFor()
    await page.reload()
    await page.locator('.matrix').waitFor()
    assert.equal(await page.locator('.cell').count(), 81)
  }
  assert.deepEqual(errors, [])
  console.log(
    'Static landing, production links, account, legacy redirects and ' +
      (guest ? 'guest onboarding' : 'board reload') +
      ' passed',
  )
} finally {
  await browser.close()
}
