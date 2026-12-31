// Serve both static outputs inside Chrome without contacting either production domain.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const web = new URL(process.env.VITE_WEB_URL || 'https://mandalaup.com').origin
const app = new URL(process.env.PUBLIC_APP_URL || 'https://app.mandalaup.com').origin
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
  assert.match(html, /Neden Mandala Up/)
  assert.ok(!html.includes('mandala-v2'))
  assert.ok(html.includes('<title>Mandala Up — Mandala Chart'))
  assert.ok(html.includes('rel="canonical" href="' + web + '/"'))
  for (const site of ['app', 'web']) {
    const config = JSON.parse(await readFile('apps/' + site + '/vercel.json', 'utf8'))
    assert.equal(config.outputDirectory, 'dist')
    const robots = await readFile('apps/' + site + '/dist/robots.txt', 'utf8')
    assert.match(robots, /^User-agent: \*\s+Allow: \/\s*$/m)
    if (site === 'web') assert.ok(robots.includes('Sitemap: ' + web + '/sitemap.xml'))
    else {
      assert.doesNotMatch(robots, /Sitemap:/i)
      assert.ok(config.headers.some(rule => rule.source === '/(.*)' &&
        rule.headers.some(h => h.key === 'X-Robots-Tag' && h.value === 'noindex')))
      assert.match(await readFile('apps/app/dist/index.html', 'utf8'), /name="robots" content="noindex"/)
    }
  }
  const sitemap = await readFile('apps/web/dist/sitemap.xml', 'utf8')
  const urls = await page.evaluate(xml => {
    const doc = new DOMParser().parseFromString(xml, 'application/xml')
    if (doc.documentElement.localName !== 'urlset') throw Error('Invalid sitemap XML')
    return [...doc.querySelectorAll('url > loc')].map(loc => loc.textContent)
  }, sitemap)
  assert.equal(new Set(urls).size, urls.length)
  for (const path of ['/', '/blog/', '/gizlilik/', '/kullanim/']) assert.ok(urls.includes(web + path))
  const { readdir } = await import('node:fs/promises')
  for (const entry of await readdir('apps/web/dist/blog', { withFileTypes: true })) {
    if (entry.isDirectory()) assert.ok(urls.includes(web + '/blog/' + entry.name + '/'), entry.name)
  }
  for (const url of urls) {
    const target = new URL(url)
    assert.equal(target.origin, web)
    const content = await readFile('apps/web/dist' + target.pathname + 'index.html', 'utf8')
    assert.doesNotMatch(content, /name="robots" content="[^"]*noindex/i)
    assert.ok(content.includes('rel="canonical" href="' + url + '"'), url)
    assert.ok(content.includes('property="og:site_name" content="Mandala Up"'), url)
    assert.ok(content.includes('property="og:image" content="' + web + '/og.jpg"'), url)
  }
  const manifest = JSON.parse(await readFile('apps/app/dist/manifest.webmanifest', 'utf8'))
  assert.equal(manifest.short_name, 'Mandala Up')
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
