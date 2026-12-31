// From repository root after the isolated Astro build (see FRONTEND-TEST-RAPORU.md).
import { chromium } from 'playwright-core'
import { createRequire } from 'node:module'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
const root = 'test-results/frontend-qa'
const channel = process.env.QA_BROWSER || 'chrome'
const out = root + '/' + channel + (process.argv.includes('extra') ? '-extra' : '')
await mkdir(out, { recursive: true })
const web = 'https://mandala.com',
  app = 'https://app.mandala.com',
  guest = 'https://guest.example.test'
const api = 'http://127.0.0.1:59998'
const { build } = createRequire(new URL('../apps/app/package.json', import.meta.url))('vite')
if (process.argv.includes('--build')) {
  for (const enabled of [false, true])
    await build({
      root: resolve('apps/app'),
      envFile: false,
      logLevel: 'error',
      define: {
        'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(enabled ? api : ''),
        'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(enabled ? 'test-only' : ''),
        'import.meta.env.VITE_WEB_URL': JSON.stringify(web),
      },
      build: { outDir: resolve(root, enabled ? 'guest' : 'app'), emptyOutDir: false },
    })
}
const browser = await chromium.launch({ channel, headless: true })
const stats = {
  channel,
  version: browser.version(),
  routes: [],
  checks: [],
  errors: [],
  axe: [],
  missing: [],
}
const save = () => writeFile(out + '/results.json', JSON.stringify(stats, null, 2))
const start = async (width = 390, height = 844, settings = {}) => {
  const ctx = await browser.newContext({
    viewport: { width, height },
    serviceWorkers: 'block',
    locale: 'tr-TR',
    timezoneId: 'Europe/Istanbul',
    ...settings,
  })
  await ctx.route('**/*', async (r) => {
    const request = r.request(),
      { origin, pathname } = new URL(request.url())
    if (origin === api)
      return r.fulfill({
        status: 503,
        headers: { 'access-control-allow-origin': '*' },
        json: { message: 'Offline' },
      })
    if (![web, app, guest].includes(origin)) return r.abort()
    const dir = origin === web ? 'web' : origin === app ? 'app' : 'guest'
    const map = request.isNavigationRequest() && !pathname.endsWith('.jpg') && !pathname.endsWith('.html')
    const f = map ? (dir === 'web' ? pathname.replace(/\/$/, '') + '/index.html' : '/index.html') : pathname
    const path = root + '/' + dir + f
    if (!existsSync(path)) {
      stats.missing.push(dir + f)
      return r.abort()
    }
    return r.fulfill({ path })
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(4200)
  p.on('pageerror', (e) => stats.errors.push([p.url(), e.message]))
  return p
}
const go = async (p, path, origin = app) => {
  await p.goto(origin + path)
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(75)
}
const snap = (p, name, fullPage = false) =>
  p.screenshot({ path: out + '/' + name + '.png', animations: 'disabled', fullPage })
const btn = (p, name) => p.getByRole('button', { name, exact: true }).first()
const click = (p, name) => btn(p, name).click()
const check = (label, condition, info = null) => {
  stats.checks.push({ label, pass: Boolean(condition), info })
  if (!condition) console.log('FAIL', label, info)
}
const scenario = async (label, fn) => {
  try {
    await fn()
  } catch (e) {
    console.log('STOP', label, e.message.slice(0, 290))
    stats.errors.push([label, e.message.slice(0, 300)])
  }
  await save()
}
const audit = async (p, label) => {
  const axePath = root + '/node_modules/axe-core/axe.min.js'
  if (!existsSync(axePath)) return
  await p.addScriptTag({ path: axePath })
  const issues = await p.evaluate(async () =>
    (
      await window.axe.run(document, {
        runOnly: {
          type: 'tag',
          values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'],
        },
      })
    ).violations.map((v) => ({
      id: v.id,
      n: v.nodes.length,
      impact: v.impact,
      examples: v.nodes.slice(0, 4).map((i) => [i.target.join(), i.failureSummary]),
    })),
  )
  stats.axe.push({ label, issues })
}
const state = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('mandala-v3')))
const inject = async (p, data) => {
  await p.evaluate((d) => localStorage.setItem('mandala-v3', JSON.stringify(d)), data)
  await p.reload()
  await p.waitForTimeout(260)
}
const account = [
  '/giris',
  '/kayit',
  '/eposta-dogrula',
  '/hesap-hazir',
  '/sifremi-unuttum',
  '/sifre-baglantisi',
  '/sifre-sifirla',
  '/sifre-yenilendi',
  '/baglanti-suresi-doldu',
]
const main = ['/', '/pano', '/bugun', '/analizler', '/kurulum']
const widths = [
  [320, 568],
  [390, 844],
  [768, 1024],
  [844, 390],
  [1366, 768],
  [1920, 1080],
]
async function matrix() {
  const p = await start()
  for (const [origin, paths] of [
    [web, ['/', '/gizlilik/', '/kullanim/', '/404.html']],
    [app, [...account, ...main, '/olmayan']],
    [guest, ['/', '/giris', '/kayit', '/pano?ornek=1', '/kurulum?ornek=3']],
  ]) {
    for (const path of paths) {
      await go(p, path, origin)
      const route =
        (origin === web ? 'web' : origin === app ? 'app' : 'guest') +
        '-' +
        (path.slice(1).replace(/[/?=]/g, '') || 'home')
      for (const [width, height] of widths) {
        await p.setViewportSize({ width, height })
        await p.waitForTimeout(95)
        await p.evaluate(async () => {
          await document.fonts.ready
          await Promise.all(
            document
              .getAnimations()
              .filter((a) => a.effect?.getTiming()?.iterations === 1)
              .map((a) => a.finished.catch(() => {})),
          )
        })
        const metrics = await p.evaluate(() => {
          const doc = document.documentElement
          const els = [...document.querySelectorAll('a,button,input,summary,h1,h2,select,textarea')].filter(
            (e) => e.getBoundingClientRect().width > 0,
          )
          const id = (e) => [e.className, e.getAttribute('aria-label') || e.textContent.slice(0, 30)]
          const outside = els
            .filter((e) => {
              const r = e.getBoundingClientRect()
              return (
                (r.x < -2 || r.right > innerWidth + 2) &&
                !e.closest('.look-fan,.calendar-scroll,.canvas-wrap')
              )
            })
            .map(id)
          const clip = els
            .filter(
              (e) =>
                e.scrollWidth > e.clientWidth + 3 &&
                e.clientWidth &&
                e.tagName !== 'INPUT' &&
                e.tagName !== 'TEXTAREA',
            )
            .map(id)
          return {
            width: innerWidth,
            overflow: doc.scrollWidth - innerWidth,
            heading: document.querySelectorAll('h1').length,
            content: document.body.innerText.trim().length,
            title: document.title,
            outside,
            clip,
          }
        })
        stats.routes.push({ route, height, ...metrics })
        if (metrics.overflow > 1 || metrics.outside.length || !metrics.content)
          console.log(route, width, metrics.overflow, metrics.outside.slice(0, 2))
        if ([320, 390, 1366].includes(width)) await snap(p, route + '-' + width)
        if (
          width === 390 &&
          [
            'web-home',
            'web-gizlilik',
            'app-home',
            'app-pano',
            'app-bugun',
            'app-analizler',
            'app-kurulum',
            'guest-giris',
            'guest-kayit',
            'guest-home',
            'guest-panoornek1',
          ].includes(route)
        )
          await audit(p, route)
      }
      await save()
    }
  }
  await p.context().close()
}
async function redirects() {
  const p = await start()
  for (const path of [...account, ...main]) {
    const old = account.includes(path) ? path : '/app' + (path === '/' ? '' : path)
    await p.goto(web + old + '?source=qa#section', { waitUntil: 'commit' })
    await p.waitForURL(app + path + '?source=qa#section')
    check('Redirect ' + old, p.url() === app + path + '?source=qa#section')
  }
  for (const [hash, target] of [
    ['veriler', 'gizlilik'],
    ['kullanim', 'kullanim'],
  ]) {
    await p.goto(web + '/#' + hash, { waitUntil: 'commit' })
    await p.waitForURL(web + '/' + target + '/')
    check('Hash ' + hash, true)
  }
  await go(p, '/app/login/?a=1#start')
  check('App alias', p.url() === app + '/giris?a=1#start')
  await p.context().close()
}
async function landing() {
  const p = await start(390, 844, { hasTouch: true, isMobile: true })
  await go(p, '/', web)
  await p.locator('.mobile-menu summary').tap()
  await p.locator('.mobile-menu a[href="#ornek"]').tap()
  check(
    'Mobile anchor closes menu',
    !(await p.locator('.mobile-menu').evaluate((e) => e.open)) && p.url().endsWith('#ornek'),
  )
  await p.locator('astro-island[ssr]:has(.sample)').waitFor({ state: 'detached' })
  for (let i = 0; i < 3; i++) {
    await p.locator('select').selectOption(String(i))
    const name = await p.locator('.sample-grid strong').first().textContent()
    await p.locator('.sample-grid:not(.sample-actions) button').last().tap()
    await p.locator('.sample-actions button').last().tap()
    check('Sample single mark ' + i, (await p.locator('.sample [role=status]').innerText()).startsWith('1 /'))
    const link = await p.locator('.sample .quiet-action').getAttribute('href')
    const other = await p.context().newPage()
    await other.goto(link)
    check('Template transfer ' + i, (await other.locator('.step input').first().inputValue()) === name, name)
    await other.close()
  }
  for (const el of await p.locator('#sss summary').all()) {
    await el.tap()
    check('FAQ ' + (await el.innerText()), (await p.locator('#sss details[open]').count()) === 1)
  }
  await p.locator('.look-options').scrollIntoViewIfNeeded()
  await p.locator('astro-island[ssr]:has(.look-options)').waitFor({ state: 'detached' })
  for (const button of await p.locator('.look-options button').all()) {
    await button.tap()
    const href = await p.locator('.looks .quiet-action').getAttribute('href')
    const other = await p.context().newPage()
    await other.goto(href)
    check(
      'Theme ' + (await button.innerText()),
      (await other.locator('.app').getAttribute('data-theme')) === new URL(href).searchParams.get('tema'),
    )
    await other.close()
  }
  await p.context().close()
}
async function editing() {
  const p = await start(1366, 768)
  await go(p, '/')
  const data = await state(p)
  delete data.board.sample
  await inject(p, data)
  await click(p, 'Panom')
  await p.locator('.core .sub').first().focus()
  await p.keyboard.press('Enter')
  await p.locator('.focused').waitFor()
  const focus = () => p.evaluate(() => [document.activeElement.tagName, document.activeElement.className])
  check(
    'Opening 3x3 keeps keyboard focus inside grid',
    (await p.locator('.matrix :focus').count()) > 0,
    await focus(),
  )
  await p.locator('.action').first().click()
  await p.locator('.drawer textarea').fill('İlk düzenleme')
  await p.keyboard.press('Escape')
  check('Escape protects edits', (await p.locator('.decision').count()) === 1)
  await p.keyboard.press('Escape')
  check(
    'Second Escape cancels discard',
    (await p.locator('.decision').count()) === 0 && (await p.locator('.drawer').count()) === 1,
  )
  await p.goBack()
  await p.waitForTimeout(350)
  check(
    'Browser Back protects edits',
    (await p.locator('.decision').count()) > 0 || (await p.locator('.drawer textarea').count()) > 0,
    p.url(),
  )
  await go(p, '/pano')
  await p.locator('.action').first().click()
  await p.locator('.drawer textarea').fill('Yeni açıklama')
  await click(p, 'Kareyi temizle')
  await p.locator('.drawer-head button').click()
  check(
    'Only one confirmation visible',
    (await p.locator('.decision').count()) <= 1,
    await p.locator('.decision').count(),
  )
  await snap(p, 'decisions')
  await go(p, '/pano')
  await p.locator('.core .sub').first().click()
  await p.locator('.action').first().click()
  await p.locator('.drawer textarea').fill('Kaydedilmedi')
  await p.locator('.drawer-foot .secondary').click()
  check('Cancel asks for dirty edit confirmation', (await p.locator('.decision').count()) > 0)
  await go(p, '/pano')
  await p.locator('.cell').first().focus()
  const steps = await p.evaluate(() => {
    const els = [...document.querySelectorAll('.cell')]
    const rows = els.map((e) => [e.getBoundingClientRect().y, e.getBoundingClientRect().x])
    return rows
      .map(([y, x], idx) => ({ idx, y, x }))
      .sort((a, b) => a.y - b.y || a.x - b.x)
      .map((c) => c.idx)
  })
  let ok = true
  for (let i = 0; i < 9; i++) {
    await p
      .locator('.cell')
      .nth(steps[i * 9])
      .focus()
    for (let j = 1; j < 9; j++) {
      await p.keyboard.press('ArrowRight')
      if (
        !(await p
          .locator('.cell')
          .nth(steps[i * 9 + j])
          .evaluate((e) => e === document.activeElement))
      )
        ok = false
    }
  }
  check('9x9 all 72 rightward keyboard transitions', ok)
  await p.keyboard.press('Control+k')
  const search = p.getByLabel('Arama', { exact: true })
  await search.fill('İLETİŞİM')
  check('Turkish I search', (await p.locator('.drawer .menu button').count()) > 0)
  await search.fill('xyZxyZ')
  check('No results', await btn(p, 'Aramayı temizle').isVisible())
  await click(p, 'Aramayı temizle')
  check('Search reset', (await search.inputValue()) === '')
  await p.keyboard.press('Escape')
  await click(p, 'Genişlet')
  await p.keyboard.press('Escape')
  check('Full screen Escape', await btn(p, 'Genişlet').isVisible())
  await p.context().close()
}
async function localData() {
  for (const raw of ['{', '{}']) {
    const p = await start()
    await go(p, '/')
    const before = stats.errors.length
    await p.evaluate((value) => localStorage.setItem('mandala-v3', value), raw)
    await p.reload()
    await p.waitForTimeout(350)
    const errors = stats.errors.splice(before)
    check(
      'Corrupt cache ' + raw + ' renders recovery',
      !!(await p.locator('body').innerText()).trim(),
      errors,
    )
    check(
      'Corrupt cache ' + raw + ' retained for recovery',
      (await p.evaluate(() => localStorage.getItem('mandala-v3'))) === raw,
    )
    await p.context().close()
  }
  const p = await start()
  await go(p, '/bugun')
  const initial = await state(p)
  delete initial.board.sample
  await inject(p, initial)
  await p.locator('details.daily summary').filter({ hasText: 'Günün notu' }).click()
  await p.locator('textarea').fill('Birinci not')
  await p.reload()
  check('Day note reload', (await p.locator('.note-excerpt').textContent()) === 'Birinci not')
  await p.locator('.day-strip button').first().click()
  check('New day separate note', (await p.locator('textarea').inputValue()) === '')
  await p.locator('button[aria-label="Sonraki hafta"]').click()
  check(
    'Future checks disabled',
    (await p.locator('.task-row .checkbox:enabled').count()) === 0 &&
      (await p.locator('.task-row .checkbox').count()) > 0,
  )
  await p.goto(app + '/')
  await click(p, 'Pano seçenekleri')
  const upload = p.locator('.menu input[type=file]')
  const send = (buffer) => upload.setInputFiles({ name: 'pano.json', mimeType: 'application/json', buffer })
  await send(Buffer.alloc(5000001))
  check(
    '5MB upload boundary rejection',
    (await p.locator('.drawer [role=alert]').innerText()).includes('5 MB'),
  )
  const backup = structuredClone(initial.board)
  backup.branches[0].actions[0].logs = ['2024-02-30']
  await send(Buffer.from(JSON.stringify(backup)))
  await p.locator('.drawer [role=alert]').filter({ hasText: 'Geçerli' }).waitFor()
  check('Impossible date rejected', true)
  const empty = structuredClone(initial.board)
  for (const b of empty.branches) {
    b.name = ''
    for (const a of b.actions) {
      a.name = ''
      a.logs = []
    }
  }
  await send(Buffer.from(JSON.stringify(empty)))
  await p.waitForTimeout(300)
  if (await btn(p, 'Geri yüklemeyi incele').isVisible()) {
    await click(p, 'Geri yüklemeyi incele')
    await p.locator('.step input[type=checkbox]').check()
    check('Backup missing all branches and actions blocked', await btn(p, 'Panoyu oluştur').isDisabled())
    await snap(p, 'empty-backup', true)
    if (await btn(p, 'Panoyu oluştur').isEnabled()) {
      await click(p, 'Panoyu oluştur')
      await p.locator('.matrix').waitFor()
      check(
        'Restored board has named actions',
        (await state(p)).board.branches.some((b) => b.actions.some((a) => a.name)),
      )
    }
  } else check('Empty board prevented', true)
  await p.context().close()
}
async function auth() {
  const p = await start(320, 568)
  const submit = () => p.locator('form [type=submit]').click()
  await go(p, '/kayit', guest)
  await submit()
  check('Missing name', (await p.locator('[role=alert]').innerText()).includes('Adını'))
  await p.getByPlaceholder('Adın ve soyadın').fill('Örnek Kişi')
  await p.locator('input[type=email]').fill('deneme@')
  await submit()
  check('Invalid email', (await p.locator('[role=alert]').innerText()).includes('Geçerli'))
  await p.locator('input[type=email]').fill('qa@example.invalid')
  await p.locator('input[type=password]').fill('abc')
  await submit()
  check('Short password', (await p.locator('[role=alert]').innerText()).includes('8'))
  await click(p, 'Şifreyi göster')
  check('Reveal password', (await p.locator('.pass input').getAttribute('type')) === 'text')
  await click(p, 'Şifreyi gizle')
  await go(p, '/eposta-dogrula', guest)
  await p.locator('.verify-code').fill('abc12')
  check('OTP non-digits stripped', (await p.locator('.verify-code').inputValue()) === '12')
  await snap(p, 'otp-empty', true)
  check(
    'Missing address has visible matching instructions',
    !(
      (await p.locator('body').innerText()).includes('Aşağıdan') &&
      !(await p.locator('input[type=email]').count())
    ),
  )
  await go(p, '/sifre-baglantisi', guest)
  await snap(p, 'recovery-empty', true)
  check('Resend unavailable without email', await btn(p, 'Tekrar gönder').isDisabled())
  await p.goto(guest + '/sifre-sifirla', { waitUntil: 'commit' })
  await p.waitForURL(guest + '/baglanti-suresi-doldu')
  check('Recovery without session redirects', p.url().endsWith('/baglanti-suresi-doldu'))
  await p.goto(guest + '/hesap-hazir', { waitUntil: 'commit' })
  await p.waitForURL(guest + '/giris')
  check('Ready without session redirects', p.url().endsWith('/giris'))
  await go(p, '/giris', guest)
  await p.locator('input[type=email]').fill('qa@example.invalid')
  await p.locator('input[type=password]').fill('Example-password-123')
  await submit()
  await p.locator('[role=alert]').waitFor({ timeout: 15000 })
  check('Login failure leaves retry button', await p.locator('form button[type=submit]').isEnabled())
  await p.context().close()
}
async function theme() {
  const p = await start(390, 844)
  await go(p, '/kurulum?tema=night', guest)
  await click(p, 'Tema')
  await click(p, 'Sakura')
  await snap(p, 'theme-guest')
  await p.locator('.drawer-head button').click()
  check(
    'Guest can change suggested setup theme',
    (await p.locator('.app').getAttribute('data-theme')) === 'sakura',
    await p.locator('.app').getAttribute('data-theme'),
  )
  await go(p, '/kurulum?ornek=999', guest)
  check('Invalid sample fallback', (await p.locator('.picks').count()) === 1)
  await go(p, '/kurulum?ornek=2', guest)
  await p.locator('.step input').first().fill('İlk taslak')
  await click(p, 'Kurulumu kapat')
  await go(p, '/kurulum?ornek=1', guest)
  if (await btn(p, 'Taslağı sil ve baştan başla').isVisible()) {
    await click(p, 'Taslağı sil ve baştan başla')
    await click(p, 'Taslağı sil')
    await p.waitForTimeout(250)
    check(
      'Requested template after discarding draft',
      (await p.locator('.step input').first().isVisible()) &&
        (await p.locator('.step input').first().inputValue()) === 'Kişisel Gelişim',
    )
  }
  await p.context().close()
}
async function stress() {
  const p = await start(320, 568)
  await go(p, '/')
  const d = await state(p)
  delete d.board.sample
  d.board.name = 'ÇokUzunBirAnaHedefAdı'.repeat(3).slice(0, 60)
  d.profile.name = 'A'.repeat(42)
  for (const b of d.board.branches) {
    b.name = 'W'.repeat(60)
    for (const a of b.actions) a.name = 'W'.repeat(60)
  }
  await p.evaluate(() =>
    localStorage.setItem('mandala-display-v1', JSON.stringify({ large: true, compact: true })),
  )
  await inject(p, d)
  for (const path of ['/', '/pano', '/bugun', '/analizler']) {
    await go(p, path)
    await p.waitForTimeout(300)
    const metrics = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
    check('Long labels fit ' + path, metrics[0] <= metrics[1], metrics)
    await snap(p, 'long-' + (path.slice(1) || 'home'))
  }
  await click(p, 'Profil ve ayarlar')
  await snap(p, 'long-settings')
  await p.context().close()
}
async function device() {
  const p = await start(844, 390, { isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
  await go(p, '/pano')
  const count = () => p.locator('.cell').count()
  check('Landscape automatic layout', (await count()) === 81)
  await p.setViewportSize({ width: 390, height: 844 })
  await p.waitForTimeout(350)
  const info = await p
    .locator('.canvas-wrap')
    .evaluate((e) => [e.clientWidth, e.scrollWidth, e.querySelectorAll('.cell').length])
  await snap(p, 'portrait-after-rotation')
  await p.reload()
  await p.locator('.cell').first().waitFor()
  await snap(p, 'portrait-fresh')
  check('Rotation respects automatic layout', info[2] === (await count()), {
    rotated: info,
    fresh: await count(),
  })
  await click(p, 'Pano araçları')
  await click(p, '9×9')
  await p.reload()
  check('Manual view resets on reload with Automatic', (await count()) === 9)
  await click(p, 'Profil ve ayarlar')
  await click(p, 'Görünüm')
  await p.getByRole('combobox', { name: 'Varsayılan pano' }).click()
  await p.getByRole('option', { name: '9×9' }).click()
  await p.getByLabel('Sistem temasını takip et').check()
  await p.emulateMedia({ colorScheme: 'dark' })
  await p.waitForTimeout(500)
  check('System theme responds', (await p.locator('.app').getAttribute('data-theme')) === 'night')
  await p.locator('.drawer-head button').click()
  check('Default board applied immediately', (await count()) === 81, await count())
  await p.reload()
  await p.locator('.matrix').waitFor()
  check('Default board persisted', (await count()) === 81)
  await p.emulateMedia({ media: 'print' })
  check('Print board hides navigation', !(await p.locator('header').isVisible()))
  await p.emulateMedia({ media: 'screen' })
  await go(p, '/analizler')
  const period = p.getByRole('combobox', { name: 'Analiz dönemi' })
  await period.click()
  await p.getByRole('option', { name: 'Özel tarih' }).click()
  const inputs = p.locator('input[type=date]')
  await inputs.first().fill('2024-01-01')
  await inputs.last().fill('2024-12-31')
  check(
    '366-day custom analytics',
    (await p.locator('[role=alert]').count()) === 0 &&
      (await p.locator('.stats strong').nth(1).innerText()).includes('366'),
  )
  await inputs.last().fill('2025-01-01')
  check('367-day period rejected', (await p.locator('[role=alert]').count()) === 1)
  await inputs.first().fill('2025-02-01')
  check('Inverted period rejected', (await p.locator('[role=alert]').count()) === 1)
  await period.click()
  await p.keyboard.press('Home')
  await p.keyboard.press('Enter')
  const file = p.waitForEvent('download')
  await click(p, 'Günlük raporu indir (CSV)')
  const rows = (await readFile(await (await file).path(), 'utf8')).trim().split('\n')
  const total = rows.slice(1).reduce((acc, line) => acc + Number(line.split(',')[1]), 0)
  check(
    'CSV has 7 dates and exact total',
    rows.length === 8 && total === Number(await p.locator('.stats strong').first().innerText()),
    total,
  )
  await p.context().close()
}
async function themeAudit() {
  const p = await start(390, 844)
  for (const name of ['ink', 'night', 'forest', 'fuji', 'sakura', 'mono']) {
    await go(p, '/kurulum?tema=' + name, guest)
    await p.waitForTimeout(300)
    await audit(p, 'setup-' + name)
    await snap(p, 'setup-' + name)
  }
  await p.context().close()
}
async function docs() {
  const p = await start(1366, 768)
  await go(p, '/', web)
  for (const link of ['#ornek', '#neden', '#nasil', '#temalar', '#sss']) {
    await p.locator('.links a[href="' + link + '"]').click()
    await p.waitForTimeout(700)
    const y = await p.locator(link).evaluate((e) => e.getBoundingClientRect().top)
    check('Section anchor ' + link, y >= -1 && y < 700, Math.round(y))
  }
  const sitemap = await readFile(root + '/web/sitemap.xml', 'utf8')
  check('Sitemap has public info pages', sitemap.includes('/gizlilik/') && sitemap.includes('/kullanim/'))
  await go(p, '/gizlilik/', web)
  await snap(p, 'privacy')
  await go(p, '/kullanim/', web)
  await snap(p, 'terms')
  await p.context().close()
  const noJs = await start(390, 844, { javaScriptEnabled: false })
  await noJs.goto(web)
  check(
    'Landing without scripts',
    (await noJs.locator('h1').isVisible()) && (await noJs.locator('.access a').count()) === 2,
  )
  await noJs.goto(app + '/giris')
  check('No-script app provides fallback', !!(await noJs.locator('body').innerText()).trim())
  await noJs.context().close()
}
async function dates() {
  const p = await start(390, 844)
  await go(p, '/kurulum', guest)
  await click(p, 'Devam et')
  await p.locator('.step input').first().fill('   ')
  check('Whitespace rejected', await btn(p, 'Devam et').isDisabled())
  await p.locator('.step input').first().fill('Okuma')
  await click(p, 'Özel tarih')
  const date = p.locator('.step input[type=date]')
  await date.first().fill('2024-02-29')
  await date.last().fill('2024-02-28')
  check('Inverted goal dates blocked', await btn(p, 'Devam et').isDisabled())
  await date.last().fill('2024-02-29')
  check('Single leap day allowed', await btn(p, 'Devam et').isEnabled())
  await click(p, 'Devam et')
  await p.getByLabel('Alt hedef 1', { exact: true }).fill('Kitap')
  await click(p, 'Devam et')
  await p.getByLabel('Eylem adı', { exact: true }).fill('Oku')
  const combo = p.getByRole('combobox', { name: 'Ne sıklıkla yapacaksın?' })
  await combo.click()
  await p.getByRole('option', { name: /Haftalık tekrar/ }).click()
  const n = p.locator('.step input[type=number]')
  for (const val of ['0', '-1', '1.5', '8', '7']) {
    await n.fill(val)
    check('Weekly count ' + val, (await btn(p, 'Devam et').isEnabled()) === (val === '7'))
  }
  await combo.click()
  await p.getByRole('option', { name: /Toplam tekrar/ }).click()
  await n.fill('2')
  check('Two marks in single day rejected', await btn(p, 'Devam et').isDisabled())
  await n.fill('1')
  await click(p, 'Devam et')
  await click(p, 'Kaydet ve devam et')
  await p.waitForURL(guest + '/kayit')
  check('Guest plan asks for signup', true)
  await p.context().close()
}
try {
  for (const [key, fn] of Object.entries({
    matrix,
    redirects,
    landing,
    editing,
    localData,
    auth,
    theme,
    stress,
    device,
    themeAudit,
    docs,
    dates,
  })) {
    if (process.argv.length === 2 || process.argv.includes(key) || process.argv.includes('all'))
      await scenario(key, fn)
  }
} finally {
  await save()
  await browser.close()
  const failed = stats.checks.filter((x) => !x.pass).length
  console.log(
    'Layouts',
    stats.routes.length,
    'checks',
    stats.checks.length,
    'failed',
    failed,
    'errors',
    stats.errors,
    'missing',
    stats.missing.slice(0, 5),
  )
  if (failed || stats.errors.length || stats.missing.length) process.exitCode = 1
}
