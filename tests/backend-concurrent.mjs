// Functional QA for the disposable Supabase stack created by tests/run-concurrency.ps1.
// Never run against a shared DB: the overlap tests briefly hold a lock on a test table.
import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as wait } from 'node:timers/promises'
import { readFileSync } from 'node:fs'

const { createClient } = createRequire(new URL('../packages/supabase/package.json', import.meta.url))(
  '@supabase/supabase-js',
)
const project = process.env.QA_PROJECT
if (!/^mandalaqa[a-f0-9]{9,10}$/.test(project) || !process.env.QA_ANON || !process.env.QA_SERVICE)
  throw Error('Disposable project required')
const config = readFileSync('test-results/' + project + '/supabase/config.toml', 'utf8')
if (!config.includes('project_id = "' + project + '"') || !config.includes('port = 55321'))
  throw Error('Unexpected target')
const url = 'http://127.0.0.1:55321'
const dbArgs = [
  'exec',
  '-i',
  'supabase_db_' + project,
  'psql',
  '-X',
  '-qAt',
  '-v',
  'ON_ERROR_STOP=1',
  '-U',
  'postgres',
]
const sql = (input) => execFileSync('docker', dbArgs, { input, encoding: 'utf8', timeout: 12000 }).trim()
const client = (key = process.env.QA_ANON) =>
  createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
const admin = client(process.env.QA_SERVICE)
const anon = client()
const people = []
const visitor = randomUUID(),
  otherVisitor = randomUUID()
let total = 0,
  fail = 0
function check(name, pass, details = '') {
  total++
  if (!pass) fail++
  console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(details))
}
async function get(op) {
  const { data, error } = await op
  if (error) throw Error('API: ' + (error.code || error.status || error.name))
  return data
}
const rpc = (c, name, args = {}) => c.schema('api').rpc(name, args)
async function person() {
  const creds = { email: 'mandala-' + randomUUID() + '@example.invalid', password: randomUUID() + '!z' }
  const { user } = await get(admin.auth.admin.createUser({ ...creds, email_confirm: true }))
  if (!/^[a-f0-9-]{36}$/.test(user.id)) throw Error('Fixture identity')
  people.push(user.id)
  if (sql("select count(*) from auth.users where id='" + user.id + "'") !== '1')
    throw Error('Wrong container')
  const c = client(),
    second = client()
  await Promise.all([c, second].map((s) => get(s.auth.signInWithPassword(creds))))
  return { c, second, id: user.id }
}
const payload = (name) => ({
  name,
  start: '2024-01-01',
  end: '2024-01-31',
  branches: [
    {
      name: 'B',
      actions: ['weekly', 'once', 'count', 'daily', 'daily', 'daily', 'daily', 'daily'].map((mode, i) => ({
        mode,
        name: 'Task ' + i,
        repeats: 1,
      })),
    },
  ],
})
const make = (c, name, replace = false) =>
  rpc(c, 'create_board', { p_payload: payload(name), p_replace_existing: replace })
const read = (c) => get(rpc(c, 'get_board'))
const mark = (c, id, day, done = true, ts) =>
  get(rpc(c, 'set_log', { p_action_id: id, p_done: done, p_day: day, p_client_updated_at: ts }))
const push = async (c, ...changes) =>
  (
    await get(
      rpc(c, 'push_changes', {
        p_changes: changes.map((change) => ({ change_id: randomUUID(), ...change })),
      }),
    )
  ).results
const stat = (c, id) =>
  get(c.from('action_logs').select('log_date,done').eq('action_id', id).eq('done', true))
const reports = (c, days = 7) => get(rpc(c, 'admin_report', { p_report: 'overview', p_days: days }))
const visit = (c, v, p) => get(c.rpc('record_visit', { p_visitor: v, p_page: p }))
const row = (entity, id, data, client_updated_at) => ({ entity, id, data, client_updated_at })

