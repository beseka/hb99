import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const p = await browser.newPage({ viewport: { width: 1240, height: 940 }, deviceScaleFactor: 1.25 })
  p.setDefaultTimeout(6000)
  const url = process.env.MANDALA_URL || 'http://127.0.0.1:5174/'
  const btn = (name) => p.getByRole('button', { name, exact: true }).first().click()
  const snap = async (id, region) => {
    await p.waitForTimeout(500)
    await p.evaluate(() => document.fonts.ready)
    const output = { path: 'test-results/screens/' + id + '.jpg', quality: 92 }
    if (region) await p.locator(region).screenshot(output)
    else await p.screenshot(output)
  }
  await p.goto(new URL('/', url).href)
  await p.locator('.goal-summary').waitFor()
  for (const [id, name] of Object.entries({
    night: 'Gece',
    fuji: 'Lavanta',
    forest: 'Orman',
    sakura: 'Sakura',
    mono: 'Monokrom',
    ink: 'Mürekkep',
  })) {
    await btn('Tema')
    await btn(name)
    await btn('Kapat')
    await snap(id)
  }
  await p.setViewportSize({ width: 1000, height: 770 })
  await btn('Panonu kur')
  await btn('Devam et')
  await btn('Sağlıklı Yaşam')
  await btn('Devam et')
  await snap('setup', '.wizard')
  await p.goto(new URL('/bugun', url).href)
  await snap('daily', 'div.daily')
  await p.goto(new URL('/analizler', url).href)
  await snap('progress')
} finally {
  await browser.close()
}
