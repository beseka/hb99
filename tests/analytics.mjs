// Isolated production bundles. All web traffic is fulfilled by Playwright.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const web = 'https://mandala.test'
const app = 'https://app.mandala.test'
const api = 'https://api.mandala.test'
const out = fileURLToPath(new URL('../test-results/visit-build/', import.meta.url))
const env = {
  ...process.env,
  PUBLIC_WEB_URL: web,
  PUBLIC_APP_URL: app,
  VITE_WEB_URL: web,
  PUBLIC_SUPABASE_URL: api,
  VITE_SUPABASE_URL: api,
  PUBLIC_SUPABASE_ANON_KEY: 'test-only',
  VITE_SUPABASE_ANON_KEY: 'sb_publishable_testonly',
  PUBLIC_ANALYTICS_DOMAIN: 'mandala.test',
  VITE_ANALYTICS_DOMAIN: 'mandala.test',
  VITE_ANALYTICS: 'true',
}
for (const [name, cli] of [
  ['web', 'astro/bin/astro.mjs'],
  ['app', 'vite/bin/vite.js'],
]) {
  execFileSync(process.execPath, ['node_modules/' + cli, 'build', '--outDir', out + name], {
    cwd: new URL('../apps/' + name + '/', import.meta.url),
    env,
    stdio: 'pipe',
  })
}
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ serviceWorkers: 'block' })
  page.setDefaultTimeout(6000)
  const events = []
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('**/*', async (route) => {
    const request = route.request()
    const { origin, pathname } = new URL(request.url())
    if (origin === api && pathname === '/rest/v1/rpc/record_visit') {
      events.push(request.postDataJSON())
      return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*' } })
    }
    if (![web, app].includes(origin)) {
      errors.push(origin)
      return route.abort()
    }
    return route.fulfill({
      path:
        out + (origin === web ? 'web' : 'app') + (request.isNavigationRequest() ? '/index.html' : pathname),
    })
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  await page.goto(web)
  await button('Reddet').click()
  await page.reload()
  await button('Analiz tercihi').click()
  assert.equal(events.length, 0)
  const seen = () => page.waitForResponse((r) => r.url().endsWith('/rpc/record_visit'))
  await Promise.all([seen(), button('İzin ver').click()])
  await button('Analiz tercihi').click()
  await button('İzin ver').click()
  await Promise.all([seen(), page.goto(app + '/kayit?source=private')])
  await Promise.all([seen(), page.goto(app + '/giris')])
  await page.goto(app + '/giris?yonetim=1')
  await page.locator('input[type=email]').waitFor()
  await page.goto(app + '/admin')
  await page.locator('.adm-gate').waitFor()
  const visitor = events[0].p_visitor
  assert.match(visitor, /^[0-9a-f-]{36}$/)
  assert.deepEqual(events, [
    { p_page: 'landing', p_visitor: visitor },
    { p_page: 'signup', p_visitor: visitor },
    { p_page: 'login', p_visitor: visitor },
  ])
  await Promise.all([seen(), page.goto(web)])
  await button('Analiz tercihi').click()
  await button('Reddet').click()
  await page.goto(app + '/giris')
  await page.locator('input[type=email]').waitFor()
  assert.equal(events.length, 4)
  assert.deepEqual(errors, [])
  console.log('Consent, shared visitor ID, page allowlist, admin exclusion and opt-out passed.')
} finally {
  await browser.close()
}
