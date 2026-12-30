import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 940 } })
  const url = process.env.MANDALA_URL || 'http://127.0.0.1:5174/'
  const web = process.env.MANDALA_WEB_URL || 'http://127.0.0.1:4321/'
  if (process.env.MANDALA_DEMO_URL) {
    await p.route(new URL(url).origin + '/**', (r) => {
      const target = new URL(r.request().url())
      target.host = new URL(process.env.MANDALA_DEMO_URL).host
      return r.continue({ url: target.href })
    })
  }
  const errors = []
  p.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.url())
  })
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(12000)
  const visit = async (route) => {
    await p.goto(new URL(route, url).href, { waitUntil: 'commit' })
    await p.waitForLoadState('load')
    await p.evaluate(() => document.fonts.ready)
  }
  const snap = async (name, fullPage = false) => {
    await p.waitForTimeout(340)
    await p.screenshot({ path: 'test-results/' + name + '.png', fullPage })
  }
  const visible = async () => {
    await p.waitForTimeout(250)
    assert.ok(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'overflow ' + p.url(),
    )
  }
  const btn = (name) => p.getByRole('button', { name, exact: true }).first().click()
  const click = (selector) => p.locator(selector).first().click()
  const check = async (path) => p.waitForURL(new URL(path, url).href)
  await visit(web)
  await snap('landing')
  const preview = async (suffix) => {
    await p.locator('astro-island[ssr]:has(.sample)').waitFor({ state: 'detached' })
    await click('.pitch-buttons a[href="#ornek"]')
    const branches = p.locator('.sample-grid:not(.sample-actions) button')
    assert.equal(await branches.count(), 8)
    for (const button of await branches.all()) {
      await button.click()
      assert.equal(await p.locator('.sample-actions strong').textContent(), await button.textContent())
      assert.equal(await p.locator('.sample-actions span').count(), 8)
      assert.equal(await p.locator('.drawer, .overlay, .sample input').count(), 0)
    }
    await click('.sample-grid:not(.sample-actions) button')
    assert.equal(await p.locator('.sample-actions span').first().textContent(), '20 sayfa kitap oku')
    await click('.sample-actions button')
    assert.equal(await p.locator('.sample-actions button').first().getAttribute('aria-pressed'), 'true')
    await click('.sample-actions button')
    assert.equal(await p.locator('.drawer, .overlay').count(), 0)
    await visible()
    await p.locator('.sample').screenshot({ path: 'test-results/sample' + suffix + '.png' })
    await p.locator('.benefits').screenshot({ path: 'test-results/benefits' + suffix + '.png' })
    assert.equal(await p.locator('.benefits .public-cta').getAttribute('href'), new URL('/kurulum', url).href)
  }
  await snap('landing-full', true)
  for (const theme of ['Gece', 'Lavanta', 'Orman', 'Sakura', 'Monokrom', 'Mürekkep']) {
    await p.locator('.look-options').scrollIntoViewIfNeeded()
    await p.locator('astro-island[ssr]:has(.look-options)').waitFor({ state: 'detached' })
    await btn(theme)
    assert.equal(await p.locator('.look-options [aria-pressed=true]').textContent(), theme)
    await p.locator('.look-image img').evaluate((img) => img.decode())
  }
  await snap('showcase')
  for (const i of [1, 2, 0]) {
    await p.locator('.walk-copy').scrollIntoViewIfNeeded()
    await p.locator('astro-island[ssr]:has(.walk-copy)').waitFor({ state: 'detached' })
    await p.locator('.walk-copy button').nth(i).click()
    assert.equal(await p.locator('.walk-copy button').nth(i).getAttribute('aria-expanded'), 'true')
    await p.locator('.capture img').evaluate((img) => img.decode())
  }
  await preview('')
  assert.equal(await p.evaluate(() => localStorage.getItem('mandala-v3')), null)
  await click('.benefits .public-cta')
  await check('/kurulum')
  await visit('/kayit')
  await click('.account-left .wordmark')
  await p.waitForURL(new URL(web).href)
  await click('.access a')
  await check('/giris')
  await snap('login')
  await btn('Şifreyi göster')
  await click('a[href="/sifremi-unuttum"]')
  await check('/sifremi-unuttum')
  for (const path of ['/sifre-baglantisi', '/sifre-sifirla', '/sifre-yenilendi', '/giris', '/']) {
    await click('form .public-cta')
    await check(path)
  }
  await btn('Tema')
  await btn('Orman')
  await snap('six-themes')
  const cover = (selector) => p.locator(selector).evaluate((el) => getComputedStyle(el).backgroundImage)
  assert.match(await cover('[data-art="mono"]'), /\/mono-260\.webp/)
  assert.match(await cover('[data-art="night"]'), /\/night-260\.webp/)
  await btn('Monokrom')
  await btn('Kapat')
  await p.reload()
  assert.equal(await p.locator('.app').getAttribute('data-theme'), 'mono')
  assert.match(await cover('.hero'), /\/mono-1920\.webp/)
  assert.equal(await p.locator('.hero').evaluate((el) => getComputedStyle(el).filter), 'none')
  await snap('mono')
  await p.setViewportSize({ width: 390, height: 844 })
  await snap('mono-mobile')
  await visible()
  await p.setViewportSize({ width: 1440, height: 940 })
  await visit('/pano')
  await snap('mono-board')
  await visit('/')
  await btn('Tema')
  await btn('Sakura')
  await btn('Kapat')
  await p.reload()
  assert.equal(await p.locator('.app').getAttribute('data-theme'), 'sakura')
  await btn('Profil ve ayarlar')
  await btn('Hesap ve güvenlik')
  await btn('Şifreyi değiştir')
  await btn('Değişiklikleri kaydet')
  await btn('Geri')
  await btn('Geri')
  await btn('Çıkış yap')
  await btn('Çıkış yap')
  await check('/giris')
  await click('a[href="/kayit"]')
  await check('/kayit')
  for (const path of ['/eposta-dogrula', '/hesap-hazir', '/kurulum']) {
    await click('form .public-cta')
    await check(path)
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await visit(web)
  await snap('landing-mobile')
  await visible()
  await preview('-mobile')
  for (const width of [320, 680, 768, 912, 1121]) {
    await p.setViewportSize({ width, height: 840 })
    await visible()
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await visit('/giris')
  await snap('login-mobile')
  for (const path of [
    '/kayit',
    '/sifremi-unuttum',
    '/eposta-dogrula',
    '/sifre-baglantisi',
    '/sifre-sifirla',
    '/baglanti-suresi-doldu',
    '/bugun',
    '/pano',
    '/analizler',
  ]) {
    await visit(path)
    await visible()
  }
  await visit(new URL('/app/pano?view=1#goal', web).href)
  await check('/pano?view=1#goal')
  assert.equal(await p.locator('.app').getAttribute('data-theme'), 'sakura')
  await visit('/app/bugun/')
  await check('/bugun')
  await visit(new URL('/giris', web).href)
  await check('/giris')
  assert.deepEqual(errors, [])
  console.log('Public site, UI previews and six themes passed')
} finally {
  await browser.close()
}
