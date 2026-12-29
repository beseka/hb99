import test from 'node:test'
import assert from 'node:assert/strict'
import {
  blank,
  canMark,
  target,
  periodEnd,
  validPeriod,
  weekStatus,
  timeline,
  upgrade,
  completions,
  emptyAction,
  migrate,
  validPlan,
  branchRatio,
  actionRatio,
  boardRatio,
  due,
  toggle,
  shift,
  tasks,
  streak,
  percent,
} from '../apps/app/src/model.ts'

const today = '2026-12-29'
test('Eight independent branches and 64 actions, with one entry per day', () => {
  const board = blank('A', today)
  assert.equal(board.branches.length, 8)
  assert.equal(board.branches.flatMap((b) => b.actions).length, 64)
  assert.equal(boardRatio(board), 0)
  const first = board.branches[0]
  const [a, b] = first.actions
  Object.assign(a, { name: 'Oku', mode: 'count', repeats: 2 })
  toggle(a, board, today, today)
  assert.equal(boardRatio(board), 0.5)
  assert.equal(branchRatio(first, board), 0.5)
  b.name = 'Yaz'
  assert.equal(branchRatio(first, board), 0.25)
  board.branches[1].name = 'Tekrar'
  assert.equal(boardRatio(board), 0.125)
  toggle(a, board, today, today)
  assert.equal(boardRatio(board), 0)
  assert.deepEqual(a.logs, [])
  for (let i = 0; i < 3; i++) toggle(a, board, shift(today, i), shift(today, 2))
  assert.equal(actionRatio(a, board), 1)
  assert.equal(streak(tasks([board]), shift(today, 1)), 2)
  assert.equal(percent(0.999), '%99')
})
test('A full board gives one finished action exactly 1/8 and 1/64 weight', () => {
  const b = blank('test', today)
  b.branches.forEach((branch) => branch.actions.forEach((a) => (a.name = 'task')))
  const first = b.branches[0]
  toggle(first.actions[0], b, today, today)
  assert.equal(branchRatio(first, b), 1 / 8)
  assert.equal(boardRatio(b), 1 / 64)
  assert.equal(tasks([b]).length, 64)
})
test('Presets include their last day and handle leap days, invalid dates and month ends', () => {
  assert.equal(periodEnd('2024-01-01', 12), '2024-12-31')
  assert.equal(periodEnd('2024-02-29', 12), '2025-02-28')
  assert.equal(periodEnd('2026-01-31', 3), '2026-04-30')
  assert.equal(periodEnd('2026-10-05', 6), '2027-04-04')
  assert.equal(periodEnd(today, 24), '2028-12-28')
  assert.equal(validPeriod({ start: today, end: '2026-12-28' }), false)
  assert.equal(validPeriod({ start: today, end: '2027-02-29' }), false)
  assert.equal(validPeriod({ start: today, end: today }), true)
  assert.equal(shift('2024-03-01', -1), '2024-02-29')
  assert.equal(target({ ...emptyAction(), mode: 'daily' }, blank('test', '2024-01-01')), 366)
})
test('Calendar range, weekday totals, added actions and preserved history on changing period', () => {
  const b = blank('B', today)
  b.end = shift(today, 13)
  const a = { ...emptyAction(), mode: 'weekdays', weekdays: [2, 4, 6] }
  assert.equal(target(a, b), 6)
  assert.ok(due(a, b, today))
  assert.ok(!canMark(a, b, shift(today, 1), b.end))
  assert.ok(!canMark(a, b, shift(today, -7), today))
  assert.ok(!canMark(a, b, shift(today, 7), today))
  toggle(a, b, today, today)
  assert.equal(actionRatio(a, b), 1 / 6)
  b.start = shift(today, 7)
  assert.equal(target(a, b), 3)
  assert.equal(completions(a, b), 0)
  assert.deepEqual(a.logs, [today])
  b.start = today
  b.end = shift(today, 20)
  assert.equal(actionRatio(a, b), 1 / 9)
  const late = { ...emptyAction(shift(today, 7)), mode: 'daily' }
  assert.equal(target(late, b), 14)
  assert.equal(due(late, b, today), false)
  assert.equal(canMark(late, b, b.end, b.end), true)
  assert.equal(canMark(late, b, shift(b.end, 1), shift(b.end, 1)), false)
  assert.equal(validPlan(a, { ...b, end: today, start: today }), true)
  assert.equal(validPlan({ ...a, weekdays: [1] }, { ...b, end: today }), false)
})
test('Weekly quota resets at the configured boundary and clips partial weeks', () => {
  const b = blank('C', '2027-01-02') // Saturday
  b.end = '2027-01-12'
  const a = { ...emptyAction(), mode: 'weekly', repeats: 3 }
  assert.equal(target(a, b), 7)
  assert.equal(target(a, { ...b, monday: false }), 7)
  assert.equal(weekStatus(a, b, b.start).limit, 2)
  assert.equal(weekStatus(a, { ...b, monday: false }, b.start).limit, 1)
  for (const day of ['04', '05', '06', '07', '11']) toggle(a, b, '2027-01-' + day, b.end)
  assert.equal(a.logs.length, 4)
  assert.equal(due(a, b, '2027-01-08'), false)
  assert.equal(due(a, b, '2027-01-06'), true)
  assert.equal(due(a, b, '2027-01-12'), true)
  toggle(a, b, '2027-01-06', b.end)
  assert.equal(due(a, b, '2027-01-08'), true)
  assert.equal(completions({ ...a, repeats: 1 }, b), 2)
  assert.equal(validPlan({ ...a, repeats: 8 }, b), false)
})
test('Weekly targets equal the sum of available slots for every possible starting weekday', () => {
  for (const monday of [true, false])
    for (let i = 0; i < 7; i++)
      for (const length of [1, 3, 7, 8, 12, 14, 29, 365]) {
        const b = blank('D', shift(today, i), monday)
        b.end = shift(b.start, length - 1)
        const a = { ...emptyAction(), mode: 'weekly', repeats: 3 }
        let count = 0
        for (let d = 0; d < length; d++) {
          const key = shift(b.start, d)
          if (d === 0 || new Date(key + 'T12:00:00').getDay() === (monday ? 1 : 0))
            count += weekStatus(a, b, key).limit
        }
        assert.equal(target(a, b), count)
      }
})
test('Once and count are flexible only within the period and keep fixed targets on extension', () => {
  const b = blank('D', today)
  for (const mode of ['once', 'count']) {
    const a = { ...emptyAction(), mode, repeats: 3 }
    assert.equal(due(a, b, shift(today, -1)), false)
    const total = target(a, b)
    assert.equal(total, mode === 'once' ? 1 : 3)
    for (let i = 0; i < total; i++) toggle(a, b, shift(today, i), b.end)
    assert.equal(actionRatio(a, b), 1)
    assert.equal(canMark(a, b, shift(today, 5), b.end), false)
    assert.equal(canMark(a, b, today, b.end), true)
    assert.equal(target(a, { ...b, end: shift(b.end, 45) }), total)
  }
})
test('Elapsed time and progress stay independent until the goal expires', () => {
  const b = blank('Target', today)
  b.end = shift(today, 9)
  const a = b.branches[0].actions[0]
  Object.assign(a, { name: 'Read', mode: 'daily' })
  assert.equal(timeline(b, shift(today, -1)).elapsed, 0)
  assert.equal(timeline(b, shift(today, 4)).elapsed, 0.4)
  assert.equal(timeline(b, shift(today, 4)).expected, 0.4)
  assert.equal(timeline(b, b.end).timing, 'Bugün son gün')
  assert.equal(timeline(b, shift(b.end, 1)).elapsed, 1)
  assert.equal(boardRatio(b), 0)
})
test('Older action plans convert without mutating existing logs or profile', () => {
  const board = blank('Legacy', today)
  const [first, second, third] = board.branches[0].actions
  Object.assign(first, {
    name: 'Read',
    once: '',
    target: 28,
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    weeks: 4,
    start: today,
    logs: [today],
  })
  Object.assign(second, { name: 'Sport', once: '', target: 3, start: today })
  Object.assign(third, { name: 'Apply', once: today, target: 1, start: today })
  const profile = { name: 'Ada', monday: false }
  const before = JSON.stringify(board)
  const next = upgrade({ board, profile }, today)
  assert.equal(JSON.stringify(board), before)
  assert.equal(next.board.monday, false)
  const actions = next.board.branches[0].actions
  assert.deepEqual(
    actions.slice(0, 3).map((a) => a.mode),
    ['daily', 'count', 'once'],
  )
  assert.equal(actions[1].repeats, 3)
  assert.deepEqual(actions[0].logs, [today])
  assert.ok(!('weeks' in actions[0]) && !('start' in actions[0]))
})
test('One personal board wins over demo without mutating legacy data', () => {
  const boards = [blank('Sample', today), blank('User', today), blank('Old', today)]
  boards[0].sample = true
  const snapshot = JSON.stringify(boards)
  const migrated = migrate({ profile: { name: 'Ada' }, boards })
  assert.equal(migrated.board.name, 'User')
  assert.equal(JSON.stringify(boards), snapshot)
  assert.equal(migrate({ profile: {}, boards: [] }).board, null)
})
