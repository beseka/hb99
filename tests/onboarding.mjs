// Run with pnpm test:onboarding. An isolated Vite server and mocked Supabase
// responses exercise the real client without accessing a project or Google.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { chromium } from 'playwright-core'
import { fileURLToPath } from 'node:url'

const app = new URL('../apps/app/', import.meta.url)
const { createServer } = createRequire(app.href)('vite')
const api = 'http://127.0.0.1:59998'
const server = await createServer({
  root: fileURLToPath(app),
  envFile: false,
  define: {
    'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(api),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('test-only'),
  },
  server: { host: '127.0.0.1', port: 5197, strictPort: false },
})
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const user = {
  id: 'ad223363-d748-469c-970f-433953068bd4',
  email: 'sample@example.invalid',
  user_metadata: { full_name: 'Deniz Örnek' },
  app_metadata: { provider: 'google' },
  aud: 'authenticated',
}
const session = {
  user,
  access_token: 'mock-session',
  refresh_token: 'mock-refresh',
  expires_in: 3600,
  token_type: 'bearer',
}
const profile = {
  id: user.id,
  display_name: 'Kullanıcı',
  avatar_path: '',
  week_starts_monday: true,
  motion: true,
  appearance: 'ink',
  timezone: 'Europe/Istanbul',
}
let board = null,
  creates = 0,
  archiveFails = false,
  boardFails = false
