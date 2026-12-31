// Run only against a disposable local Supabase + Mailpit stack (see BACKEND-TEST-RAPORU.md).
import { createRequire } from 'node:module'
import { setTimeout as delay } from 'node:timers/promises'
import { randomUUID } from 'node:crypto'
const { createClient } = createRequire(new URL('../packages/supabase/package.json', import.meta.url))(
  '@supabase/supabase-js',
)
const url = 'http://127.0.0.1:55321'
const mail = 'http://127.0.0.1:55324/api/v1'
if (!process.env.QA_ANON) throw Error('QA_ANON required for the local test project')
const client = () =>
  createClient(url, process.env.QA_ANON, {
    auth: { persistSession: false, autoRefreshToken: false, flowType: 'pkce' },
  })
let count = 0,
  failures = 0
function check(label, condition, info = '') {
  count++
  if (!condition) failures++
  console.log(condition ? 'PASS' : 'FAIL', label, condition ? '' : info)
}
async function data(request) {
  const result = await request
  if (result.error)
    throw new Error('Request failed: ' + (result.error.code || result.error.status || result.error.name))
  return result.data
}
const seen = new Set()
async function message(email) {
  for (let n = 0; n < 35; n++) {
    const inbox = await (await fetch(mail + '/messages')).json()
    const entry = inbox.messages.find((m) => m.To.some((t) => t.Address === email) && !seen.has(m.ID))
    if (entry) {
      seen.add(entry.ID)
      return (await (await fetch(mail + '/message/' + entry.ID)).json()).HTML
    }
    await delay(200)
  }
  throw Error('Mailpit: no new test email')
}
async function code(email) {
  const value = (await message(email)).match(/\b\d{6}\b/)?.[0]
  if (!value) throw Error('Mailpit: expected six-digit code missing from template')
  return value
}
const mailAddress = () => 'qa-' + randomUUID() + '@example.com'
const email = mailAddress(),
  password = 'Qa1!' + randomUUID()
