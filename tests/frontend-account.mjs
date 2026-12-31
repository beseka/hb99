// Only run through tests/backend-run.ps1 -FrontendOnly in a disposable project.
import { chromium } from 'playwright-core'
import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
const api = 'http://127.0.0.1:55321'
const mail = 'http://127.0.0.1:55324/api/v1'
const email = 'qa-' + randomUUID() + '@example.com'
const password = 'Test1!' + randomUUID()
const out = 'test-results/frontend-qa/account'
await mkdir(out, { recursive: true })
if (!process.env.QA_ANON) throw Error('Run in local test stack')
const { createServer } = createRequire(new URL('../apps/app/package.json', import.meta.url))('vite')
const server = await createServer({
  root: resolve('apps/app'),
  envFile: false,
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(api),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(process.env.QA_ANON),
  },
  server: { host: '127.0.0.1', port: 5196, strictPort: true },
})
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const checks = []
function check(label, pass, detail) {
  checks.push({ label, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', label, detail ?? '')
}
async function otp(address) {
  for (let i = 0; i < 30; i++) {
    const inbox = await (await fetch(mail + '/messages')).json()
    const entry = inbox.messages.find((m) => m.To.some((t) => t.Address === address))
    if (entry) {
      const html = (await (await fetch(mail + '/message/' + entry.ID)).json()).HTML
      const code = html.match(/\b\d{6}\b/)?.[0]
      if (code) return code
    }
    await delay(250)
  }
  throw Error('Mailpit confirmation missing')
}
try {
  await server.listen()
  const url = server.resolvedUrls.local[0]
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Istanbul' })
  page.setDefaultTimeout(9500)
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
  const drawer = page.locator('.drawer')
  const close = () => drawer.locator('.drawer-head button').click()
  const submit = () => page.locator('form button[type=submit]').click()
  const push = () =>
    page.waitForResponse((r) => r.url().endsWith('/rpc/push_changes') && r.request().method() === 'POST')
  const snap = (name) => page.screenshot({ path: out + '/' + name + '.png', animations: 'disabled' })
  const settings = () => click('Profil ve ayarlar')
  await page.goto(url + 'kayit')
  await page.getByPlaceholder('Adın ve soyadın').fill('Test Kullanıcısı')
  await page.locator('form input[type=email]').fill(email)
  await page.locator('form input[type=password]').fill(password)
  await submit()
  await page.waitForURL(url + 'eposta-dogrula')
  await page.locator('.verify-code').fill(await otp(email))
  await submit()
  await page.waitForURL(url + 'hesap-hazir')
  check('Signup and OTP via UI', true)
  await page.goto(url)
  await click('Pano oluştur ve başla')
  await click('Kişisel Gelişim')
  for (let i = 0; i < 4; i++) await click('Devam et')
  await click('Panoyu oluştur')
  await page.waitForURL(url + 'pano')
  await page.locator('.matrix').waitFor()
  check('New board', (await page.locator('.cell').count()) === 9)
  await click('Panoyu düzenle')
  const note = drawer.locator('textarea')
  const content = 'a'.repeat(2000) + ' SON KISIM'
  await note.fill(content)
  const saving = push()
  await click('Kaydet')
  const saved = await saving
  check('Save goal response', saved.ok())
  await delay(500)
  await click('Panoyu düzenle')
  const before = (await note.inputValue()).length
  await close()
  await page.reload()
  await page.locator('.matrix').waitFor()
  await click('Panoyu düzenle')
  const after = (await note.inputValue()).length
  check('Note length retained or explicit limit', before === after, { before, after })
  await close()
  await settings()
  const input = page.locator('.avatar-edit input[type=file]')
  await input.setInputFiles({ name: 'invalid.png', mimeType: 'image/png', buffer: Buffer.from('example') })
  await page.getByText('Görsel okunamadı.', { exact: false }).waitFor()
  check('Damaged image rejected', await page.locator('.crop .primary').isDisabled())
  await click('Vazgeç')
  await input.setInputFiles({ name: 'large.png', mimeType: 'image/png', buffer: Buffer.alloc(2097153) })
  check('Oversized image warning', await drawer.locator('[role=alert]').isVisible())
  await input.setInputFiles('apps/app/public/mark-192.png')
  await page.getByLabel('Yakınlaştır').fill('1.5')
  const uploading = push()
  await click('Kırpmayı uygula')
  await uploading
  await page.locator('.avatar-btn img').waitFor()
  await close()
  await page.reload()
  await page.locator('.profile img').waitFor()
  check('Cropped avatar after reload', true)
  await settings()
  await click('Profil fotoğrafı')
  const removing = push()
  await click('Kaldır')
  await removing
  check('Avatar removed in UI', (await page.locator('.avatar-btn img').count()) === 0)
  await click('Hatırlatmalar')
  await page.locator('input[type=time]').fill('')
  const reminders = push()
  await click('Değişiklikleri kaydet')
  const res = await (await reminders).json()
  await delay(450)
  check(
    'Blank reminder time has actionable explanation',
    !!(await drawer.locator('[role=alert]').count()) &&
      (await drawer.locator('[role=alert]').innerText()).includes('saat'),
    res.results[0].status,
  )
  await snap('reminder-empty')
  await close()
  await settings()
  await click('Hesap ve güvenlik')
  await click('Şifreyi değiştir')
  check(
    'Current password autocomplete',
    (await drawer.locator('input').first().getAttribute('autocomplete')) === 'current-password',
    await drawer.locator('input').first().getAttribute('autocomplete'),
  )
  await drawer.locator('input').nth(1).fill('new-example')
  await drawer.locator('input').nth(2).fill('new-other')
  await click('Değişiklikleri kaydet')
  check(
    'Mismatched passwords blocked',
    (await drawer.locator('[role=alert]').innerText()).includes('eşleşmiyor'),
  )
  await drawer.locator('.drawer-foot .secondary').click()
  await click('Hesabı sil')
  check('Deletion disabled until confirmation', await drawer.locator('.drawer-foot .primary').isDisabled())
  await drawer.locator('.drawer-foot .secondary').click()
  await drawer.getByRole('button', { name: /E-posta adresi/ }).click()
  const next = 'test-' + randomUUID() + '@example.com'
  await drawer.locator('input[type=email]').fill(next)
  await click('Doğrulama kodu gönder')
  await drawer.locator('input[placeholder="000000"]').waitFor()
  await drawer.locator('input[placeholder="000000"]').fill(await otp(next))
  await click('Adresi doğrula')
  await drawer.getByText('E-posta adresin güncellendi.').waitFor()
  await close()
  await page.reload()
  await page.locator('.matrix').waitFor()
  await settings()
  await click('Hesap ve güvenlik')
  check('Address after UI reports success', (await drawer.innerText()).includes(next))
} finally {
  await writeFile(out + '/results.json', JSON.stringify(checks, null, 2))
  console.log('Cases', checks.length, 'failed', checks.filter((x) => !x.pass).length)
  await browser.close()
  await server.close()
  if (checks.some((x) => !x.pass)) process.exitCode = 1
}