const errors = []
try {
  await server.listen()
  const url = server.resolvedUrls.local[0]
  const page = await browser.newPage({ viewport: { width: 390, height: 850 } })
  page.setDefaultTimeout(6500)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/*', async (route) => {
    const request = route.request()
    const { origin, pathname } = new URL(request.url())
    if (origin === new URL(url).origin) return route.continue()
    if (origin !== api) return route.abort()
    const json = (data) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(data) })
    const failure = () => route.fulfill({ status: 403, json: { message: 'Unavailable', code: '42501' } })
    if (pathname === '/auth/v1/user') return json(user)
    if (pathname === '/auth/v1/authorize') {
      const params = new URL(request.url()).searchParams
      const back = new URL(params.get('redirect_to'))
      assert.equal(back.origin, new URL(url).origin)
      assert.equal(params.get('provider'), 'google')
      back.searchParams.set('code', 'mock-google-callback')
      return route.fulfill({ status: 302, headers: { location: back.href } })
    }
    if (pathname === '/auth/v1/signup') return json(session)
    if (pathname === '/auth/v1/token') return json(session)
    if (pathname === '/rest/v1/profiles') return json([profile])
    if (pathname === '/rest/v1/reminder_settings') return json([])
    if (pathname === '/rest/v1/rpc/get_archives') return archiveFails ? failure() : json([])
    if (pathname === '/rest/v1/rpc/get_board') return boardFails ? failure() : json(board)
    if (pathname === '/rest/v1/rpc/create_board') {
      creates++
      const { p_payload, p_replace_existing } = request.postDataJSON()
      if (p_replace_existing || board) errors.push('Unexpected overwrite')
      board = p_payload
      return json(board)
    }
    errors.push(pathname)
    return route.abort()
  })
  const button = (name) => page.getByRole('button', { name, exact: true })
  const start = button('Pano oluştur ve başla')
  const freeStart = url + 'kurulum?basla=1'
  const next = () => button('Devam et').click()
  const noBoard = async () => {
    await start.waitFor()
    assert.equal(await page.locator('.overview,.bottom-grid,nav').count(), 0)
    assert.equal(await page.locator('.hero button, .hero p').count(), 0)
    assert.equal(await page.locator('.first-board .mini i').count(), 81)
    assert.equal(await page.locator('.first-board .create-icon svg').count(), 1)
    assert.deepEqual(await page.locator('.first-board + .welcome-steps h2').allTextContents(), [
      'Ana hedefini yaz',
      'Alt hedeflere böl',
      'Eylemlerini planla',
    ])
    assert.equal(await page.getByText(/Misafir/).count(), 0)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  const finishSetup = async () => {
    await start.click()
    await page.locator('.picks button').nth(1).click()
    for (let i = 0; i < 4; i++) await next()
  }
  await page.goto(url)
  await noBoard()
  await page.screenshot({
    path: 'test-results/first-board-mobile.png',
    fullPage: true,
    animations: 'disabled',
  })
  for (const width of [320, 768, 820, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await noBoard()
  }
  await page.screenshot({ path: 'test-results/first-board-desktop.png' })
  await button('Örneği incele').click()
  await page.locator('.sample-page').waitFor()
  assert.equal(await page.locator('.cell').count(), 81)
  assert.equal(await button('Panoyu düzenle').count(), 0)
  await page.locator('.core .sub').first().click()
  assert.equal(await page.locator('.focused .cell').count(), 9)
  await button('20 sayfa kitap oku').click()
  await page.getByRole('dialog', { name: 'Örnek eylem' }).waitFor()
  assert.equal(await page.locator('.drawer input, .drawer textarea').count(), 0)
  await button('Kapat').click()
  await button('Tüm pano').click()
  await button('Geri').click()
  await noBoard()
  assert.equal(creates, 0)
  await page.setViewportSize({ width: 390, height: 850 })
  await button('Örneği incele').click()
  await page.locator('.sample-page').waitFor()
  await page.reload()
  await button('Şablonu kullan').waitFor()
  await page.screenshot({ path: 'test-results/first-board-sample.png', animations: 'disabled' })
  await button('Şablonu kullan').click()
  assert.equal(await page.locator('.step input').first().inputValue(), 'Kişisel Gelişim')
  await button('Kurulumu kapat').click()
  await noBoard()
  await button('Giriş yap').click()
  await button('Google ile devam et').click()
  await button('Profil ve ayarlar').waitFor()
  await noBoard()
  assert.match(await page.locator('h1').innerText(), /Deniz/)
  await page.goto(freeStart)
  await page.waitForURL(url)
  await noBoard()
  assert.equal(await page.locator('.setup').count(), 0)
  assert.equal(creates, 0)
  const leaveTestSession = async () => {
    await page.evaluate(() => localStorage.clear())
    await page.goto(url)
    await button('Giriş yap').waitFor()
  }
  await leaveTestSession()
  await page.goto(freeStart)
  await page.waitForURL(url + 'kurulum')
  await page.locator('.setup').waitFor()
  await button('Sıfırdan başla').click()
  await next()
  await page.locator('.step input').first().fill('Yeni rutinler')
  await next()
  await page.getByLabel('Alt hedef 1', { exact: true }).fill('Okuma')
  await page.getByLabel('Alt hedef 3', { exact: true }).fill('Spor')
  await next()
  const actionName = page.getByLabel('Eylem adı', { exact: true })
  const nextBranch = button('Sonraki alt hedef')
  const nextSquare = button('Sonraki boş kare')
  await actionName.fill('Kitap seç')
  await nextSquare.click()
  for (let i = 2; i <= 8; i++) {
    await actionName.fill('Okuma ' + i)
    if (i < 8) await actionName.press('Enter')
  }
  assert.equal(await nextSquare.count(), 0)
  await nextBranch.click()
  assert.equal(await page.locator('.preview-grid .center').textContent(), 'Spor')
  assert.equal(await actionName.evaluate((input) => input === document.activeElement), true)
  await actionName.fill('Yürüyüş')
  await page.getByRole('combobox', { name: 'Alt hedef' }).click()
  await page.getByRole('option', { name: /Okuma/ }).click()
  assert.equal(await actionName.inputValue(), 'Kitap seç')
  await actionName.press('Enter')
  assert.equal(await page.locator('.preview-grid .center').textContent(), 'Spor')
  assert.equal(await actionName.inputValue(), '')
  for (let i = 2; i <= 8; i++) {
    await actionName.fill('Spor ' + i)
    await actionName.press('Enter')
  }
  assert.equal(await nextBranch.count(), 0)
  assert.equal(await nextSquare.count(), 0)
  assert.equal(await actionName.inputValue(), 'Spor 8')
  await next()
  await page.locator('.review p').filter({ hasText: '2 alt hedef · 16 eylem' }).waitFor()
  await leaveTestSession()
  await finishSetup()
  assert.equal(await page.locator('.replacing').count(), 0)
  assert.equal(creates, 0)
  await button('Kaydet ve devam et').click()
  await page.waitForURL(url + 'kayit')
  await button('Ücretsiz kayıt ol').click()
  await page.getByRole('alert').filter({ hasText: 'Adını' }).waitFor()
  await page.getByPlaceholder('Adın ve soyadın').fill('Deniz Örnek')
  await page.locator('form input[type=email]').fill(user.email)
  await page.locator('form input[type=password]').fill('mock-only-pass')
  await button('Ücretsiz kayıt ol').click()
  await page.waitForURL(url + 'pano')
  await page.locator('.board-title').waitFor()
  assert.equal(creates, 1)
  assert.equal(board.branches.length, 8)
  assert.equal(await page.locator('.cell').count(), 9)
  await page.locator('.core .sub').first().click()
  await button('20 sayfa kitap oku').waitFor()
  await button('Geri').click()
  await page.evaluate(() => localStorage.setItem('mandala-display-v1', JSON.stringify({ home: 'Panom' })))
  await page.goto(freeStart)
  await page.waitForURL(url)
  await page.locator('.overview').waitFor()
  assert.equal(await page.locator('.setup, .board-title').count(), 0)
  assert.equal(creates, 1)
  await page.reload()
  await page.waitForURL(url + 'pano')
  await page.evaluate(() => localStorage.removeItem('mandala-display-v1'))
  await page.goto(url + 'kurulum?tema=night')
  await page.waitForURL(url + 'pano')
  await page.locator('.board-title').waitFor()
  assert.equal(await page.locator('.setup').count(), 0)
  assert.equal(creates, 1)
  if (await page.locator('.tools-toggle').isVisible()) await button('Pano araçları').click()
  await button('3×3').click()
  await page.waitForTimeout(300)
  await page.screenshot({ path: 'test-results/updated-board.png' })
  await page.locator('.cell').first().focus()
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('.cell:focus').getAttribute('aria-label'), 'Farkındalık')
  await page.locator('nav button').nth(2).click()
  const flexible = page.locator('details.daily').filter({ hasText: 'Esnek eylemler' })
  assert.equal(await flexible.evaluate((d) => d.open), false)
  await flexible.locator('summary').first().click()
  assert.equal(await flexible.locator('details').count(), 0)
  assert.equal(await page.locator('.day-options').count(), 0)
  await flexible.locator('.task-link').first().click()
  await page.locator('.drawer input').first().waitFor()
  await button('Vazgeç').click()
  assert.equal(await page.locator('.daily').first().locator('.task-row').count(), 3)
  await page.getByText('Günün notu', { exact: true }).click()
  await page.getByLabel('Günün notu').fill('Deneme')
  await page.reload()
  await page.getByText('Günün notu', { exact: true }).click()
  assert.equal(await page.getByLabel('Günün notu').inputValue(), 'Deneme')
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(300)
  await page.screenshot({ path: 'test-results/updated-today.png' })
  await page.goto(url + 'olmayan-sayfa')
  await page.getByText(/Sayfa bulunamadı/).waitFor()
  await page.goto(url)
  await page.locator('.overview').waitFor()
  await page.waitForTimeout(320)
  await page.screenshot({ path: 'test-results/updated-home.png' })
  assert.match(await page.locator('h1').innerText(), /Deniz/)
  assert.equal(await start.count(), 0)
  board = null
  archiveFails = true
  await page.reload()
  await noBoard()
  assert.match(await page.locator('h1').innerText(), /Deniz/)
  boardFails = true
  await page.reload()
  await button('Tekrar dene').waitFor()
  assert.equal(await start.count(), 0)
  archiveFails = boardFails = false
  profile.display_name = 'Barış Örnek'
  await button('Tekrar dene').click()
  await noBoard()
  assert.match(await page.locator('h1').innerText(), /Barış/)
  await button('Örneği incele').click()
  await button('Şablonu kullan').click()
  for (let i = 0; i < 3; i++) await next()
  await button('Panoyu oluştur').click()
  await page.waitForURL(url + 'pano')
  assert.equal(creates, 2)
  assert.equal(board.name, 'Kişisel Gelişim')
  assert.ok(!board.sample)
  assert.ok(board.branches.every((branch) => branch.actions.every((action) => action.logs.length === 0)))
  const saveGuestWithGoogle = async () => {
    await leaveTestSession()
    await finishSetup()
    await button('Kaydet ve devam et').click()
    await button('Google ile devam et').click()
    await page.waitForURL(url + 'pano')
    await page.locator('.board-title').waitFor()
  }
  await saveGuestWithGoogle()
  assert.equal(creates, 2, 'A guest draft cannot replace an existing board')
  board = null
  await saveGuestWithGoogle()
  assert.equal(creates, 3, 'Guest draft persists across OAuth redirect')
  assert.deepEqual(errors, [])
  console.log(
    'Guest setup, signup, Google redirect, identity, existing board, archive failure, retry and first board passed',
  )
} finally {
  await browser.close()
  await server.close()
}