const c = client()
async function signup() {
  const signup = await data(c.auth.signUp({ email, password, options: { data: { full_name: 'Örnek Üye' } } }))
  check('Signup waits for email confirmation', !!signup.user && !signup.session)
  const confirmed = await data(c.auth.verifyOtp({ email, token: await code(email), type: 'signup' }))
  check('Signup verification via Mailpit', confirmed.user.email === email && !!confirmed.session)
  return confirmed.user.id
}
async function account() {
  const id = await signup()
  const auth = c.auth
  check(
    'Local sign out',
    !(await auth.signOut({ scope: 'local' })).error && !(await data(auth.getSession())).session,
  )
  check('Password login', (await data(auth.signInWithPassword({ email, password }))).user.id === id)
  check('Fetch user', (await data(auth.getUser())).user.email === email)
  check('Session refresh', (await data(auth.refreshSession())).user.id === id)
  const fresh = 'New1!' + randomUUID()
  check('Password change', (await data(auth.updateUser({ password: fresh }))).user.id === id)
  await data(auth.signOut())
  check(
    'Changed password login',
    (await data(auth.signInWithPassword({ email, password: fresh }))).user.id === id,
  )
  await data(auth.resetPasswordForEmail(email, { redirectTo: 'http://127.0.0.1:5174/sifre-sifirla' }))
  const link = (await message(email)).match(/href="([^"]+)"/)?.[1]?.replaceAll('&amp;', '&')
  if (!link || new URL(link).origin !== url) throw Error('Unexpected recovery origin')
  const target = new URL((await fetch(link, { redirect: 'manual' })).headers.get('location'))
  check('PKCE recovery redirect', target.pathname === '/sifre-sifirla' && target.searchParams.has('code'))
  if (target.searchParams.has('code')) {
    const recovery = await data(auth.exchangeCodeForSession(target.searchParams.get('code')))
    check('Recovery session', recovery.user.id === id)
    await data(auth.updateUser({ password }))
    await data(auth.signOut())
    check('Login after recovery', (await data(auth.signInWithPassword({ email, password }))).user.id === id)
  }
  const next = mailAddress()
  await data(auth.updateUser({ email: next }))
  const verify = await auth.verifyOtp({ email: next, token: await code(next), type: 'email_change' })
  const current = (await data(auth.getUser())).user
  check(
    'Email changed after UI verifies new address',
    !verify.error && current.email === next,
    verify.error?.code || 'unchanged after successful OTP',
  )
  if (current.email !== next) {
    const confirm = await auth.verifyOtp({ email, token: await code(email), type: 'email_change' })
    check(
      'Second confirmation on previous address',
      !confirm.error && (await data(auth.getUser())).user.email === next,
      confirm.error?.code,
    )
  }
  check('Sign out other devices', !(await auth.signOut({ scope: 'others' })).error)
  check('Global sign out', !(await auth.signOut()).error)
}
async function backend(uid) {
  const rpc = (name, args = {}) => c.schema('api').rpc(name, args)
  const read = (name, args) => data(rpc(name, args))
  const push = async (...items) =>
    (await read('push_changes', { p_changes: items.map((it, i) => ({ change_id: String(i), ...it })) }))
      .results
  const create = (payload, replace = false) =>
    read('create_board', { p_payload: payload, p_replace_existing: replace })
  const table = (name) => data(c.from(name).select('*'))
  check(
    'Public plan catalog',
    (await data(client().from('plans').select('*'))).some((p) => p.id === 'free' && p.max_boards === 1),
  )
  check('Default plan', (await table('user_plans'))[0]?.plan_id === 'free')
  check('Bootstrap profile', (await table('profiles'))[0]?.display_name === 'Örnek Üye')
  check('Default reminders', (await table('reminder_settings'))[0]?.daily_time === '09:00:00')
  check('No deliveries yet', (await table('reminder_deliveries')).length === 0)
  check('Empty board', (await read('get_board')) === null)
  check('Empty archives', (await read('get_archives')).length === 0)
  const actions = [
    { mode: 'daily' },
    { mode: 'weekdays', weekdays: [1, 3] },
    { mode: 'weekly', repeats: 2 },
    { mode: 'once' },
    { mode: 'count', repeats: 2 },
    { mode: 'daily', addedOn: '2024-01-08' },
  ].map((a) => ({ ...a, name: a.mode }))
  const payload = {
    name: 'Yürüyüş',
    start: '2024-01-01',
    end: '2024-01-31',
    branches: [{ name: 'Sabah', actions }],
  }
  const board = await create(payload)
  const id = board.id,
    branch = board.branches[0],
    a = branch.actions
  check('Board structure', board.branches.length === 8 && board.branches.every((b) => b.actions.length === 8))
  check('Read by ID', (await read('get_board', { p_board_id: id })).name === payload.name)
  for (const [t, n] of Object.entries({ boards: 1, branches: 8, actions: 64, action_logs: 0 }))
    check('REST ' + t, (await table(t)).length === n)
  check(
    'Free plan limit',
    (await rpc('create_board', { p_payload: { name: 'Second' } })).error?.code === 'P0001',
  )
  const first = await read('pull_changes')
  check(
    'Full pull',
    first.profile.id === uid && first.actions.length === 64 && first.reminder_settings.user_id === uid,
  )
  const delta = await read('pull_changes', { p_since: first.server_time })
  check(
    'Empty incremental pull',
    delta.profile === null && delta.actions.length === 0 && !delta.boards.length,
  )
  const mark = (i, day, done = true, opts = {}) =>
    read('set_log', { p_action_id: a[i].id, p_day: day, p_done: done, ...opts })
  for (const [i, day, status] of [
    [0, '2023-12-31', false],
    [0, '2024-02-01', false],
    [0, '2024-01-01', true],
    [0, '2024-01-31', true],
    [1, '2024-01-01', true],
    [1, '2024-01-02', false],
    [1, '2024-01-03', true],
    [2, '2024-01-01', true],
    [2, '2024-01-02', true],
    [2, '2024-01-07', false],
    [2, '2024-01-08', true],
    [3, '2024-01-01', true],
    [3, '2024-01-02', false],
    [4, '2024-01-01', true],
    [4, '2024-01-11', true],
    [4, '2024-01-21', false],
    [5, '2024-01-07', false],
    [5, '2024-01-08', true],
    [6, '2024-01-01', false],
  ])
    check('Mark ' + i + ' ' + day, (await mark(i, day)).status === (status ? 'applied' : 'rejected'))
  check(
    'Stale ignored',
    (await mark(0, '2024-01-01', false, { p_client_updated_at: '2020-01-01' })).status === 'stale',
  )
  check('Duplicate applied', (await mark(0, '2024-01-01')).status === 'applied')
  check('Idempotent log count', (await table('action_logs')).length === 11)
  check('Undo completion', (await mark(0, '2024-01-01', false)).status === 'applied')
  const changes = await read('pull_changes', { p_since: first.server_time })
  check(
    'Pull includes undo',
    changes.action_logs.length === 11 && changes.action_logs.filter((l) => !l.done).length === 1,
  )
  const batch = await push(
    {
      entity: 'profile',
      data: {
        appearance: 'night',
        display_name: 'Deniz',
        week_starts_monday: false,
        motion: false,
        timezone: 'UTC',
      },
    },
    { entity: 'reminder_settings', data: { daily_time: '23:55', weekly_summary: true } },
    { entity: 'board', id, data: { note: 'Yeni not', color: 3, icon: 4 } },
    { entity: 'branch', id: branch.id, data: { name: 'Akşam' } },
    { entity: 'action', id: a[0].id, data: { name: 'Koşu' } },
    { entity: 'log', data: { action_id: a[0].id, log_date: '2024-01-05', done: true } },
    { entity: 'profile', data: { timezone: 'Mars/Olympus' } },
    { entity: 'action', id: a[2].id, data: { repeats: 8 } },
  )
  check(
    'Mixed batch',
    batch.map((r) => r.status).join() === [...Array(6).fill('applied'), 'rejected', 'rejected'].join(),
  )
  const now = await read('get_board')
  check(
    'Board fields persisted',
    now.monday === false && now.note === 'Yeni not' && now.color === 3 && now.icon === 4,
  )
  check(
    'Branch and action persisted',
    now.branches[0].name === 'Akşam' &&
      now.branches[0].actions[0].name === 'Koşu' &&
      now.branches[0].actions[0].logs.includes('2024-01-05'),
  )
  const settings = (await table('reminder_settings'))[0],
    profile = (await table('profiles'))[0]
  check('Reminder preferences persisted', settings.daily_time === '23:55:00' && settings.weekly_summary)
  check(
    'Profile persisted',
    profile.appearance === 'night' &&
      profile.timezone === 'UTC' &&
      !profile.motion &&
      profile.display_name === 'Deniz',
  )
  const invalid = await rpc('push_changes', {
    p_changes: [
      { entity: 'branch', id: branch.id, data: { note: 'Test' } },
      { entity: 'action', id: a[1].id, client_updated_at: 'invalid-date', data: { name: 'Test' } },
    ],
  })
  check(
    'Bad timestamp isolated to one item',
    invalid.data?.results?.[0]?.status === 'applied' && invalid.data.results[1]?.status === 'rejected',
    invalid.error?.code,
  )
  check(
    'Replace invalid period fails',
    !!(await rpc('create_board', { p_payload: { ...payload, end: '2023-01-01' }, p_replace_existing: true }))
      .error,
  )
  check(
    'Failed replacement rolls back',
    (await read('get_board')).id === id && !(await read('get_archives')).length,
  )
  const replacement = await create(
    {
      name: 'Yeni',
      branches: [{ actions: [{ name: 'Geçmiş', mode: 'daily', logs: ['2024-01-01', '2024-01-01'] }] }],
    },
    true,
  )
  check('Import preserves one historical mark', replacement.branches[0].actions[0].logs.length === 1)
  check('Replaced board archived', (await read('get_archives'))[0].id === id)
  check('Archived board read by ID', (await read('get_board', { p_board_id: id })).branches.length === 8)
  check(
    'Archive via push',
    (await push({ entity: 'board_archive', id: replacement.id }))[0].status === 'applied' &&
      (await read('get_archives')).length === 2 &&
      !(await read('get_board')),
  )
  const third = await create(payload)
  check(
    'Soft delete',
    (await push({ entity: 'board_delete', id: third.id }))[0].status === 'applied' &&
      !(await read('get_board', { p_board_id: third.id })) &&
      (await read('get_archives')).length === 2,
  )
  check(
    'Deletion in pull',
    (await read('pull_changes', { p_since: first.server_time })).boards.some(
      (b) => b.id === third.id && b.deleted_at && !b.archived,
    ),
  )
  const copy = await rpc('create_board', { p_payload: board })
  check(
    'Duplicate IDs rejected rather than overwriting archived board',
    copy.error?.code === '23505' && (await read('get_archives')).length === 2,
  )
  const impossible = await rpc('create_board', {
    p_payload: {
      name: 'Test',
      start: '2024-01-01',
      end: '2024-01-02',
      branches: [{ name: 'A', actions: [{ name: 'B', mode: 'count', repeats: 3 }] }],
    },
  })
  check('Reject three different completion days in a two day period', !!impossible.error)
  const short = await create(
    {
      name: 'Kısa',
      start: '2024-01-01',
      end: '2024-01-04',
      branches: [{ name: 'A', actions: [{ name: 'B', mode: 'count', repeats: 3 }] }],
    },
    true,
  )
  const reduced = await push({ entity: 'board', id: short.id, data: { end: '2024-01-02' } })
  check(
    'Keep fixed count after shortening an existing period',
    reduced[0].status === 'applied' && (await read('get_board')).branches[0].actions[0].repeats === 3,
  )
  const history = await read('get_archives')
  await push({ entity: 'profile', data: { week_starts_monday: true } })
  check(
    'Archive retains original week boundary',
    (await read('get_archives')).find((b) => b.id === id).monday === history.find((b) => b.id === id).monday,
  )
  await storageAndFunctions(uid)
}
async function storageAndFunctions(uid) {
  const bucket = c.storage.from('avatars')
  const path = uid + '/avatar.png'
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  )
  const upload = () => bucket.upload(path, png, { contentType: 'image/png', upsert: true })
  check('Upload avatar', !(await upload()).error)
  check('Overwrite avatar', !(await upload()).error)
  const sign = await bucket.createSignedUrl(path, 3600)
  const link = sign.data?.signedUrl
  check(
    'Download signed avatar',
    link && new URL(link).origin === url && Buffer.from(await (await fetch(link)).arrayBuffer()).equals(png),
  )
  check(
    'Unsupported avatar type rejected',
    !!(await bucket.upload(uid + '/avatar.txt', 'example', { contentType: 'text/plain' })).error,
  )
  check(
    'Large avatar rejected',
    !!(await bucket.upload(uid + '/big.png', Buffer.alloc(2097153), { contentType: 'image/png' })).error,
  )
  check('Remove avatar', (await data(bucket.remove([path]))).length === 1)
  await data(upload())
  for (const name of ['delete-account', 'send-reminders']) {
    const res = await fetch(url + '/functions/v1/' + name, { method: 'OPTIONS' })
    check('Preflight ' + name, res.ok && res.headers.get('access-control-allow-methods')?.includes('POST'))
  }
  const noPassword = await c.functions.invoke('delete-account', { body: {} })
  check(
    'Deletion requires confirmation',
    noPassword.error?.context?.status === 400,
    noPassword.error?.context?.status,
  )
  const deletion = await c.functions.invoke('delete-account', { body: { password } })
  check(
    'Delete disposable account with avatar',
    deletion.data?.deleted === true,
    deletion.error?.context?.status,
  )
  if (deletion.data?.deleted) check('Deleted account no longer returned', !!(await c.auth.getUser()).error)
}
async function browserFlow() {
  const { chromium } = await import('playwright-core')
  const { fileURLToPath } = await import('node:url')
  const app = new URL('../apps/app/', import.meta.url)
  const { createServer } = createRequire(app.href)('vite')
  const server = await createServer({
    root: fileURLToPath(app),
    envFile: false,
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(url),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(process.env.QA_ANON),
    },
    server: { host: '127.0.0.1', port: 5196, strictPort: true },
  })
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    await server.listen()
    const base = server.resolvedUrls.local[0]
    const context = await browser.newContext({ timezoneId: 'Europe/Istanbul' })
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.name))
    const button = (name) => page.getByRole('button', { name, exact: true })
    const submit = () => page.locator('form button[type=submit]').click()
    await page.goto(base + 'kayit')
    await page.getByPlaceholder('Adın ve soyadın').fill('Test Kullanıcısı')
    await page.locator('form input[type=email]').fill(email)
    await page.locator('form input[type=password]').fill(password)
    await submit()
    await page.waitForURL(base + 'eposta-dogrula')
    await page.locator('.verify-code').fill(await code(email))
    await submit()
    await page.waitForURL(base + 'hesap-hazir')
    check('Browser signup + OTP', true)
    await page.goto(base)
    await button('Pano oluştur ve başla').click()
    await page.locator('.picks button').nth(1).click()
    for (let i = 0; i < 4; i++) await button('Devam et').click()
    await button('Panoyu oluştur').click()
    await page.waitForURL(base + 'pano')
    await page.locator('.board-title').waitFor()
    await data(c.auth.signInWithPassword({ email, password }))
    const remote = () => data(c.schema('api').rpc('get_board', {}))
    const marks = async () =>
      (await remote()).branches.flatMap((b) => b.actions).flatMap((a) => a.logs).length
    check('Template created on server without demo logs', (await marks()) === 0)
    await page.goto(base + 'bugun')
    const box = page.locator('.task-row button.checkbox:enabled').first()
    await box.waitFor()
    const name = await box.getAttribute('aria-label')
    const task = page.getByRole('checkbox', { name, exact: true }).first()
    const pushed = () =>
      page.waitForResponse((r) => r.url().endsWith('/rpc/push_changes') && r.request().method() === 'POST')
    const first = pushed()
    await task.click()
    await first
    check('Browser completion persisted', (await marks()) === 1)
    await page.reload()
    await page.locator('.task-row.done').first().waitFor()
    check('Reload shows check', await task.isChecked())
    await context.setOffline(true)
    await task.click()
    await page.waitForFunction(() => !document.querySelector('.task-row.done'))
    await delay(500)
    check('Offline undo kept local', (await marks()) === 1)
    const back = pushed()
    await context.setOffline(false)
    await back
    check('Online event flushes undo', (await marks()) === 0)
    await page.reload()
    await task.waitFor()
    check('Reload shows undo', !(await task.isChecked()))
    await button('Profil ve ayarlar').click()
    await button('Ad ve soyadı düzenle').click()
    await page.locator('.name-field input').fill('Ad Değişti')
    const external = await data(
      c.schema('api').rpc('push_changes', { p_changes: [{ entity: 'profile', data: { motion: false } }] }),
    )
    check('Second device changes motion', external.results[0].status === 'applied')
    const saved = pushed()
    await button('Adı kaydet').click()
    await saved
    const row = await data(c.from('profiles').select('*').single())
    check('Browser saves new name', row.display_name === 'Ad Değişti')
    check('Name edit preserves other device motion preference', row.motion === false, 'motion reset')
    await button('Hatırlatmalar').click()
    await page.locator('input[type=time]').fill('17:15')
    await page.getByLabel('Pazar akşamı ilerleme raporu gönder').check()
    const schedule = pushed()
    await button('Değişiklikleri kaydet').click()
    await schedule
    const prefs = await data(c.from('reminder_settings').select('*').single())
    check('Browser saves reminder settings', prefs.daily_time === '17:15:00' && prefs.weekly_summary)
    await page.goto(base + 'analizler')
    await page.locator('.stats strong').first().waitFor()
    check('Analytics after undo', (await page.locator('.stats strong').first().innerText()) === '0')
    await button('Profil ve ayarlar').click()
    await button('Çıkış yap').click()
    await page.locator('.drawer button.primary').click()
    await page.waitForURL(base + 'giris')
    check('Browser sign out', true)
    await page.locator('form input[type=email]').fill(email)
    await page.locator('form input[type=password]').fill(password)
    await submit()
    await page.locator('.overview').waitFor()
    check('Login reloads existing board', await page.locator('.overview').isVisible())
    check('No browser exceptions', errors.length === 0, errors.join())
  } finally {
    await browser.close()
    await server.close()
  }
}
async function main() {
  if (process.argv[2] === 'resend') {
    const result = await data(c.auth.signUp({ email, password }))
    await message(email)
    // Match max_frequency in supabase/config.toml.
    await delay(61500)
    await data(c.auth.resend({ type: 'signup', email }))
    const confirmed = await data(c.auth.verifyOtp({ email, token: await code(email), type: 'signup' }))
    check('Resent signup email confirms the same user', confirmed.user.id === result.user.id)
    await data(c.auth.signOut())
    await data(c.auth.signInWithOtp({ email, options: { shouldCreateUser: false } }))
    const verified = await data(c.auth.verifyOtp({ email, token: await code(email), type: 'email' }))
    check('Mail OTP login', verified.user.id === result.user.id)
    return
  }
  if (process.argv[2] === 'browser') return browserFlow()
  if (process.argv[2] === 'account') return account()
  await backend(await signup())
}
main()
  .catch((e) => {
    failures++
    console.error('STOP', e.name, e.message.slice(0, 110), e.stack?.split('\n')[1])
  })
  .finally(() => {
    console.log({ count, failures })
    process.exitCode = failures ? 1 : 0
  })
