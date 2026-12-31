// Exercise the actual Edge handler offline. No mail or network calls are made.
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
import assert from 'node:assert/strict'
const ts = createRequire(new URL('../apps/app/package.json', import.meta.url))('typescript')
const source = readFileSync(new URL('../supabase/functions/send-reminders/index.ts', import.meta.url), 'utf8')
const js = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const setting = {
  user_id: 'example',
  daily_enabled: true,
  daily_time: '09:00',
  weekly_summary: false,
  profiles: { display_name: 'Test User', timezone: 'UTC' },
}
function worker(row = setting, { rejectInsert = false, mailFails = false, env = {}, confirmed = true } = {}) {
  const deliveries = new Set(),
    sent = []
  const admin = {
    auth: {
      admin: {
        getUserById: async () => ({
          data: { user: { email: 'example@example.com', email_confirmed_at: confirmed ? '2023-01-01' : undefined } },
        }),
      },
    },
    from(table) {
      if (table === 'reminder_settings') return { select: () => ({ or: async () => ({ data: [row] }) }) }
      assert.equal(table, 'reminder_deliveries')
      const keys = {}
      return {
        select() {
          return this
        },
        eq(key, value) {
          keys[key] = value
          return this
        },
        async maybeSingle() {
          return { data: deliveries.has(keys.kind + keys.local_date) ? keys : null }
        },
        async insert({ kind, local_date }) {
          const k = kind + local_date
          if (rejectInsert) return { error: { message: 'insert failed' } }
          if (deliveries.has(k)) return { error: { code: '23505', message: 'duplicate key' } }
          deliveries.add(k)
          return { error: null }
        },
        delete() {
          const delKeys = {}
          const chain = {
            eq(key, value) {
              delKeys[key] = value
              if (delKeys.kind && delKeys.local_date) {
                deliveries.delete(delKeys.kind + delKeys.local_date)
                return Promise.resolve({ error: null })
              }
              return chain
            },
          }
          return chain
        },
      }
    },
  }
  let handle, instant
  const testEnv = {
    SUPABASE_URL: 'local',
    SUPABASE_SERVICE_ROLE_KEY: 'local-only',
    RESEND_API_KEY: 'fake',
    APP_URL: 'https://app.mandalaup.com',
    ...env,
  }
  runInNewContext(js, {
    exports: {},
    Intl,
    Date: class extends Date {
      constructor() {
        super(instant)
      }
    },
    Deno: {
      env: { get: (key) => testEnv[key] },
      serve: (fn) => {
        handle = fn
      },
    },
    require(name) {
      if (name.endsWith('cors.ts')) return { jsonResponse: (body, status = 200) => ({ body, status }) }
      if (name.startsWith('npm:nodemailer')) return {}
      if (name.startsWith('https://esm.sh/')) return { createClient: () => admin }
      throw Error('Unexpected dependency')
    },
    fetch: async (_url, options) => {
      if (mailFails) return { ok: false, status: 503, text: async () => 'Temporary failure' }
      sent.push(JSON.parse(options.body))
      return { ok: true }
    },
  })
  return {
    sent,
    deliveries,
    run: async (time) => {
      instant = time
      return (
        await handle(
          new Request('http://localhost/', {
            method: 'POST',
            headers: { Authorization: 'Bearer local-only' },
          }),
        )
      ).body
    },
  }
}
test('Local time, weekly summary and serial duplicate', async () => {
  const w = worker({
    ...setting,
    profiles: { ...setting.profiles, timezone: 'Europe/Istanbul' },
    daily_time: '19:00',
    weekly_summary: true,
  })
  await w.run('2024-01-07T15:45Z')
  assert.equal(w.sent.length, 0)
  await w.run('2024-01-07T16:00Z')
  await w.run('2024-01-07T16:02Z')
  assert.equal(w.sent.length, 2)
  for (const message of w.sent) {
    assert.match(message.subject, /Mandala Up/)
    assert.equal(message.from, 'Mandala Up <hatirlatma@mandalaup.com>')
    assert.match(message.html, /href="https:\/\/app\.mandalaup\.com\/(bugun|analizler)"/)
  }
  assert.equal(w.deliveries.size, 2)
})
test('Daily at 09:07 dispatched on next cron tick', async () => {
  const w = worker({ ...setting, daily_time: '09:07' })
  for (const t of ['09:00', '09:15', '09:30']) await w.run('2024-01-02T' + t + 'Z')
  assert.equal(w.sent.length, 1)
})
test('Daily at 23:55 dispatched on next cron tick', async () => {
  const w = worker({ ...setting, daily_time: '23:55' })
  await w.run('2024-01-02T23:45Z')
  await w.run('2024-01-03T00:00Z')
  assert.equal(w.sent.length, 1)
  assert.ok(w.deliveries.has('daily2024-01-02'))
})
test('Overlapping workers send one email', async () => {
  const w = worker()
  await Promise.all([w.run('2024-01-02T09:00Z'), w.run('2024-01-02T09:00Z')])
  assert.equal(w.sent.length, 1)
})
test('Failed delivery record is reported', async () => {
  const w = worker(setting, { rejectInsert: true })
  const result = await w.run('2024-01-02T09:00Z')
  assert.ok(result.errors.length > 0 || !result.ok)
})
test('Failed provider leaves no delivery record', async () => {
  const w = worker(setting, { mailFails: true })
  const result = await w.run('2024-01-02T09:00Z')
  assert.equal(result.errors.length, 1)
  assert.equal(w.deliveries.size, 0)
})

test('No mail or reservation for an invalid Mandala Up destination', async () => {
  for (const APP_URL of [undefined, 'http://127.0.0.1:5174', 'https://app.mandalaup.com.invalid']) {
    const w = worker(setting, { env: { APP_URL } })
    assert.equal((await w.run('2024-01-02T09:00Z')).error, 'invalid_app_url')
    assert.equal(w.sent.length, 0)
    assert.equal(w.deliveries.size, 0)
  }
})
test('Reject incorrect cron bearer and skip missing email confirmation', async () => {
  const w = worker(setting, { env: { CRON_SECRET: 'other' } })
  assert.equal((await w.run('2024-01-02T09:00Z')).error, 'unauthorized')
  assert.equal(w.sent.length, 0)
  const unconfirmed = worker(setting, { confirmed: false })
  await unconfirmed.run('2024-01-02T09:00Z')
  assert.equal(unconfirmed.sent.length, 0)
})
