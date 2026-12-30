import { createRequire } from 'node:module'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const { preview } = createRequire(new URL('../apps/app/package.json', import.meta.url))('vite')
const server = await preview({
  root: process.cwd() + '/apps/app',
  preview: { port: 5199, host: '127.0.0.1', strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  const url = server.resolvedUrls.local[0]
  await page.goto(url + 'kurulum?tema=night')
  await page.locator('.setup').waitFor()
  assert.equal(await page.locator('.app').getAttribute('data-theme'), 'night')
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated')
  await page.reload()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await page.getByText('Devam et', { exact: true }).click()
  await page.locator('.starters summary').click()
  await page.getByRole('button', { name: 'İngilizce', exact: true }).click()
  await page.locator('.step input').first().fill('İngilizce pratiği')
  await page.getByText('Taslağın bu tarayıcıya kaydedildi.').waitFor()
  page.on('requestfailed', (r) => console.log(r.url().split('?')[0], r.failure()))
  page.on('pageerror', (e) => console.log(e.message))
  await context.setOffline(true)
  await page.reload()
  await page.getByText('Kaldığım yerden devam et', { exact: true }).click()
  assert.equal(await page.locator('.step input').first().inputValue(), 'İngilizce pratiği')
  console.log('Offline reload, selected theme, lightweight template and draft recovery passed')
} finally {
  await browser.close()
  await server.close()
}