// Start two real HTTP writes and release only once their INSERTs are both queued.
// This stretches the time between a normal quota read and a normal write.
async function overlap(table, fn, n = 2, beforeRelease) {
  if (!['action_logs', 'branches'].includes(table)) throw Error('Unknown fixture')
  const locker = spawn('docker', dbArgs, { stdio: ['pipe', 'pipe', 'inherit'] })
  const exit = once(locker, 'exit')
  const ready = once(locker.stdout, 'data', { signal: AbortSignal.timeout(8000) })
  locker.stdin.write(
    "begin; set local idle_in_transaction_session_timeout='15s'; lock table public." +
      table +
      " in share mode; select 'ready';\n",
  )
  try {
    if (!(await ready)[0].toString().includes('ready')) throw Error('Lock not established')
    const pending = fn()
    for (let i = 0; i < 18; i++) {
      await wait(65)
      const count = Number(
        sql(
          "select count(*) from pg_locks where not granted and relation='public." +
            table +
            "'::regclass and mode='RowExclusiveLock'",
        ),
      )
      if (count >= n) {
        await beforeRelease?.()
        return { pending }
      }
    }
    throw Error('Did not observe ' + n + ' pending writes')
  } finally {
    locker.stdin.end('rollback;\n')
    await exit
  }
}
async function run() {
  const { c: a, second: b, id } = await person()
  sql("insert into private.admins(user_id) values ('" + id + "')")
  const initial = await reports(a)
  await Promise.all([
    visit(anon, visitor, 'landing'),
    visit(anon, visitor, 'landing'),
    visit(anon, otherVisitor, 'landing'),
  ])
  const { c: t, second: t2, id: other } = await person()
  const [x, y] = await Promise.all([make(a, 'A'), make(b, 'B')])
  check(
    'Concurrent free board creates keep exactly one',
    [x, y].filter((r) => r.data).length === 1 && [x, y].some((r) => r.error?.code === 'P0001'),
    [x, y].map((r) => r.error?.code || 'ok'),
  )
  const board = await read(a)
  const otherBoard = await get(make(t, 'Other'))
  const actions = board.branches[0].actions
  const first = board.branches[0].id
  const second = board.branches[1].id
  const dir = await Promise.all([read(a), read(b), read(t), read(t2)])
  check(
    'Concurrent account reads return own board only',
    dir.every((v, i) => v.id === (i < 2 ? board.id : otherBoard.id)),
  )
  await Promise.all([
    visit(t, visitor, 'ready'),
    visit(t2, visitor, 'board'),
    visit(t, visitor, 'today'),
    visit(t, visitor, 'overview'),
  ])
  const after = await reports(a)
  check(
    'Parallel visits counted once per browser and conversion',
    after.converted - initial.converted === 1 && after.visitors - initial.visitors === 2,
    { visitors: after.visitors - initial.visitors, converted: after.converted - initial.converted },
  )
  check(
    'Parallel views counted and no landing duplicates in funnel',
    after.daily.at(-1).views - initial.daily.at(-1).views === 7,
  )
  const ranges = await Promise.all([7, 30, 90].map((n) => reports(b, n)))
  check(
    'Parallel period reports',
    ranges.every((r, i) => r.daily.length === [7, 30, 90][i] && r.converted === after.converted),
  )
  const pair = await Promise.all([reports(t), reports(a)])
  check(
    'Admin and member reports stay separate',
    pair[0].access === 'denied' && !pair[0].daily && pair[1].access === 'ok',
  )
  const parallel = await Promise.all([
    mark(a, actions[3].id, '2024-01-03'),
    mark(b, actions[3].id, '2024-01-03'),
    mark(t, otherBoard.branches[0].actions[3].id, '2024-01-03'),
  ])
  check(
    'Duplicate marks and other account isolated',
    (await stat(a, actions[3].id)).length === 1 &&
      (await stat(t, otherBoard.branches[0].actions[3].id)).length === 1,
    parallel.map((r) => r.status),
  )
  const counter = () =>
    Number(
      sql(
        "select coalesce(sum(completions),0) from private.product_days where user_id='" +
          id +
          "' and day=(now() at time zone 'Europe/Istanbul')::date",
      ),
    )
  check('Duplicate completion counted once', counter() === 1, counter())
  for (const [i, mode] of ['weekly', 'once', 'count'].entries()) {
    const k = actions[i].id
    const { pending } = await overlap('action_logs', () =>
      Promise.all([mark(a, k, '2024-01-01'), mark(b, k, '2024-01-02')]),
    )
    const states = (await pending).map((r) => r.status)
    const rows = await stat(a, k)
    check('Last slot ' + mode, rows.length === 1 && states.includes('rejected'), {
      states,
      saved: rows.length,
    })
    check('Serial control ' + mode, (await mark(b, k, '2024-01-03')).status === 'rejected')
  }
  const now = Date.now(),
    ts = (n) => new Date(now + n).toISOString()
  const samples = otherBoard.branches[1].actions
  const setup = await push(
    t,
    ...samples.map((item) => row('action', item.id, { name: 'Once', mode: 'once', repeats: 1 }, ts(0))),
  )
  if (!setup.every((x) => x.status === 'applied')) throw Error('Invalid sample setup')
  const counts = []
  for (const item of samples) {
    const log = (day) => row('log', undefined, { action_id: item.id, log_date: day, done: true }, ts(1))
    await Promise.all([push(t, log('2024-01-08')), push(t2, log('2024-01-09'))])
    counts.push((await stat(t, item.id)).length)
  }
  check(
    'Natural overlap via outbox, once per action',
    counts.length === 8 && counts.every((v) => v === 1),
    counts,
  )
  const k = actions[4].id
  await Promise.all([mark(a, k, '2024-01-04', true, ts(1)), mark(b, k, '2024-01-04', false, ts(2))])
  check('Newer undo wins over an older check', (await stat(a, k)).length === 0)
  const edits = await Promise.all([
    push(a, row('branch', first, { name: 'One' }, ts(5))),
    push(b, row('branch', second, { name: 'Two' }, ts(6))),
  ])
  const br = (await read(a)).branches
  check(
    'Two independent branch edits survive',
    br[0].name === 'One' && br[1].name === 'Two',
    edits.map((x) => x[0].status),
  )
  const same = await Promise.all([
    push(a, row('branch', first, { name: 'L' }, ts(8))),
    push(b, row('branch', first, { name: 'R' }, ts(8))),
  ])
  check(
    'Equal timestamp conflict reported',
    same.some((r) => r[0].status !== 'applied'),
    { statuses: same.map((r) => r[0].status), stored: (await read(b)).branches[0].name },
  )
  const prior = (await read(a)).branches[2]
  await push(a, row('branch', prior.id, { note: 'A', name: prior.name }, ts(11)))
  await push(b, row('branch', prior.id, { note: prior.note, name: 'B' }, ts(12)))
  const saved = (await read(a)).branches[2]
  check('Independent note and title from two snapshots', saved.name === 'B' && saved.note === 'A', {
    name: saved.name,
    note: saved.note,
  })
  for (const [entity, item] of [
    ['board', board],
    ['action', actions[6]],
  ]) {
    const left = await push(a, row(entity, item.id, { name: item.name, note: 'Note' }, ts(11)))
    const right = await push(b, row(entity, item.id, { name: 'Rename', note: item.note }, ts(12)))
    const snapshot = await read(b)
    const result = entity === 'board' ? snapshot : snapshot.branches[0].actions[6]
    check('Independent note and title ' + entity, result.name === 'Rename' && result.note === 'Note', {
      states: [left[0].status, right[0].status],
      name: result.name,
      note: result.note,
    })
  }
  await push(a, row('reminder_settings', undefined, { daily_time: '09:30', weekly_summary: true }, ts(13)))
  await push(b, row('reminder_settings', undefined, { daily_time: '11:30', weekly_summary: false }, ts(14)))
  const pref = await get(a.from('reminder_settings').select('daily_time,weekly_summary').single())
  check(
    'Reminder time edit keeps concurrent weekly flag',
    pref.weekly_summary && pref.daily_time === '11:30:00',
    pref,
  )
  const p = board.branches[3].id
  let cursor
  const block = await overlap(
    'branches',
    () => push(a, row('branch', p, { name: 'Late commit' }, ts(15))),
    1,
    async () => {
      cursor = (await get(rpc(b, 'pull_changes'))).server_time
    },
  )
  const applied = await block.pending
  const delta = await get(rpc(b, 'pull_changes', { p_since: cursor }))
  const full = await read(b)
  check(
    'Incremental pull sees a write committed after cursor',
    delta.branches.some((x) => x.id === p),
    {
      applied: applied[0].status,
      inFull: full.branches[3].name === 'Late commit',
      inDelta: delta.branches.some((x) => x.id === p),
    },
  )
  const old = board.branches[4].id
  const malformed = await rpc(a, 'push_changes', {
    p_changes: [
      row('branch', old, { name: 'Saved' }, ts(22)),
      row('action', actions[0].id, { name: 'No' }, 'not-a-date'),
    ],
  })
  check(
    'Valid sibling survives invalid time',
    (await read(a)).branches[4].name === 'Saved',
    malformed.error?.code,
  )
  const good = await push(
    a,
    row('branch', old, { name: 'Restored' }, ts(24)),
    row('action', actions[1].id, { addedOn: '2024-02-30' }, ts(23)),
  )
  check(
    'Impossible calendar day rejected without losing sibling',
    good.map((x) => x.status).join() === 'applied,rejected',
    good.map((x) => x.status),
  )
  const dup = row('board_archive', board.id, {}, ts(25))
  await Promise.all([push(a, dup), push(b, dup)])
  check(
    'Repeated archive keeps one historic board',
    (await get(rpc(a, 'get_archives'))).length === 1 && !(await read(a)),
  )
  check(
    'Queued completion on archived board rejected',
    (await mark(a, k, '2024-01-06')).status === 'rejected',
  )
  const newBoard = await get(make(a, 'Replacement'))
  check(
    'Queued metadata edit cannot affect replacement',
    (await push(b, row('branch', first, { name: 'Old' }, ts(30))))[0].status !== 'applied' &&
      (await read(a)).id === newBoard.id,
  )
  const beforeImport = counter()
  const imported = await get(
    rpc(a, 'create_board', {
      p_replace_existing: true,
      p_payload: {
        name: 'Backup',
        start: '2024-01-01',
        end: '2024-01-07',
        branches: [
          {
            name: 'Branch',
            actions: [
              { name: 'Historical', mode: 'daily', logs: ['2024-01-01', '2024-01-02', '2024-01-03'] },
            ],
          },
        ],
      },
    }),
  )
  check('Backup imports all three historical dates', imported.branches[0].actions[0].logs.length === 3)
  check('Analytics counts imported writes on sync day per docs', counter() === beforeImport + 3, {
    addedToday: counter() - beforeImport,
  })
  const sameUser = await Promise.all([make(t, 'Replace 1', true), make(t2, 'Replace 2', true)])
  const active = await get(t.from('boards').select('id').is('deleted_at', null))
  check(
    'Concurrent replacement leaves one active board',
    active.length === 1 && sameUser.some((r) => r.data?.id === active[0].id),
    sameUser.map((r) => r.error?.code || 'ok'),
  )
  // Age only these test records. Exercise the installed cleanup jobs inside a rollback.
  const preserved = sql(`
    begin;
    update public.boards set deleted_at=now()-interval '31 days'
      where user_id='${id}' and archived and id in ('${board.id}','${newBoard.id}');
    select count(*) from public.boards where user_id='${id}' and archived;
    select private.cleanup_deleted_boards();
    select exists(select 1 from public.boards where id='${board.id}'),
           exists(select 1 from public.boards where id='${newBoard.id}'),
           exists(select 1 from public.boards where id='${imported.id}');
    rollback;`).split(/\s+/)
  if (preserved[0] !== '2') throw Error('Archive setup failed')
  const keep = preserved[1].split('|')
  check('Keep manual archive beyond 30 days', keep[0] === 't', keep[0])
  check('Keep archive from replacement beyond 30 days', keep[1] === 't', keep[1])
  check('Active board survives scheduled cleanup', keep[2] === 't')
  const cutoff = sql(`
    begin;
    insert into private.page_views values(now()-interval '91 days','${visitor}','landing'),(now()-interval '89 days','${visitor}','landing');
    insert into private.admin_reads values('${id}','qa',now()-interval '91 days'),('${id}','qa',now()-interval '89 days');
    insert into private.product_days (day,user_id)
      select (now() at time zone 'Europe/Istanbul')::date-n,'${id}' from (values (181),(179)) v(n);
    update private.conversions set registered_at=now()-interval '91 days' where user_id='${other}';
    insert into private.conversions values('${otherVisitor}','${id}',now()-interval '89 days');
    insert into private.visit_budget values(date_trunc('minute',now())-interval '25 hours',1),(date_trunc('minute',now())-interval '23 hours',1);
    select command from cron.job where active and jobname='mandala-cleanup-analytics' \\gexec
    select extract(day from (now()-seen_at))::int from private.page_views where visitor='${visitor}' and seen_at<now()-interval '1 day';
    select extract(day from (now()-read_at))::int from private.admin_reads where actor='${id}' and report='qa';
    select (now() at time zone 'Europe/Istanbul')::date-day from private.product_days where user_id='${id}' and day<(now() at time zone 'Europe/Istanbul')::date;
    select extract(day from (now()-registered_at))::int from private.conversions where user_id in ('${id}','${other}');
    select extract(hour from (now()-minute))::int from private.visit_budget where minute<now()-interval '22 hours';
    rollback;`).split(/\s+/)
  if (cutoff.length !== 5) throw Error('Unexpected cleanup results: ' + cutoff.join(','))
  for (const [i, name] of [
    'views',
    'admin reads',
    'product activity',
    'conversions',
    'minute counters',
  ].entries()) {
    check(
      'Analytics cleanup preserves recent ' + name,
      cutoff[i] === ['89', '89', '179', '89', '23'][i],
      cutoff[i],
    )
  }
  const file = other + '/avatar.png'
  const avatar = readFileSync('apps/app/public/mark-192.png')
  const uploads = await Promise.all(
    [t, t2].map((c) =>
      c.storage.from('avatars').upload(file, avatar, { contentType: 'image/png', upsert: true }),
    ),
  )
  const download = await get(t.storage.from('avatars').download(file))
  check(
    'Parallel avatar upserts leave intact image',
    Buffer.from(await download.arrayBuffer()).equals(avatar),
    uploads.map((r) => r.error?.statusCode || 'ok'),
  )
  await get(t.storage.from('avatars').remove([file]))
  const edge = await admin.functions.invoke('send-reminders', { body: {} })
  check(
    'Local reminder handler answers without external mail',
    edge.data?.ok === true && edge.data?.provider === 'none',
    { status: edge.error?.context?.status, provider: edge.data?.provider },
  )
  sql("delete from private.admins where user_id='" + id + "'")
  const revoked = await Promise.all([reports(a), reports(b)])
  check(
    'Revocation applies to both sessions',
    revoked.every((x) => x.access === 'denied' && !x.daily),
  )
}
try {
  await run()
} catch (e) {
  console.error('INCOMPLETE', e.message?.slice(0, 120), e.stack?.split('\n')[1])
  process.exitCode = 2
} finally {
  for (const id of people) await admin.auth.admin.deleteUser(id)
  sql("delete from private.page_views where visitor in ('" + visitor + "','" + otherVisitor + "')")
  console.log({ total, fail })
  if (fail && !process.exitCode) process.exitCode = 1
}
